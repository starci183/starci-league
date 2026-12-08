// Real wind (docs/VFX.md section 11, effect vfx-wind): moving air made in the shader, no texture needed except for `warp`.
// Wind has no body, so it is drawn the way anime and Riot draw it: thin tapered streaks, ribbons that spiral, a picture rippling.
//   windStreaks  a gust along a line (bowed through the middle point): thin streaks drifting from tail to head, tapered tails,
//                white-hot heads, a faint haze behind them, the whole gust lens-shaped (narrow at both ends)
//   windSwirl    a spiral of thin ribbons round a centre (a canopy of air round a card), two families turning opposite ways,
//                optionally closing in (the shield of a support, a tornado seen from the front)
//   warp         UV distortion: a painted sprite (a feather, a banner, a mirror) ripples and flutters as if the wind passes
//                through it; with a ramp the greyscale sprite is also gradient-mapped (tinted) in the same pass
// Without the effect every call degrades quietly (`shader: false`): streaks and swirl return a plain tinted glow quad, `warp`
// leaves the sprite as painted (and still tints it with the ramp through the gradient map): the game never fails on a shader.
//
// Params (all optional; defaults in brackets). `ramp` is 2 to 5 "#rrggbb" colours dark -> light: haze = second stop, streak body =
// middle, heads and ribbon edges = last. No hero colour lives in this file.
//   common    ramp [pale sky-mint -> white], speed [1] wind clock factor, strength [1] 0..1.5 how opaque / how hard (warp: how far
//             the picture bends), additive [true] (warp: false, it draws the sprite itself)
//   streaks   width [60] px, count [8] 1..10 lanes, length [1] 0.4..2 streak length, bow comes from the middle point of `pts`
//             handle.set(reveal 0..1 head end, cut 0..1 tail end, secs flow clock, alpha), handle.at(s)
//   swirl     radius [90] px, aspect [1] height / width of the quad (1.3 = a tall canopy), arms [4] 2..8, twist [1] 0..2,
//             hole [0.35] 0..0.8 (the part left clear in the middle, where the card is), length [1] ribbon length / thinness
//             handle.set(close 0..1, secs clock, alpha): `close` pulls the ribbons in and tightens the twist
//   warp      noiseScale [1] bigger = finer ripples, gain [1] brightness of the ramp tint, tint [true if a ramp is given]
//             handle.set(secs clock, amount 0..1 (how much bend), alpha)
// Typical use, a painted greyscale feather flying through wind:
//   const w = warp(feather.sprite, { ramp: JADE, strength: 1 });   over(layer, 0.4, (t) => w.set(t * 0.4, 1 - t));
import { Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import { gradientMap } from "./gradient";
import type { Pt } from "../types";
import { fxMaterial, hexColor, setFx, useMaterial, type FxProp } from "./materials";
import { fiveStops } from "./ramps";

type Layer = Node;
/** Any soft white texture under assets/resources works as the quad (the shader ignores it except for `warp`). */
const QUAD = "vfx/malus/glowg";
/** A neutral pale sky-mint wind ramp used when no ramp is given. */
const DEFAULT_RAMP = ["#1a6e68", "#58c0b0", "#a8f0e0", "#e6fff8", "#ffffff"];

export interface WindBase { ramp?: string[]; speed?: number; strength?: number; additive?: boolean }

const stopsOf = (ramp: string[] | undefined): number[] =>
  fiveStops((ramp && ramp.length >= 2 ? ramp : DEFAULT_RAMP).slice(0, 5).map((h) => parseInt(h.replace("#", ""), 16)));

interface Quad { node: Node; op: UIOpacity; m: ReturnType<typeof fxMaterial>; seed: number; speed: number }

const quad = (layer: Layer, w: number, h: number, at: Pt, angleDeg: number, mode: number, o: WindBase, extra: Record<string, FxProp>): Quad => {
  const node = image(layer, QUAD, w, h, at.x, at.y);
  node.angle = angleDeg;
  const sprite = node.getComponent(Sprite) as Sprite;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  const stops = stopsOf(o.ramp);
  const st = stops.map((c) => hexColor(c));
  const seed = Math.random() * 40;
  const m = fxMaterial("vfx-wind", o.additive ?? true, {
    c0: st[0], c1: st[1], c2: st[2], c3: st[3], c4: st[4],
    p0: [mode, 0, seed, 0],
    ...extra,
  });
  if (m) useMaterial(sprite, m);
  else gradientMap(sprite, stops, o.additive ?? true, 0.5);
  return { node, op, m, seed, speed: o.speed ?? 1 };
};

const opacity = (q: Quad, a: number): void => {
  if (q.node.isValid) q.op.opacity = Math.round(255 * Math.max(0, Math.min(1, a)));
};

// ---- streaks ----

export interface StreaksOpts extends WindBase { width?: number; count?: number; length?: number }
export interface WindStreaks {
  set: (reveal: number, cut: number, secs: number, alpha?: number) => void;
  /** The point on the (bowed) line at parameter s 0..1. */
  at: (s: number) => Pt;
  done: () => void;
  shader: boolean;
}

/** A gust of wind along `pts` (first and last point; the middle point sets the sideways bow). */
export const windStreaks = (layer: Layer, pts: Pt[], o: StreaksOpts = {}): WindStreaks => {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const width = o.width ?? 60;
  const len = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y));
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const m = pts[Math.floor(pts.length / 2)];
  const bow = pts.length > 2 ? (-(m.x - a.x) * Math.sin(ang) + (m.y - a.y) * Math.cos(ang)) : 0;
  const h = width * 1.6 + Math.abs(bow) * 2;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const strength = o.strength ?? 1;
  const q = quad(layer, len, h, mid, (ang * 180) / Math.PI, 0, o, {
    p1: [len, h, width, bow],
    p2: [1, 0, strength, 0],
    p3: [o.length ?? 1, 0, Math.max(1, Math.min(10, o.count ?? 8)), 0],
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
        setFx(q.m, "p2", [reveal, cut, strength, 0]);
        setFx(q.m, "p0", [0, 0, q.seed, secs * q.speed]);
      } else {
        const c = (reveal + cut) / 2;
        q.node.setPosition(a.x + (b.x - a.x) * c, a.y + (b.y - a.y) * c);
        q.node.setScale(Math.max(0.001, reveal - cut), 0.4);
      }
    },
    done: () => q.node.isValid && q.node.destroy(),
  };
};

