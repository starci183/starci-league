// Real water (docs/VFX.md section 11, effect vfx-water): moving water made in the shader, no texture needed. Two scrolling fbm noise
// layers warp each other (flow), a height field gives surface normals (light + specular glints), borders break up into noise,
// foam sits on rims, heads and tails. Any hero can use it: pass your own ramp. Three looks, one quad each:
//   waterStream  a jet along a line (bowed through the middle point): rounded foamy head, ragged edges, tail thinning to flecks
//   waterSplash  a radial splat: tongues of water thrown out, foam rim, droplets flying, white-hot flash at the start
//   waterColumn  a vertical column (geyser, fountain, waterfall rising) from a base: flared foot, upward flow, foam crown, spray
// Without the effect every call returns a plain tinted glow quad (`shader: false`): the game never fails on a shader.
//
// Params (all optional; defaults in brackets). `ramp` is 2 to 5 "#rrggbb" colours dark -> light: body = middle, glints/foam = last.
//   common   ramp [blue-white water], foam [1] 0..1.5 foam amount, glint [1] 0..1.5 specular sparkle, speed [1] flow speed factor,
//            noiseScale [1] bigger = finer ripples, distortion [1] how hard the flow field warps the ripples, additive [false]
//   stream   width [40] px, head [1] 0..1.5 bulge + foam at the head, tail [1] 0..1 how much the tail thins and breaks
//            handle.set(reveal 0..1 head end, cut 0..1 tail end, secs flow clock, alpha)
//   splash   radius [90] px, crown [1] 0..1 how uneven the thrown tongues are, droplets [10] count 0..12, secs [0.6] for play()
//            handle.set(progress 0..1, alpha) or handle.play() (runs progress over `secs`)
//   column   width [60] px, height [220] px, crown [1] 0..1 crown swelling, droplets [10] 0..14 spray
//            handle.set(rise 0..1 height, spray 0..1 after the hit, secs flow clock, alpha)
// To add a new shared module (fire, smoke, wind...) copy this pattern: .effect + .effect.meta, resources/vfx/fx/<name>.mtl(+meta),
// typed wrapper like this one using fxMaterial(name, additive, props) and a fallback when it returns null.
import { Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import { over } from "../helpers";
import type { Pt } from "../types";
import { fxMaterial, hexColor, setFx, useMaterial, type FxProp } from "./materials";
import { fiveStops } from "./ramps";

type Layer = Node;
/** Any soft white texture under assets/resources works as the quad (the shader ignores it). */
const QUAD = "vfx/malus/glowg";
/** A neutral clear-water ramp used when no ramp is given. */
const DEFAULT_RAMP = ["#0b3d6e", "#2a7fd0", "#7fd0e8", "#ffffff"];

export interface WaterBase {
  ramp?: string[];
  foam?: number;
  glint?: number;
  speed?: number;
  noiseScale?: number;
  distortion?: number;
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
}

const quad = (layer: Layer, w: number, h: number, at: Pt, angleDeg: number, mode: number, o: WaterBase, extra: Record<string, FxProp>): Quad => {
  const node = image(layer, QUAD, w, h, at.x, at.y);
  node.angle = angleDeg;
  const sprite = node.getComponent(Sprite) as Sprite;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  const st = toStops(o.ramp).map((c) => hexColor(c));
  const seed = Math.random() * 40;
  const m = fxMaterial("vfx-water", o.additive ?? false, {
    c0: st[0], c1: st[1], c2: st[2], c3: st[3], c4: st[4],
    p0: [mode, 0, seed, 0],
    p2: [1, 0, o.foam ?? 1, o.glint ?? 1],
    p3: [o.noiseScale ?? 1, o.distortion ?? 1, 1, 1],
    ...extra,
  });
  if (m) useMaterial(sprite, m);
  else sprite.color = st[2];
  return { node, op, m, seed, speed: o.speed ?? 1 };
};

const opacity = (q: Quad, a: number): void => {
  if (q.node.isValid) q.op.opacity = Math.round(255 * Math.max(0, Math.min(1, a)));
};

// ---- stream ----

export interface StreamOpts extends WaterBase { width?: number; head?: number; tail?: number }
export interface WaterStream {
  set: (reveal: number, cut: number, secs: number, alpha?: number) => void;
  /** The point on the (bowed) line at parameter s 0..1: to place a tip light or a carried object. */
  at: (s: number) => Pt;
  done: () => void;
  shader: boolean;
}

/** A water jet along `pts` (uses the first and last point; the middle point sets the sideways bow). */
export const waterStream = (layer: Layer, pts: Pt[], o: StreamOpts = {}): WaterStream => {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const width = o.width ?? 40;
  const len = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y));
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const m = pts[Math.floor(pts.length / 2)];
  // signed distance of the middle point from the chord, positive = left of the travel direction
  const bow = pts.length > 2 ? (-(m.x - a.x) * Math.sin(ang) + (m.y - a.y) * Math.cos(ang)) : 0;
  const h = width * 1.9 + Math.abs(bow) * 2;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const q = quad(layer, len, h, mid, (ang * 180) / Math.PI, 0, o, {
    p1: [len, h, width, bow],
    p3: [o.noiseScale ?? 1, o.distortion ?? 1, o.head ?? 1, o.tail ?? 1],
  });
  const at = (s: number): Pt => {
    const off = bow * Math.sin(Math.PI * s);
    return { x: a.x + (b.x - a.x) * s - Math.sin(ang) * off, y: a.y + (b.y - a.y) * s + Math.cos(ang) * off };
  };
  return {
    shader: !!q.m,
    at,
    set: (reveal, cut, secs, alpha = 1) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      if (q.m) {
        setFx(q.m, "p2", [reveal, cut, o.foam ?? 1, o.glint ?? 1]);
        setFx(q.m, "p0", [0, 0, q.seed, secs * q.speed]);
      } else {
        // fallback: a tinted glow quad over the part of the line between cut and reveal
        const c = (reveal + cut) / 2;
        q.node.setPosition(a.x + (b.x - a.x) * c, a.y + (b.y - a.y) * c);
        q.node.setScale(Math.max(0.001, reveal - cut), 0.5);
      }
    },
    done: () => q.node.isValid && q.node.destroy(),
  };
};

