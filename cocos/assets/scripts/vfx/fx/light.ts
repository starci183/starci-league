// Real light (docs/VFX.md section 11, effect vfx-light): soft glows, flashes, star bursts and shafts of light made in the shader on
// one quad each, no texture needed. Any hero can use it: pass your own ramp (the light's colours, dark -> white-hot).
//   glow     a steady soft halo with a small bright core and optional thin rays: a light that stays a moment (charge, aura, lamp)
//   flash    the same light as a one-shot burst that jumps to full and fades (the compact HIT light; rays fly out and shorten)
//   godRays  a shaft of light along a line, wider toward its far end, soft streaks drifting along it (a beam, a sunbeam)
// Without the effect every call returns a plain tinted glow quad (`shader: false`): the game never fails on a shader.
// `bloom` is NOT part of this module (the Cocos 3.8 post-process Bloom is a separate toggle, still to add).
//
// Params (all optional; defaults in brackets). `ramp` is 2 to 5 "#rrggbb" colours dark -> light; keep the last one NOT pure white
// unless the frame should burn out (the core already reaches the last stop only at the brightest point).
//   common   ramp [warm gold -> cream], intensity [1] 0..1.5 (above 1 clips toward the last colour), additive [true]
//   glow     radius [80] px, rays [0] count 0..24, rayLen [0.6] 0..1 how far rays reach, core [0.5] 0.1..1 size of the bright core,
//            soft [0.5] 0..1 halo softness, spin [0] rad/s rotation of the rays
//            handle.set(alpha 0..1, scale 1 = radius, secs spin clock), handle.move(pt) moves it
//   flash    radius [80] px, rays [8], rayLen [0.7], core [0.45], soft [0.4], secs [0.22] for play(), intensity [1]
//            handle.set(progress 0..1, alpha) or handle.play(): progress 0 -> 1 jumps to full brightness in the first 15 % then fades
//            softly; the rays shorten as it fades. Compact: the quad is 2 x radius, nothing spills past it.
//   godRays  width [60] px (at the far end), streaks [0.7] 0..1 amount of drifting streaks, speed [1] drift speed
//            handle.set(reveal 0..1 head end, cut 0..1 tail end, secs flow clock, alpha) like water.waterStream
import { Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import { over } from "../helpers";
import type { Pt } from "../types";
import { gradientMap } from "./gradient";
import { fxMaterial, hexColor, setFx, useMaterial, type FxProp } from "./materials";
import { fiveStops } from "./ramps";

type Layer = Node;
/** Any soft white texture under assets/resources works as the quad (the shader ignores it). */
const QUAD = "vfx/malus/glowg";
const DEFAULT_RAMP = ["#4a2a08", "#e8901c", "#ffc84c", "#ffeeb4", "#fffbe6"];

export interface LightBase { ramp?: string[]; intensity?: number; additive?: boolean }
export interface GlowOpts extends LightBase { radius?: number; rays?: number; rayLen?: number; core?: number; soft?: number; spin?: number }
export interface FlashOpts extends GlowOpts { secs?: number }
export interface GodRayOpts extends LightBase { width?: number; streaks?: number; speed?: number }

const stopsOf = (ramp: string[] | undefined): number[] =>
  fiveStops((ramp && ramp.length >= 2 ? ramp : DEFAULT_RAMP).slice(0, 5).map((h) => parseInt(h.replace("#", ""), 16)));

interface Quad { node: Node; op: UIOpacity; m: ReturnType<typeof fxMaterial>; seed: number }

const quad = (layer: Layer, w: number, h: number, at: Pt, angleDeg: number, o: LightBase, props: Record<string, FxProp>): Quad => {
  const node = image(layer, QUAD, w, h, at.x, at.y);
  node.angle = angleDeg;
  const sprite = node.getComponent(Sprite) as Sprite;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  const stops = stopsOf(o.ramp);
  const st = stops.map((c) => hexColor(c));
  const seed = Math.random() * 40;
  const m = fxMaterial("vfx-light", o.additive ?? true, { c0: st[0], c1: st[1], c2: st[2], c3: st[3], c4: st[4], ...props });
  if (m) useMaterial(sprite, m);
  else gradientMap(sprite, stops, o.additive ?? true, 1);
  return { node, op, m, seed };
};

const opacity = (q: Quad, a: number): void => {
  if (q.node.isValid) q.op.opacity = Math.round(255 * Math.max(0, Math.min(1, a)));
};
const destroy = (q: Quad): void => { if (q.node.isValid) q.node.destroy(); };

// ---- glow ----

export interface Glow {
  /** alpha 0..1; scale multiplies the radius; secs is the clock that spins the rays. */
  set: (alpha: number, scale?: number, secs?: number) => void;
  /** Moves the light (a travelling head). */
  move: (at: Pt) => void;
  done: () => void;
  shader: boolean;
}

/** A soft round light at `at` (halo + small bright core, optional rays). */
export const glow = (layer: Layer, at: Pt, o: GlowOpts = {}): Glow => {
  const r = o.radius ?? 80;
  const q = quad(layer, r * 2, r * 2, at, 0, o, {
    p0: [0, o.rays ?? 0, o.rayLen ?? 0.6, 1],
    p1: [o.intensity ?? 1, 0, 0, 1],
    p2: [o.core ?? 0.5, 0.5, o.soft ?? 0.5, 0],
  });
  q.node.setScale(0, 0);
  return {
    shader: !!q.m,
    set: (alpha, scale = 1, secs = 0) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      q.node.setScale(scale, scale);
      if (q.m) setFx(q.m, "p1", [o.intensity ?? 1, secs * (o.spin ?? 0), q.seed, 1]);
    },
    move: (p) => { if (q.node.isValid) q.node.setPosition(p.x, p.y); },
    done: () => destroy(q),
  };
};

