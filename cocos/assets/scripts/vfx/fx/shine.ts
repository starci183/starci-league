// Shine (docs/VFX.md section 11, effect vfx-shine): crystal, ice and metal that must SHINE. Two parts, one shared clock:
//   specularSweep  a moving specular band crossing a painted piece. The sprite keeps its own painted colours; the band is added on
//                  top of it, only where the sprite is opaque, and is brightest on the painting's bright facets and edges, so a
//                  flat painting seems to catch the light. A thin second glint trails the main band.
//   bounceLight    soft additive light spilled onto nearby cards (owner: "ánh sáng phản chiếu"): each card glows briefly, in turn,
//                  as the band passes the piece, brighter the nearer it is.
//   shine          both together, driven by one `set(phase, alpha)`.
// No hero colour inside: every call takes `{ ramp, ...params }`. Without the effect `specularSweep` does nothing (shader: false:
// the piece simply stays as painted) and `bounceLight` still works (it only needs the gradient map or a plain tint): the game
// never fails on a shader.
//
// Params (all optional; defaults in brackets). `ramp` is 2 to 5 "#rrggbb" colours dark -> light: the band's falloff runs from the
// first colour at its edge to the last at its centre (use a pale tint and white), the bounce light is the last colour.
//   ramp     [pale ice blue -> white]
//   angle    [35] degrees, the direction the band TRAVELS on screen (0 = to the right, 90 = up); the band is square to it
//   width    [0.16] 0.05..0.5, band width as a fraction of the piece
//   speed    [1] pass-lengths per unit of `set`'s phase: 1 = one full pass while phase goes 0..1, 2 = two passes, 0.5 = half way.
//            The band rests off the piece outside the pass.
//   gain     [1] 0..2 how much light the band adds
//   sparkle  [0.5] 0..1 thin trailing glint
//   facet    [1] 0..2 how strongly the band follows the painting's bright parts (0 = an even band)
//   bounce   [0.6] 0..1.5 strength of the light spilled on cards (0 = none)
//   radius   [110] px, size of each card's spilled glow
//   additive [false] draw the piece additively (for greyscale light pieces); a painted solid piece stays normal
// Handles: `set(phase 0..1, alpha 0..1)` moves the band and the spill; `done()` removes the spill glows (the sprite is the
// caller's). Typical use, a painted shield `body` (see variants/borvik-vc.ts):
//   const fx = shine(layer, body.sprite, { from: shieldCentre, cards: [leftCard, rightCard] }, { ramp, angle: 35, bounce: 0.6 });
//   over(layer, 0.5, (t) => fx.set(t, fade));   fx.done();
// Preload: the piece's frame must be out of the dynamic atlas (`preloadShine(paths)` does it, as the shader reads uv 0..1).
import { Sprite, UITransform, type Node } from "cc";
import { frameOf, image } from "../../ui/kit";
import { clamp } from "../helpers";
import type { Pt } from "../types";
import { gradientMap } from "./gradient";
import { fxMaterial, hexColor, loadFxEffects, setFx, useMaterial } from "./materials";
import { fiveStops } from "./ramps";

type Layer = Node;
/** Any soft white radial texture under assets/resources works for the spill glow. */
const GLOW = "vfx/malus/glowg";
const DEFAULT_RAMP = ["#2b6fd0", "#7fc4f5", "#d8f0ff", "#ffffff"];

export interface ShineOpts {
  ramp?: string[];
  angle?: number;
  width?: number;
  speed?: number;
  gain?: number;
  sparkle?: number;
  facet?: number;
  bounce?: number;
  radius?: number;
  additive?: boolean;
}

const stopsOf = (ramp: string[] | undefined): number[] => {
  const src = ramp && ramp.length >= 2 ? ramp : DEFAULT_RAMP;
  return fiveStops(src.slice(0, 5).map((h) => parseInt(h.replace("#", ""), 16)));
};

/** Loads the effects and keeps these painted frames out of the dynamic atlas (call once, at install). */
export const preloadShine = (paths: string[] = []): void => {
  void loadFxEffects();
  for (const p of paths) {
    void frameOf(p).then((f) => {
      if (f) f.packable = false;
    });
  }
};

export interface Shine {
  /** phase 0..1 over the pass (see `speed`), alpha multiplies the band. */
  set: (phase: number, alpha?: number) => void;
  /** True when the shader runs. */
  shader: boolean;
}

