// Shared tools of the spritesheet variants (clasp-vc, kaszhra-vc; same kit as cinderclaw-vc, owner 2026-12-04): every image comes from
// resources/<dir>/<skill>-<n>-spritesheet.png + .json (1 cell = 1 card width W, pieces stored at their TRUE board size). A piece is only
// MOVED, ROTATED, SCALED and FADED (painted only, look.md): kinds piece (one object, with afterimages when it flies), strip (stages
// crossfaded while growing) and particle (N painted variants, one picked per spawned copy). Glow = an ADDITIVE copy of a painted piece.
import { JsonAsset, Rect, resources, UITransform } from "cc";
import type { SpriteFrame } from "cc";
import { frameOf } from "../../ui/kit";
import { clamp, ease, over, polar, shift, TAU } from "../helpers";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, ramp as smooth, type Layer, type Piece } from "./malus-common";

/** Card width on the board (half is 58). */
export const W = 116;
/** True size: 1 cell of 256 px = one card width. */
export const K = W / 256;
export const vary = (...seed: number[]): number => 0.8 + 0.4 * hash(...seed);
export { smooth };

interface Fr { sf: SpriteFrame; w: number; h: number; k: number }
type SheetJson = { items: Record<string, { scale?: number; frames: { i?: number; x: number; y: number; w: number; h: number }[] }> };
export interface Pose { p: Pt; rot: number }

export const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** Where the board's card standing on `at` really is. */
export const centreOf = (ctx: VfxCtx, at: Pt): Pt => {
  const card = boardCardAt(ctx.layer, at);
  const ut = card?.getComponent(UITransform);
  if (!card || !ut) return at;
  return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
};

/** Short shake of the card on `slot`, pushed along `dir` first. */
export const jolt = (layer: Layer, slot: Pt, amp: number, dir: number, secs = 0.2): void => {
  const card = boardCardAt(layer, slot);
  if (!card) return;
  const x = card.position.x;
  const y = card.position.y;
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    const shove = amp * 1.2 * Math.sin(Math.min(1, t * 4) * Math.PI) * (1 - t);
    if (card.isValid) card.setPosition(x + Math.sin(t * 70) * k + Math.cos(dir) * shove, y + Math.cos(t * 53) * k * 0.6 + Math.sin(dir) * shove);
  }).then(() => card.isValid && card.setPosition(x, y));
};

export interface StripOpts { scale?: number; secs?: number; rot?: number; rise?: number; hot?: number }
export interface BitsOpts {
  dir?: number; cone?: number; speed?: number; life?: number; gravity?: number; delay?: number; radius?: number;
  item?: string; size?: number; additive?: boolean;
}

