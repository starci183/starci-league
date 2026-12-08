// Real fire (docs/VFX.md section 11, effect vfx-fire): flames made in the shader on one quad each, no texture needed. A temperature
// field (a shape mask plus scrolling fbm noise, cooled toward the edge and over time) is mapped through your ramp, so the core
// reaches the last colour (white-hot) and the rim stays a dark ember tone. Flames always lick upward (burst, lick) or stream back from
// the head (trail). Any hero can use it (Cinderclaw, Velothur, Pyrra...): pass your own ramp and numbers, no colour lives inside.
//   fireBurst  a compact ball of fire at a point (the HIT, a muzzle flash, a pop): swells in the first beat, rises while it cools
//   fireTrail  a flaming head with a tail streaming behind it along a line (a lobbed fireball, a jet, a comet)
//   flameLick  one upright tongue of flame from a base (a pipe flame, a torch, a lava vent), sways, thins to a tip and fades out
// Without the effect every call returns a plain tinted glow quad (`shader: false`): the game never fails on a shader.
//
// Params (all optional; defaults in brackets). `ramp` is 2 to 5 "#rrggbb" colours dark -> light: dark ember edge ... flame body ...
// last = white-hot core. Pass the skill icon's colours, not a flat hero colour.
//   common   ramp [orange fire], speed [1] flame flow speed factor, turbulence [1] 0..1.6 how ragged the flames are (0 = smooth
//            teardrop), embers [2] 0..6 tiny sparks kept close to the flame (0 = none, so nothing spills), heat [1] 0.6..1.5 how far
//            the colours climb the ramp (above 1 burns white, below 1 stays red), additive [true]
//   burst    size [70] radius px (the quad is 2 x size and nothing is drawn past it), secs [0.55] for play()
//            handle.set(progress 0..1, alpha) or handle.play() (runs progress over `secs`, then removes the quad)
//            the white-hot flash is the first 25 % of the progress: the HIT frame is the biggest and brightest, then it cools
//   trail    width [38] px head thickness
//            handle.set(reveal 0..1 head end, cut 0..1 tail end, secs flow clock, alpha), handle.at(s) = point on the line
//            `embers` here = sparks peeling off the tail (0 = none)
//   lick     width [46] px at the belly, height [130] px at full rise
//            handle.set(rise 0..1, fade 0..1, secs flow clock, alpha): rise grows the tongue, fade cools and shrinks it away
//
import { Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import { over } from "../helpers";
import type { Pt } from "../types";
import { fxMaterial, hexColor, setFx, useMaterial, type FxProp } from "./materials";
import { fiveStops } from "./ramps";

type Layer = Node;
/** Any soft white texture under assets/resources works as the quad (the shader ignores it). */
const QUAD = "vfx/malus/glowg";
/** A neutral orange fire ramp used when no ramp is given. */
const DEFAULT_RAMP = ["#5a0d04", "#d8400a", "#ff9a1c", "#ffd866", "#fff6d8"];

export interface FireBase {
  ramp?: string[];
  speed?: number;
  turbulence?: number;
  embers?: number;
  heat?: number;
  additive?: boolean;
}

const toStops = (ramp: string[] | undefined): number[] => {
  const hexes = (ramp && ramp.length >= 2 ? ramp : DEFAULT_RAMP).slice(0, 5).map((h) => parseInt(h.replace("#", ""), 16));
  return fiveStops(hexes);
};

interface Quad {
  node: Node;
  op: UIOpacity;
  m: ReturnType<typeof fxMaterial>;
  seed: number;
  speed: number;
  heat: number;
}

const quad = (layer: Layer, w: number, h: number, at: Pt, angleDeg: number, mode: number, o: FireBase, extra: Record<string, FxProp>): Quad => {
  const node = image(layer, QUAD, w, h, at.x, at.y);
  node.angle = angleDeg;
  const sprite = node.getComponent(Sprite) as Sprite;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  const st = toStops(o.ramp).map((c) => hexColor(c));
  const seed = Math.random() * 40;
  const heat = o.heat ?? 1;
  const m = fxMaterial("vfx-fire", o.additive ?? true, {
    c0: st[0], c1: st[1], c2: st[2], c3: st[3], c4: st[4],
    p0: [mode, 0, seed, 0],
    p2: [1, 0, heat, 0],
    p3: [o.turbulence ?? 1, Math.max(0, Math.min(6, o.embers ?? 2)), 0, 0],
    ...extra,
  });
  if (m) useMaterial(sprite, m);
  else sprite.color = st[2];
  return { node, op, m, seed, speed: o.speed ?? 1, heat };
};

const opacity = (q: Quad, a: number): void => {
  if (q.node.isValid) q.op.opacity = Math.round(255 * Math.max(0, Math.min(1, a)));
};

// ---- burst ----

export interface BurstOpts extends FireBase { size?: number; secs?: number }
export interface FireBurst {
  set: (progress: number, alpha?: number) => void;
  /** Runs progress 0 -> 1 over `secs`, then removes the quad. */
  play: () => Promise<void>;
  done: () => void;
  shader: boolean;
}

/** A compact ball of fire `size` px out, centred on `at`. */
export const fireBurst = (layer: Layer, at: Pt, o: BurstOpts = {}): FireBurst => {
  const size = (o.size ?? 70) * 2;
  const secs = o.secs ?? 0.55;
  const q = quad(layer, size, size, at, 0, 0, o, {});
  const set = (p: number, alpha = 1): void => {
    if (!q.node.isValid) return;
    opacity(q, alpha);
    if (q.m) {
      setFx(q.m, "p0", [0, p, q.seed, p * secs * q.speed * 2.2]);
      setFx(q.m, "p2", [0, 0, q.heat, 0]);
    } else {
      q.node.setScale(0.3 + 0.7 * Math.min(1, p * 3), 0.3 + 0.7 * Math.min(1, p * 3));
      opacity(q, alpha * (1 - p));
    }
  };
  return {
    shader: !!q.m,
    set,
    play: () => over(layer, secs, (t) => set(t, 1)).then(() => { if (q.node.isValid) q.node.destroy(); }),
    done: () => q.node.isValid && q.node.destroy(),
  };
};

// ---- trail ----

export interface TrailOpts extends FireBase { width?: number }
export interface FireTrail {
  set: (reveal: number, cut: number, secs: number, alpha?: number) => void;
  /** The point on the line at parameter s 0..1: to place a tip light or a carried object. */
  at: (s: number) => Pt;
  done: () => void;
  shader: boolean;
}

/** A flaming head and a streaming tail along `pts` (uses the first and last point). */
export const fireTrail = (layer: Layer, pts: Pt[], o: TrailOpts = {}): FireTrail => {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const width = o.width ?? 38;
  const len = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y));
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const h = width * 2.2;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const q = quad(layer, len, h, mid, (ang * 180) / Math.PI, 1, o, { p1: [len, h, width, 0] });
  return {
    shader: !!q.m,
    at: (s) => ({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }),
    set: (reveal, cut, secs, alpha = 1) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      if (q.m) {
        setFx(q.m, "p2", [reveal, cut, q.heat, 0]);
        setFx(q.m, "p0", [1, 0, q.seed, secs * q.speed]);
      } else {
        const c = (reveal + cut) / 2;
        q.node.setPosition(a.x + (b.x - a.x) * c, a.y + (b.y - a.y) * c);
        q.node.setScale(Math.max(0.001, reveal - cut), 0.5);
      }
    },
    done: () => q.node.isValid && q.node.destroy(),
  };
};

// ---- lick ----

export interface LickOpts extends FireBase { width?: number; height?: number }
export interface FlameLick {
  set: (rise: number, fade: number, secs: number, alpha?: number) => void;
  done: () => void;
  shader: boolean;
}

/** An upright tongue of flame standing on `base` (its bottom centre), `width` px at the belly and up to `height` px tall. */
export const flameLick = (layer: Layer, base: Pt, o: LickOpts = {}): FlameLick => {
  const width = o.width ?? 46;
  const height = o.height ?? 130;
  const qw = width * 2.6;
  const qh = height + width * 0.8;
  const q = quad(layer, qw, qh, { x: base.x, y: base.y + qh / 2 - width * 0.12 }, 0, 2, o, { p1: [qw, qh, width, 0] });
  const reach = (qh - width * 0.12) / qh;
  return {
    shader: !!q.m,
    set: (rise, fade, secs, alpha = 1) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      if (q.m) {
        setFx(q.m, "p2", [rise * reach, fade, q.heat, 0]);
        setFx(q.m, "p0", [2, 0, q.seed, secs * q.speed]);
      } else {
        q.node.setScale(1, Math.max(0.001, rise * (1 - fade)));
      }
    },
    done: () => q.node.isValid && q.node.destroy(),
  };
};
