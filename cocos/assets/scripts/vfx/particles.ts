// The particle layer of the VFX (ported from starci-league-2): a particle is a Sprite cut from a few textures drawn in
// code, and one VfxEngine component on the VFX layer moves every particle each frame. Glowing particles blend additively.
// Hero files do not call this module directly: they go through helpers.ts / kit.ts, which apply the shared tone (tone.ts).
import { _decorator, Color, Component, gfx, Node, Sprite, SpriteFrame, Texture2D, UITransform } from "cc";

const { ccclass } = _decorator;

/** A point on the VFX layer (Cocos coordinates: origin at the screen centre, y up). */
export interface Pt {
  x: number;
  y: number;
}
/** The four particle textures: soft glow, round dot, blade (sharp at both ends), thin ring. */
export type TexKind = "glow" | "dot" | "blade" | "ring";

/** 0xRRGGBB to a Color. */
export const rgb = (hex: number, a = 255): Color => new Color((hex >> 16) & 255, (hex >> 8) & 255, hex & 255, a);

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t * t * t,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
};

// ---- textures drawn in code (white RGBA, alpha by shape) ----
const frames: Partial<Record<TexKind, SpriteFrame>> = {};
const SIZE: Record<TexKind, [number, number]> = { glow: [64, 64], dot: [32, 32], blade: [64, 16], ring: [64, 64] };

const shape = (kind: TexKind, x: number, y: number, w: number, h: number): number => {
  const u = ((x + 0.5) / w) * 2 - 1;
  const v = ((y + 0.5) / h) * 2 - 1;
  if (kind === "glow") return Math.max(0, 1 - Math.hypot(u, v)) ** 2;
  if (kind === "dot") return Math.min(1, Math.max(0, (1 - Math.hypot(u, v)) * 4));
  if (kind === "ring") return Math.max(0, 1 - Math.abs(Math.hypot(u, v) - 0.82) / 0.14);
  // blade: a sliver sharp at both ends
  const half = (1 - Math.abs(u)) * 0.95;
  return Math.abs(v) < half ? Math.min(1, (half - Math.abs(v)) * 6) * (0.6 + 0.4 * (1 - Math.abs(u))) : 0;
};

const frameOf = (kind: TexKind): SpriteFrame => {
  const cached = frames[kind];
  if (cached) return cached;
  const [w, h] = SIZE[kind];
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(255 * shape(kind, x, y, w, h));
    }
  const tex = new Texture2D();
  tex.reset({ width: w, height: h, format: Texture2D.PixelFormat.RGBA8888 });
  tex.uploadData(data);
  tex.setFilters(Texture2D.Filter.LINEAR, Texture2D.Filter.LINEAR);
  const frame = new SpriteFrame();
  frame.texture = tex;
  frames[kind] = frame;
  return frame;
};

// ---- engine ----
interface Particle {
  node: Node;
  sprite: Sprite;
  additive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  s0: number;
  s1: number;
  a: number;
  drag: number;
  spin: number;
  rot: number;
  align: boolean;
  gravity: number;
  w: number;
  color: Color;
  kind: TexKind;
}
interface Timer {
  age: number;
  dur: number;
  fn: (t: number) => void;
  done: () => void;
}

/** Live particles and timers of one VFX layer; at most 1500 live particles. */
@ccclass("VfxEngine")
export class VfxEngine extends Component {
  private live: Particle[] = [];
  private timers: Timer[] = [];
  private pool: Record<string, Node[]> = {};

  spawn(p: Omit<Particle, "node" | "sprite" | "age">): void {
    if (this.live.length > 1500) return;
    const key = `${p.kind}${p.additive ? "+" : "-"}`;
    const node = (this.pool[key] ??= []).pop() ?? this.make(p.kind);
    const sprite = node.getComponent(Sprite) as Sprite;
    // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them.
    const blend = sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
    blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
    blend.dstBlendFactor = p.additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
    node.active = true;
    this.node.addChild(node);
    this.live.push({ ...p, node, sprite, age: 0 });
  }

  private make(kind: TexKind): Node {
    const n = new Node("P");
    n.layer = this.node.layer;
    const [w, h] = SIZE[kind];
    n.addComponent(UITransform).setContentSize(w, h);
    const s = n.addComponent(Sprite);
    s.sizeMode = Sprite.SizeMode.CUSTOM;
    s.spriteFrame = frameOf(kind);
    return n;
  }

  /** Calls fn(t) with t from 0 to 1 over `dur` seconds of this engine's clock; resolves at t = 1. */
  after(dur: number, fn: (t: number) => void): Promise<void> {
    return new Promise((resolve) => this.timers.push({ age: 0, dur: Math.max(0.001, dur), fn, done: resolve }));
  }