/** One hero's kit: loads its sheets once and hands out the painted-piece helpers. */
export const createKit = (dir: string, skills: string[]) => {
  const ITEMS = new Map<string, Fr[]>();
  const FRAME_I = new Map<string, number[]>();
  let READY: Promise<void> = Promise.resolve();
  const sheetPath = (k: string, n = 1): string => `${dir}/${k}-${n}-spritesheet`;

  /** Loads every page of every skill and cuts one SpriteFrame per painted frame, merging by item and `i`. */
  const loadSheets = (): void => {
    const page = (k: string, n: number): Promise<void> =>
      new Promise<void>((done) => {
        const path = sheetPath(k, n);
        if (!resources.getInfoWithPath(path, JsonAsset)) return done();
        resources.load(path, JsonAsset, (err, js) => {
          if (err || !js) return done();
          void frameOf(path).then((base) => {
            if (base) {
              for (const [name, it] of Object.entries((js.json as SheetJson).items)) {
                const key = `${k}/${name}`;
                const got = ITEMS.get(key) ?? [];
                const idx = FRAME_I.get(key) ?? [];
                it.frames.forEach((fr, j) => {
                  const sf = base.clone();
                  sf.packable = false;
                  sf.rect = new Rect(fr.x, fr.y, fr.w, fr.h);
                  got.push({ sf, w: fr.w, h: fr.h, k: it.scale ?? 1 });
                  idx.push(fr.i ?? j);
                });
                const order = idx.map((_, j) => j).sort((x, y) => idx[x] - idx[y]);
                FRAME_I.set(key, order.map((j) => idx[j]));
                ITEMS.set(key, order.map((j) => got[j]));
              }
            }
            void page(k, n + 1).then(done);
          });
        });
      });
    READY = Promise.all(skills.map((k) => page(k, 1))).then(() => undefined);
  };

  /** One painted frame of `skill/name` at its true size; `additive` for light. */
  const spr = (layer: Layer, skill: string, name: string, i = 0, additive = false): Piece => {
    const key = `${skill}/${name}`;
    const fr = ITEMS.get(key)?.[i];
    const p = piece(layer, sheetPath(skill), fr ? fr.w * K * fr.k : 40, additive, fr ? fr.h * K * fr.k : 40);
    const apply = (): void => {
      const f = ITEMS.get(key)?.[i];
      if (!f || !p.node.isValid) return;
      p.sprite.spriteFrame = f.sf;
      p.w = f.w * K * f.k;
      p.h = f.h * K * f.k;
      p.node.getComponent(UITransform)?.setContentSize(p.w, p.h);
    };
    if (fr) apply();
    else void READY.then(apply);
    return p;
  };

  const framesOf = (skill: string, name: string): number => ITEMS.get(`${skill}/${name}`)?.length ?? 4;
  /** Painted size (px at scale 1) of frame `i` of `skill/name`. */
  const sizeOf = (skill: string, name: string, i = 0): { w: number; h: number } => {
    const f = ITEMS.get(`${skill}/${name}`)?.[i];
    return { w: (f?.w ?? 128) * K * (f?.k ?? 1), h: (f?.h ?? 128) * K * (f?.k ?? 1) };
  };

  /** A piece flying along `path` (u 0..1) with 2-4 fading copies behind it (spaced wider as it speeds up) and a hot additive copy. */
  const flier = (layer: Layer, skill: string, name: string, path: (u: number) => Pose, ghosts = 3, frame = 0, hotAmt = 0.3) => {
    const gs = Array.from({ length: ghosts }, () => spr(layer, skill, name, frame));
    const main = spr(layer, skill, name, frame);
    const hot = spr(layer, skill, name, frame, true);
    return {
      set: (u: number, a: number, speed: number, scale = 1): void => {
        const gap = 0.012 + 0.1 * speed;
        gs.forEach((g, i) => {
          const uu = u - gap * (i + 1);
          const q = path(Math.max(0, uu));
          pose(g, q.p, q.rot, scale * (1 - 0.04 * (i + 1)), a * (0.1 + 0.32 * speed) * 0.7 ** i * smooth(uu, -0.001, 0.04));
        });
        const q = path(u);
        pose(main, q.p, q.rot, scale, a);
        pose(hot, q.p, q.rot, scale * 1.03, a * (0.1 + hotAmt * speed));
      },
      done: (): void => drop(...gs, main, hot),
    };
  };

  /** A strip: stages crossfade one into the next while it grows (small overshoot), then the last one fades. */
  const strip = (layer: Layer, skill: string, name: string, at: Pt, o: StripOpts = {}): Promise<void> => {
    const n = framesOf(skill, name);
    const secs = o.secs ?? 0.4;
    const st = Array.from({ length: n }, (_, i) => ({ p: spr(layer, skill, name, i), h: spr(layer, skill, name, i, true) }));
    return over(layer, secs, (t) => {
      const pos = Math.min(1, t / 0.7) * (n - 1);
      const s = (o.scale ?? 1) * (0.8 + 0.3 * ease.out(Math.min(1, t * 2.2)) + 0.05 * Math.sin(Math.PI * Math.min(1, t * 2)));
      const q = shift(at, 0, (o.rise ?? 0) * ease.out(t));
      st.forEach(({ p, h }, i) => {
        let a = clamp(1 - Math.abs(pos - i), 0, 1);
        if (i === n - 1) a = Math.max(a, clamp(pos - (n - 2), 0, 1)) * (1 - smooth(t, 0.7, 1));
        pose(p, q, o.rot ?? 0, s, a);
        pose(h, q, o.rot ?? 0, s * 1.02, a * (o.hot ?? 0.35) * (1 - 0.6 * t));
      });
    }).then(() => st.forEach(({ p, h }) => drop(p, h)));
  };

  /** A particle system: `n` copies of the painted bits with random velocity, spin, size, life and fade. */
  const bits = (layer: Layer, skill: string, at: Pt, n: number, o: BitsOpts = {}): Promise<void> => {
    const seed = Math.random() * 100;
    const item = o.item ?? "bits";
    const ps = Array.from({ length: n }, (_, i) => {
      const a = (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU);
      return {
        p: spr(layer, skill, item, Math.floor(hash(seed, i, 8) * framesOf(skill, item)) % Math.max(1, framesOf(skill, item)), o.additive ?? true),
        a,
        v: (o.speed ?? 140) * (0.5 + 0.7 * hash(seed, i, 2)),
        life: (o.life ?? 0.5) * (0.7 + 0.6 * hash(seed, i, 3)),
        d: (o.delay ?? 0.08) * hash(seed, i, 4),
        spin: (hash(seed, i, 5) - 0.5) * 9,
        size: (o.size ?? 1) * (1 + 0.5 * hash(seed, i, 6)),
        r0: (o.radius ?? 6) * hash(seed, i, 7),
      };
    });
    const total = Math.max(...ps.map((q) => q.life + q.d)) + 0.02;
    return over(layer, total, (t) => {
      const s = t * total;
      ps.forEach(({ p, a, v, life, d, spin, size, r0 }, i) => {
        const k = clamp((s - d) / life, 0, 1);
        if (s < d) return pose(p, { x: 0, y: -4000 }, 0, 1, 0);
        const e = ease.out(k);
        const q = shift(polar(at, a, r0 + v * life * e), 0, -(o.gravity ?? 120) * 0.5 * (k * life) ** 2);
        pose(p, q, spin * k * 3 + hash(i, 9) * TAU, size * (1 - 0.4 * k), (1 - smooth(k, 0.5, 1)) * Math.min(1, k * 10));
      });
    }).then(() => drop(...ps.map((q) => q.p)));
  };

  return { ITEMS, loadSheets, sheetPath, spr, framesOf, sizeOf, flier, strip, bits };
};