// ---- flash ----

export interface Flash {
  set: (progress: number, alpha?: number) => void;
  /** Runs progress 0 -> 1 over `secs`, then removes the quad. */
  play: () => Promise<void>;
  done: () => void;
  shader: boolean;
}

/** A one-shot burst of light at `at`: full brightness at once, a soft fade, the rays shortening as it dies. */
export const flash = (layer: Layer, at: Pt, o: FlashOpts = {}): Flash => {
  const r = o.radius ?? 80;
  const rays = o.rays ?? 8;
  const q = quad(layer, r * 2, r * 2, at, 0, o, {
    p0: [0, rays, o.rayLen ?? 0.7, 1],
    p1: [o.intensity ?? 1, 0, 0, 1],
    p2: [o.core ?? 0.45, 0.6, o.soft ?? 0.4, 0],
  });
  const set = (p: number, alpha = 1): void => {
    if (!q.node.isValid) return;
    const rise = Math.min(1, p / 0.15);
    const fade = (1 - Math.max(0, (p - 0.15) / 0.85)) ** 2;
    opacity(q, rise * fade * alpha);
    const s = 0.7 + 0.3 * Math.min(1, p * 3);
    q.node.setScale(s, s);
    if (q.m) {
      setFx(q.m, "p0", [0, rays, (o.rayLen ?? 0.7) * (1 - 0.5 * p), 1]);
      setFx(q.m, "p1", [o.intensity ?? 1, 0.4 * p, q.seed, 1]);
    }
  };
  set(0);
  return {
    shader: !!q.m,
    set,
    play: async () => {
      await over(layer, o.secs ?? 0.22, (t) => set(t));
      destroy(q);
    },
    done: () => destroy(q),
  };
};

// ---- godRays ----

export interface GodRays {
  set: (reveal: number, cut: number, secs: number, alpha?: number) => void;
  done: () => void;
  shader: boolean;
}

/** A shaft of light from `from` to `to`, widest at `to` (width px). */
export const godRays = (layer: Layer, from: Pt, to: Pt, o: GodRayOpts = {}): GodRays => {
  const len = Math.max(8, Math.hypot(to.x - from.x, to.y - from.y));
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const width = o.width ?? 60;
  const q = quad(layer, len, width * 1.6, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, (ang * 180) / Math.PI, o, {
    p0: [1, 0, o.streaks ?? 0.7, 1],
    p1: [o.intensity ?? 1, 0, 0, len / (width * 1.6)],
    p2: [1, 0, 0, 0],
  });
  return {
    shader: !!q.m,
    set: (reveal, cut, secs, alpha = 1) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      if (q.m) {
        setFx(q.m, "p2", [reveal, cut, 0, 0]);
        setFx(q.m, "p1", [o.intensity ?? 1, secs * (o.speed ?? 1), q.seed, len / (width * 1.6)]);
      } else {
        const c = (reveal + cut) / 2;
        q.node.setPosition(from.x + (to.x - from.x) * c, from.y + (to.y - from.y) * c);
        q.node.setScale(Math.max(0.001, reveal - cut), 1);
      }
    },
    done: () => destroy(q),
  };
};