  update(dt: number): void {
    // __vfxScale: a debug hook that slows every effect down to inspect frames (0.2 = five times slower).
    dt = Math.min(dt, 0.05) * ((globalThis as unknown as { __vfxScale?: number }).__vfxScale ?? 1);
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.age += dt;
      const k = Math.min(1, t.age / t.dur);
      t.fn(k);
      if (k >= 1) {
        this.timers.splice(i, 1);
        t.done();
      }
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.node.active = false;
        p.node.removeFromParent();
        (this.pool[`${p.kind}${p.additive ? "+" : "-"}`] ??= []).push(p.node);
        this.live.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot = p.align && (p.vx || p.vy) ? Math.atan2(p.vy, p.vx) : p.rot + p.spin * dt;
      const size = lerp(p.s0, p.s1, k);
      p.node.setPosition(p.x, p.y, 0);
      p.node.angle = (p.rot * 180) / Math.PI;
      const bw = SIZE[p.kind][0];
      p.node.setScale((size / bw) * (p.kind === "blade" ? p.w : 1), size / bw, 1);
      // alpha: fast in, smooth out
      const a = p.a * Math.min(1, k * 8) * (1 - k) ** 0.8;
      p.sprite.color = new Color(p.color.r, p.color.g, p.color.b, Math.round(255 * a));
    }
  }

  /** Drops every live particle and pending timer (leaving a screen). Pending promises never resolve. */
  clearAll(): void {
    for (const p of this.live) {
      p.node.active = false;
      p.node.removeFromParent();
    }
    this.live.length = 0;
    this.timers.length = 0;
  }
}

export const engineOf = (layer: Node): VfxEngine => layer.getComponent(VfxEngine) ?? layer.addComponent(VfxEngine);

export interface EmitOpts {
  /** Colours 0xRRGGBB; each particle picks one at random. */
  color: number[];
  kind?: TexKind;
  /** Additive blend (default true): glow. False for opaque matter (smoke, drops). */
  additive?: boolean;
  /** Speed in px/s. */
  speed?: [number, number];
  /** Direction in radians; every direction by default. */
  angle?: [number, number];
  /** Lifetime in seconds. */
  life?: [number, number];
  /** Start and end size in px. */
  size?: [number, number];
  alpha?: number;
  drag?: number;
  spin?: [number, number];
  /** Turns to face the direction of travel (blades, streaks). */
  align?: boolean;
  /** Positive rises, negative falls. */
  gravity?: number;
  /** Length factor of a blade. */
  stretch?: number;
  /** Random scatter around the emit point (px). */
  spread?: number;
  /** Fixed rotation of a blade that does not align (radians). */
  rotation?: number;
}

/** Emits one particle (raw: no shared tone; hero files use helpers.emit). */
export const emit = (layer: Node, at: Pt, o: EmitOpts): void => {
  const sp = rand(...(o.speed ?? [0, 0]));
  const ang = rand(...(o.angle ?? [0, Math.PI * 2]));
  const sz = o.size ?? [8, 2];
  const sr = o.spread ?? 0;
  engineOf(layer).spawn({
    additive: o.additive ?? true,
    kind: o.kind ?? "glow",
    x: at.x + (sr ? rand(-sr, sr) : 0),
    y: at.y + (sr ? rand(-sr, sr) : 0),
    vx: Math.cos(ang) * sp,
    vy: Math.sin(ang) * sp,
    life: rand(...(o.life ?? [0.3, 0.6])),
    s0: sz[0],
    s1: sz[1],
    a: o.alpha ?? 1,
    drag: o.drag ?? 0,
    spin: rand(...(o.spin ?? [0, 0])),
    rot: o.rotation ?? (o.kind === "blade" ? ang : 0),
    align: !!o.align,
    gravity: o.gravity ?? 0,
    w: o.stretch ?? 2.2,
    color: rgb(pick(o.color)),
  });
};

/** Emits `count` particles at once; resolves when the longest could have died. */
export const burst = (layer: Node, at: Pt, count: number, o: EmitOpts): Promise<void> => {
  for (let i = 0; i < count; i++) emit(layer, at, o);
  return engineOf(layer).after(o.life?.[1] ?? 0.6, () => undefined);
};

/** Emits `perSec` particles per second for `secs` seconds at the point getPt returns. */
export const stream = (layer: Node, getPt: () => Pt, secs: number, perSec: number, o: EmitOpts): Promise<void> => {
  let carry = 0;
  let last = 0;
  return engineOf(layer).after(secs, (k) => {
    const t = k * secs;
    carry += (t - last) * perSec;
    last = t;
    while (carry >= 1) {
      carry -= 1;
      emit(layer, getPt(), o);
    }
  });
};

/** Runs fn(t), t from 0 to 1, over `secs` seconds of the engine clock. */
export const over = (layer: Node, secs: number, fn: (t: number) => void): Promise<void> => engineOf(layer).after(secs, fn);

export const wait = (layer: Node, secs: number): Promise<void> => engineOf(layer).after(secs, () => undefined);

export const mix = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
export const dist = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);
export const angleOf = (a: Pt, b: Pt): number => Math.atan2(b.y - a.y, b.x - a.x);
