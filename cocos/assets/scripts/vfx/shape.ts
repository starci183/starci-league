// Shape tools for VFX drawn with Graphics (redrawn every frame): a full-screen drawing node, seeded randomness so a shape
// holds still between frames, curves, tapered strips and polylines. Glows, sparks and dust stay in particles.ts / helpers.ts.
import { Color, Graphics, Node, UITransform } from "cc";
import { angleOf, type Pt } from "./particles";

export const TAU = Math.PI * 2;
/** Up in Cocos coordinates (y grows upward). */
export const UP = Math.PI / 2;
export const DOWN = -Math.PI / 2;

/** 0xRRGGBB with an opacity 0..1 (clamped). */
export const col = (hex: number, a: number): Color =>
  new Color((hex >> 16) & 255, (hex >> 8) & 255, hex & 255, Math.max(0, Math.min(255, Math.round(a * 255))));

/** The point at angle `a`, distance `r` from `at`; `squash` < 1 flattens it into the ground plane. */
export const polar = (at: Pt, a: number, r: number, squash = 1): Pt => ({ x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * squash });

/** A full-screen Graphics node; `additive` blends like glow particles (off for opaque or dark parts). Call done() at the end. */
export const canvas = (layer: Node, additive = true): { g: Graphics; done: () => void } => {
  const n = new Node("VfxGfx");
  n.layer = layer.layer;
  n.addComponent(UITransform).setContentSize(1920, 1080);
  layer.addChild(n);
  const g = n.addComponent(Graphics);
  if (additive) {
    // Graphics is a UIRenderer and takes the same blend pair as a particle Sprite (SRC_ALPHA, ONE).
    const blend = g as unknown as { srcBlendFactor: number; dstBlendFactor: number };
    blend.srcBlendFactor = 2;
    blend.dstBlendFactor = 1;
  }
  return {
    g,
    done: () => {
      if (n.isValid) n.destroy();
    },
  };
};

/** Seeded random numbers: the same seed gives the same sequence, so a jagged shape does not jitter between frames. */
export const seeded = (seed: number): (() => number) => {
  let x = Math.floor(Math.abs(seed) * 9973) % 2147483647 || 1;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
};

/** A point on the quadratic curve a -> b that bows `bend` px to the left of the direction of travel. */
export const arcPt = (a: Pt, b: Pt, bend: number, t: number): Pt => {
  const d = angleOf(a, b);
  const mx = (a.x + b.x) / 2 - Math.sin(d) * bend;
  const my = (a.y + b.y) / 2 + Math.cos(d) * bend;
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y };
};

/** A strip along `pts`, `w0` wide at the first point and `w1` at the last, filled with one colour. */
export const taper = (g: Graphics, pts: Pt[], w0: number, w1: number, c: Color): void => {
  if (pts.length < 2) return;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    const d = Math.atan2(q.y - o.y, q.x - o.x);
    const w = (w0 + ((w1 - w0) * i) / (pts.length - 1)) / 2;
    left.push({ x: p.x - Math.sin(d) * w, y: p.y + Math.cos(d) * w });
    right.push({ x: p.x + Math.sin(d) * w, y: p.y - Math.cos(d) * w });
  }
  g.fillColor = c;
  g.moveTo(left[0].x, left[0].y);
  for (const p of left) g.lineTo(p.x, p.y);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.close();
  g.fill();
};

/** A thin line along `pts`. */
export const polyline = (g: Graphics, pts: Pt[], w: number, c: Color): void => {
  if (pts.length < 2) return;
  g.lineWidth = w;
  g.strokeColor = c;
  g.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.stroke();
};