// ---- splash ----

export interface SplashOpts extends WaterBase { radius?: number; crown?: number; droplets?: number; secs?: number }
export interface WaterSplash {
  set: (progress: number, alpha?: number) => void;
  /** Runs progress 0 -> 1 over `secs`, then removes the quad. */
  play: () => Promise<void>;
  done: () => void;
  shader: boolean;
}

/** A radial splat of water `radius` px out, centred on `at`. */
export const waterSplash = (layer: Layer, at: Pt, o: SplashOpts = {}): WaterSplash => {
  const size = (o.radius ?? 90) * 2;
  const secs = o.secs ?? 0.6;
  const q = quad(layer, size, size, at, 0, 1, o, { p4: [o.crown ?? 1, o.droplets ?? 10, 0, 0] });
  const set = (p: number, alpha = 1): void => {
    if (!q.node.isValid) return;
    opacity(q, alpha);
    if (q.m) setFx(q.m, "p0", [1, p, q.seed, p * secs * q.speed * 2]);
    else q.node.setScale(0.3 + 0.7 * p, 0.3 + 0.7 * p);
  };
  return {
    shader: !!q.m,
    set,
    play: () => over(layer, secs, (t) => set(t, q.m ? 1 : 1 - t)).then(() => { if (q.node.isValid) q.node.destroy(); }),
    done: () => q.node.isValid && q.node.destroy(),
  };
};

// ---- column ----

export interface ColumnOpts extends WaterBase { width?: number; height?: number; crown?: number; droplets?: number; secs?: number }
export interface WaterColumn {
  set: (rise: number, spray: number, secs: number, alpha?: number) => void;
  done: () => void;
  shader: boolean;
}

/** A water column standing on `base` (its bottom centre), `width` px wide and up to `height` px tall. */
export const waterColumn = (layer: Layer, base: Pt, o: ColumnOpts = {}): WaterColumn => {
  const width = o.width ?? 60;
  const height = o.height ?? 220;
  const qw = width * 2.6;
  const qh = height + width * 0.9;
  const q = quad(layer, qw, qh, { x: base.x, y: base.y + qh / 2 - width * 0.12 }, 0, 2, o, {
    p1: [qw, qh, width, 0],
    p4: [o.crown ?? 1, o.droplets ?? 10, 0, 0],
  });
  const reach = (qh - width * 0.12) / qh;
  return {
    shader: !!q.m,
    set: (rise, spray, secs, alpha = 1) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      if (q.m) {
        setFx(q.m, "p2", [rise * reach, 0, o.foam ?? 1, o.glint ?? 1]);
        setFx(q.m, "p0", [2, spray, q.seed, secs * q.speed]);
      } else q.node.setScale(1, Math.max(0.001, rise));
    },
    done: () => q.node.isValid && q.node.destroy(),
  };
};