// ---- swirl ----

export interface SwirlOpts extends WindBase { radius?: number; aspect?: number; arms?: number; twist?: number; hole?: number; length?: number }
export interface WindSwirl {
  set: (close: number, secs: number, alpha?: number) => void;
  done: () => void;
  shader: boolean;
}

/** A spiral of wind ribbons centred on `at`, `radius` px out (and `radius * aspect` tall). */
export const windSwirl = (layer: Layer, at: Pt, o: SwirlOpts = {}): WindSwirl => {
  const radius = o.radius ?? 90;
  const aspect = o.aspect ?? 1;
  const strength = o.strength ?? 1;
  const q = quad(layer, radius * 2, radius * 2 * aspect, at, 0, 1, o, {
    p1: [radius * 2, radius * 2 * aspect, 0, 0],
    p2: [0, 0, strength, 0],
    p3: [o.length ?? 1, o.twist ?? 1, 0, 0],
    p4: [Math.max(2, Math.min(8, Math.round(o.arms ?? 4))), o.hole ?? 0.35, 0, 0],
  });
  return {
    shader: !!q.m,
    set: (close, secs, alpha = 1) => {
      if (!q.node.isValid) return;
      opacity(q, alpha);
      if (q.m) setFx(q.m, "p0", [1, close, q.seed, secs * q.speed]);
      else q.node.setScale(1 - 0.24 * close, (1 - 0.24 * close) * 1);
    },
    done: () => q.node.isValid && q.node.destroy(),
  };
};

// ---- warp ----

export interface WarpOpts extends WindBase { noiseScale?: number; gain?: number; tint?: boolean }
export interface Warp {
  set: (secs: number, amount?: number, alpha?: number) => void;
  /** Removes the material (the sprite returns to a plain sprite). */
  done: () => void;
  shader: boolean;
}

/** Makes `sprite` ripple in the wind (UV distortion). Its node must stay alive; `done()` only drops the material. */
export const warp = (sprite: Sprite, o: WarpOpts = {}): Warp => {
  const tint = o.tint ?? !!o.ramp;
  const stops = stopsOf(o.ramp);
  const st = stops.map((c) => hexColor(c));
  const m = fxMaterial("vfx-wind", o.additive ?? false, {
    c0: st[0], c1: st[1], c2: st[2], c3: st[3], c4: st[4],
    p0: [2, 0, Math.random() * 40, 0],
    p2: [1, 0, o.strength ?? 1, tint ? 1 : 0],
    p3: [o.noiseScale ?? 1, o.gain ?? 1, 0, 0],
  });
  if (m) useMaterial(sprite, m);
  else if (tint) gradientMap(sprite, stops, o.additive ?? false, o.gain ?? 1);
  const speed = o.speed ?? 1;
  const seed = Math.random() * 40;
  return {
    shader: !!m,
    set: (secs, amount = 1, alpha = 1) => {
      if (!sprite.isValid) return;
      sprite.color = hexColor(0xffffff, Math.round(255 * Math.max(0, Math.min(1, alpha))));
      if (m) {
        setFx(m, "p0", [2, 0, seed, secs * speed]);
        setFx(m, "p2", [amount, 0, o.strength ?? 1, tint ? 1 : 0]);
      }
    },
    done: () => { if (sprite.isValid) sprite.customMaterial = null; },
  };
};
