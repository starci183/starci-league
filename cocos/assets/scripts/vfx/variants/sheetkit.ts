// Shared sprite-sheet kit for the painted-only VFX variants (Aurelle, Borvik): copied from cinderclaw-vc.ts helpers, parameterised by the resources folder.
// One sheet page per skill: `<root>/<skill>-<n>-spritesheet.png/.json`, 1 cell = 1 card width, pieces at TRUE size; code only moves, scales, rotates, fades.
import { JsonAsset, Rect, resources, Sprite, SpriteFrame, UITransform } from "cc";
import { frameOf } from "../../ui/kit";
import { clamp, dist, ease, lerp, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, filled, hash, piece, pose, poseBase, ramp as smooth, reveal, type Layer, type Piece } from "./malus-common";

export { angleOf, clamp, dist, drop, ease, filled, hash, lerp, mix, over, polar, pose, poseBase, reveal, shift, smooth, TAU, UP, wait };
export type { Layer, Piece };

export const makeKit = (root: string, SKILLS: string[], WIDTH = 116) => {
  /** One page of a skill's spritesheet: `<skill>-<n>-spritesheet` (a skill may have several pages; their items merge). */
  const sheetPath = (k: string, n = 1): string => `${root}/${k}-${n}-spritesheet`;
  interface Fr { sf: SpriteFrame; w: number; h: number; k: number }
  const ITEMS = new Map<string, Fr[]>();
  const FRAME_I = new Map<string, number[]>();
  /** Layer pieces: where the cropped piece sits on the 1280x720 board image (px of its top-left). */
  const OFFSET = new Map<string, [number, number]>();
  /** Items painted as light on black (json blend "add"): always drawn additive. */
  const ADD = new Set<string>();
  let READY: Promise<void> = Promise.resolve();

  type SheetJson = { items: Record<string, { scale?: number; blend?: string; offset?: [number, number]; frames: { i?: number; x: number; y: number; w: number; h: number }[] }> };

  /** Loads every page of every skill once and cuts one SpriteFrame per painted frame (x, y, w, h of the json), merging by item and `i`. */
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
                if (it.offset) OFFSET.set(key, it.offset);
                if (it.blend === "add") ADD.add(key);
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
    READY = Promise.all(SKILLS.map((k) => page(k, 1))).then(() => undefined);
  };

  /** Card width on the board (half is 58). */
  const W = WIDTH;
  /** True size: 1 cell of 256 px = one card width. */
  const K = W / 256;
  const vary = (...seed: number[]): number => 0.8 + 0.4 * hash(...seed);

  const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

  /** Where the board's card standing on `at` really is. */
  const centreOf = (ctx: VfxCtx, at: Pt): Pt => {
    const card = boardCardAt(ctx.layer, at);
    const ut = card?.getComponent(UITransform);
    if (!card || !ut) return at;
    return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
  };

  /** Short shake of the card on `slot`, pushed along `dir` first. */
  const jolt = (layer: Layer, slot: Pt, amp: number, dir: number, secs = 0.2): void => {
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

  /** One painted frame of `skill/name` at its true size (w, h in px at scale 1); `additive` for light. */
  const spr = (layer: Layer, skill: string, name: string, i = 0, additive = false): Piece => {
    const key = `${skill}/${name}`;
    const fr = ITEMS.get(key)?.[i];
    const lit = additive || ADD.has(key);
    const p = piece(layer, sheetPath(skill), fr ? fr.w * K * fr.k : 40, lit, fr ? fr.h * K * fr.k : 40);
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

  /** The node under the cards (match.ts "fx-under", inside the board); the fx layer itself where there is none. */
  const underOf = (layer: Layer): Layer => layer.parent?.getChildByName("board")?.getChildByName("fx-under") ?? layer.parent?.getChildByName("fx-under") ?? layer;

  const framesOf = (skill: string, name: string): number => ITEMS.get(`${skill}/${name}`)?.length ?? 4;

  // ---- the kit: afterimages, strips, particles ----

  interface Pose {
    p: Pt;
    rot: number;
  }

  /**
   * A piece flying along `path` (u 0..1) with 2-4 fading copies behind it (spaced wider as it speeds up) and a hot additive copy.
   * `hotK` scales that additive copy (default 1 = unchanged); 0 drops it (no white-hot twin: brighter never means whiter).
   */
  const flier = (layer: Layer, skill: string, name: string, path: (u: number) => Pose, ghosts = 3, frame = 0, hotK = 1) => {
    const gs = Array.from({ length: ghosts }, () => spr(layer, skill, name, frame));
    const main = spr(layer, skill, name, frame);
    const hot = hotK > 0 ? spr(layer, skill, name, frame, true) : null;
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
        if (hot) pose(hot, q.p, q.rot, scale * 1.03, a * (0.1 + 0.3 * speed) * hotK);
      },
      done: (): void => drop(...gs, main, ...(hot ? [hot] : [])),
    };
  };

  interface StripOpts {
    /** Overall scale on top of the true size (default 1). */
    scale?: number;
    secs?: number;
    rot?: number;
    /** Px the effect rises over its life. */
    rise?: number;
    /** Strength of the additive copy that makes it white-hot. */
    hot?: number;
  }

  /** A strip: its stages crossfade one into the next while it grows (with a small overshoot), then the last one fades. */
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

  interface BitsOpts {
    /** Heading of the spray (rad) and its half-cone. */
    dir?: number;
    cone?: number;
    speed?: number;
    life?: number;
    /** Downward pull, px/s^2 (negative = they float up). */
    gravity?: number;
    /** Delay spread, s. */
    delay?: number;
    /** Spawn radius, px. */
    radius?: number;
    /** Which painted particle item (default "bits"), its size factor, and whether it adds light. */
    item?: string;
    size?: number;
    additive?: boolean;
  }

  /** A particle system: `n` copies of the painted bits with random velocity, spin, size, life and fade. */
  const bits = (layer: Layer, skill: string, at: Pt, n: number, o: BitsOpts = {}): Promise<void> => {
    const seed = Math.random() * 100;
    const ps = Array.from({ length: n }, (_, i) => {
      const a = (o.dir ?? 0) + (hash(seed, i, 1) - 0.5) * (o.cone ?? TAU);
      return {
        p: spr(layer, skill, o.item ?? "bits", Math.floor(hash(seed, i, 8) * framesOf(skill, o.item ?? "bits")) % Math.max(1, framesOf(skill, o.item ?? "bits")), o.additive ?? true),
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

  // ---- basic: a fireball (3 painted variants) flies from his card to the target with a short afterimage, hit-stop, hit-burst strip, bits ----

  return { loadSheets, sheetPath, ITEMS, W, K, vary, hopsOf, centreOf, jolt, spr, framesOf, flier, strip, bits };
};