/** Puts the moving specular band on a painted sprite (replaces its material). */
export const specularSweep = (sprite: Sprite, o: ShineOpts = {}): Shine => {
  const t = sprite.node.getComponent(UITransform);
  const aspect = t && t.height > 0 ? t.width / t.height : 1;
  const st = stopsOf(o.ramp).map((c) => hexColor(c));
  const angle = ((o.angle ?? 35) * Math.PI) / 180;
  const width = clamp(o.width ?? 0.16, 0.05, 0.5);
  const gain = o.gain ?? 1;
  const speed = o.speed ?? 1;
  const m = fxMaterial("vfx-shine", o.additive ?? false, {
    c0: st[0], c1: st[1], c2: st[2], c3: st[3], c4: st[4],
    p0: [0, angle, width, 0],
    p1: [aspect, o.sparkle ?? 0.5, o.facet ?? 1, 1],
  });
  if (!m) return { shader: false, set: () => undefined };
  useMaterial(sprite, m);
  return {
    shader: true,
    set: (phase, alpha = 1) => {
      // at 0 and 1 the band rests just off the piece (the shader parks it beyond the edges)
      setFx(m, "p0", [clamp(phase * speed, 0, 1), angle, width, gain * clamp(alpha, 0, 1)]);
    },
  };
};

// ---- bounce light ----

export interface Bounce {
  set: (phase: number, alpha?: number) => void;
  done: () => void;
}

/**
 * Soft light spilled on the cards around a shiny piece. `from` is the piece's centre, `cards` the centres of the cards that
 * catch it. A card nearer `from` lights first and brighter; each glow rises and falls once while `phase` runs 0..1, leaning
 * toward the piece.
 */
export const bounceLight = (layer: Layer, from: Pt, cards: Pt[], o: ShineOpts = {}): Bounce => {
  const strength = o.bounce ?? 0.6;
  const radius = o.radius ?? 110;
  const ramp = stopsOf(o.ramp);
  const glows = strength > 0 ? cards.map((c) => {
    const dx = from.x - c.x;
    const dy = from.y - c.y;
    const d = Math.hypot(dx, dy);
    const node = image(layer, GLOW, radius * 2, radius * 2, c.x + (dx / Math.max(1, d)) * radius * 0.3, c.y + (dy / Math.max(1, d)) * radius * 0.3);
    const sprite = node.getComponent(Sprite) as Sprite;
    // a tint ramp that keeps the glow in the ramp's light colours; 0 -> invisible dark
    gradientMap(sprite, [0x000000, ramp[2], ramp[3], ramp[4], ramp[4]], true, 1);
    node.setScale(0, 0);
    return { node, d };
  }) : [];
  const far = Math.max(1, ...glows.map((g) => g.d));
  return {
    set: (phase, alpha = 1) => {
      glows.forEach((g) => {
        if (!g.node.isValid) return;
        const delay = 0.35 * (g.d / far);
        const x = clamp((phase - delay) / 0.6, 0, 1);
        const bump = Math.sin(Math.PI * x);
        const near = 1 - 0.45 * (g.d / far);
        const a = clamp(strength * bump * near * alpha, 0, 1);
        const op = g.node.getComponent(Sprite);
        if (op) op.color = op.color.clone().set(255, 255, 255, Math.round(255 * a));
        const s = 0.55 + 0.45 * bump;
        g.node.setScale(s, s);
      });
    },
    done: () => glows.forEach((g) => g.node.isValid && g.node.destroy()),
  };
};

// ---- both together ----

export interface ShineHandle extends Shine {
  done: () => void;
}

/** Band on `sprite` plus the spill on `spill.cards` (centres), from the piece at `spill.from`; no spill without `spill`. */
export const shine = (layer: Layer, sprite: Sprite, spill: { from: Pt; cards: Pt[] } | null, o: ShineOpts = {}): ShineHandle => {
  const band = specularSweep(sprite, o);
  const glow = spill ? bounceLight(layer, spill.from, spill.cards, o) : null;
  return {
    shader: band.shader,
    set: (phase, alpha = 1) => {
      band.set(phase, alpha);
      glow?.set(clamp(phase * (o.speed ?? 1), 0, 1), alpha);
    },
    done: () => glow?.done(),
  };
};
