// Variant "sangrath" (2026-12-05): PAINTED ONLY. Every visual is a piece painted in kits (art/sangrath/vfx/kit/*-kit.png), cut apart through the
// empty space and packed to resources/vfx/sangrath/<skill>-<n>-spritesheet.png/.json (1 sheet cell 256 px = 1 card width; every kit keeps ONE
// global factor, art/sangrath/vfx/spec.tsv). Code only moves, scales, rotates, fades and repeats the painted pieces; light pieces ("add" in
// the json) are drawn additive, solids (the greatsword segment, the demon, the eye) normal, on separate textures.
// Positions are read when the effect PLAYS (ctx.from, hop.to): a skill follows its target UNIT, never a cached slot or a fixed lane. Every
// emission starts at the CENTRE of the relevant card. Hit pieces sit on the target card centre plus the mockup offset (mirrored / slid inside
// the REAL board rect at the corners); self effects (P, E, R) sit on Sangrath's own card centre. Nothing stays on the board after it plays.
//   basic  LIGHT, melee: b-tipglow, b-smear (alpha + scale sweep, no mask), b-tip point lands on the target centre, b-hit 4 stages, 0.05 s hit-stop, 2 px jolt.
//   P      one clean beat on his card: p-wisp mist rises (the price), p-eye opens closed -> half -> open, p-glow, p-drop droplets fly from the
//          target back into the card (lifesteal), the eye closes and fades. Plays once per action; never nested inside basic or Q.
//   Q      MEDIUM, close strike: q-swirl round the target, q-echo, q-crescent (sweep from the left end), q-flash core + 0.067 s hit-stop + 4 px jolt, q-spray right end.
//   E      create: e-ribbon rise, e-bubble stages 1 -> 4 grow on his card, e-glint; gone by 0.9 s (the amount lives on the hp bar only).
//   E-break (sangrath_shield_break, played by the match hook when a hit EMPTIES his shield): x-burst stages 1 -> 4, x-flash, x-frag and x-drop on that card.
//   R      scene on his card (no hit-stop, no shake): r-ground, r-flame both sides, r-demon2, r-flare on the centre, r-ember; holds, fades.
//   R end  sangrath_demon_expire (LIGHT: r-mist sinks into the card) and sangrath_demon_consume (STRONG: r-shatter then r-revive).
import { gfx, ImageAsset, JsonAsset, Node, Rect, resources, Size, Sprite, SpriteFrame, Texture2D, UIOpacity, UITransform } from "cc";
import { clamp, dist, ease, lerp, mix, over, polar, shift, wait } from "../helpers";
import { angleOf } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

const DIR = "vfx/sangrath";
/** Game units per mockup-crop px (the mockup crops are 1536x1024 of the 1280x720 page: lane spacing 298.7 px = 210 units). */
const U = 210 / 298.7;
/** Game units per sheet px (1 cell = 256 px = one card width = 171 crop px). */
const KU = (171 / 256) * U;
/** Half the board width in game units (mockup crop x 35..1500 around the middle lane). */
const BOARD_HALF = 734 * U;
/** Mockup crop px of the middle lane's card centre (x) and of the two rows' card centres (y). */
const CX = 764;
const ROW_FAR = 275;
const ROW_NEAR = 757;
const DEG = Math.PI / 180;

interface Fx {
  layer: Node;
}

const hash = (...n: number[]): number => {
  let s = 0;
  n.forEach((v, i) => (s += v * (12.9898 + i * 7.233)));
  const x = Math.sin(s) * 43758.5453;
  return x - Math.floor(x);
};

/** The hops to play: the engine's, else one damage hop per target (the caster itself when there is none). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

// ---- kit pages: SpriteFrames cut from the rects of <skill>-<n>-spritesheet.json ----

interface Item {
  add: boolean;
  frames: SpriteFrame[];
}
type Kit = Record<string, Item>;

const KITS = new Map<string, Promise<Kit>>();

/** The packed pages of each skill: resources/vfx/sangrath/<skill>-<n>-spritesheet. */
const PAGES: Record<string, number[]> = { basic: [1, 2, 3], p: [1], q: [1, 2], e: [1], ebreak: [1], r: [1, 3, 4] };

interface PageJson {
  items: Record<string, { blend?: string; frames: { x: number; y: number; w: number; h: number }[] }>;
}

export const loadPage = (name: string): Promise<Kit | null> =>
  new Promise((resolve) => {
    const path = `${DIR}/${name}-spritesheet`;
    resources.load(path, ImageAsset, (e1, img) => {
      if (e1 || !img) return resolve(null);
      resources.load(path, JsonAsset, (e2, js) => {
        if (e2 || !js) return resolve(null);
        // two textures of the same image: normal and additive sprites never share a texture, so the 2D batcher cannot merge them
        const texN = new Texture2D();
        texN.image = img;
        const texA = new Texture2D();
        texA.image = img;
        const out: Kit = {};
        for (const [k, it] of Object.entries((js.json as PageJson).items)) {
          out[k] = {
            add: it.blend === "add",
            frames: it.frames.map((f) => {
              const sf = new SpriteFrame();
              sf.texture = it.blend === "add" ? texA : texN;
              sf.rect = new Rect(f.x, f.y, f.w, f.h);
              sf.originalSize = new Size(f.w, f.h);
              sf.packable = false;
              return sf;
            }),
          };
        }
        resolve(out);
      });
    });
  });

const kitOf = (skill: string): Promise<Kit> => {
  const have = KITS.get(skill);
  if (have) return have;
  const load = (async (): Promise<Kit> => {
    const out: Kit = {};
    // the numbered pages of a skill (not always consecutive: r has 1, 3 and 4)
    for (const n of PAGES[skill] ?? [1]) {
      const page = await loadPage(`${skill}-${n}`);
      if (page) Object.assign(out, page);
    }
    if (!Object.keys(out).length) console.warn(`sangrath: no kit page for ${skill}`);
    return out;
  })();
  KITS.set(skill, load);
  return load;
};

// ---- layers ----

interface Spr {
  node: Node;
  ut: UITransform;
  op: UIOpacity;
  sprite: Sprite;
}

const spr = (fx: Fx, add: boolean): Spr => {
  const node = new Node("sg");
  node.layer = fx.layer.layer;
  const ut = node.addComponent(UITransform);
  const sprite = node.addComponent(Sprite);
  sprite.sizeMode = Sprite.SizeMode.CUSTOM;
  const blend = sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = add ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  fx.layer.addChild(node);
  node.setPosition(0, -4000);
  return { node, ut, op, sprite };
};

/** One sprite drawing the frames of a painted item (a piece has one frame, a strip its stages, a particle its variants). */
interface Lay {
  s: Spr;
  item: Item;
}

export const lay = (fx: Fx, kit: Kit, name: string): Lay | null => {
  const item = kit[name];
  if (!item || !item.frames.length) {
    console.warn(`sangrath: missing piece ${name}`);
    return null;
  }
  return { s: spr(fx, item.add), item };
};

export const kill = (...ls: (Lay | null)[]): void => ls.forEach((l) => l?.s.node.isValid && l.s.node.destroy());

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);

/** The pose of a layer: opacity, scale (k, or kx / ky), rotation (radians, counter-clockwise, y up), frame, reveal fraction. */
interface Pz {
  a: number;
  k?: number;
  kx?: number;
  ky?: number;
  rot?: number;
  f?: number;
  /** Pivot of the x scale along the picture's own x axis (-1 left end, +1 right end): the stroke grows from that end, no mask. */
  piv?: number;
  /** Mirror the whole picture left-right / turn it over (the anchor of a hit piece sets these). */
  mir?: boolean;
  flip?: boolean;
}

/** Draws layer `l` with the centre of its box on the game point `p`. */
export const draw = (l: Lay | null, p: Pt, z: Pz): void => {
  if (!l || !l.s.node.isValid) return;
  const s = l.s;
  if (z.a <= 0.004) {
    s.op.opacity = 0;
    return;
  }
  const f = l.item.frames[clamp(z.f ?? 0, 0, l.item.frames.length - 1)];
  if (s.sprite.spriteFrame !== f) {
    s.sprite.spriteFrame = f;
    (s.sprite as unknown as { _updateBlendFunc?: () => void })._updateBlendFunc?.();
    s.ut.setContentSize(f.rect.width * KU, f.rect.height * KU);
  }
  const mx = z.mir ? -1 : 1;
  const my = z.flip ? -1 : 1;
  const kx = z.kx ?? z.k ?? 1;
  // growing from a pivot end: slide the centre so that end stays put (along the picture's rotated x axis)
  const slide = (z.piv ?? 0) * (f.rect.width * KU * 0.5) * (1 - Math.abs(kx));
  const rot = z.rot ?? 0;
  s.node.setPosition(p.x + mx * Math.cos(rot) * slide, p.y + my * Math.sin(rot) * slide);
  s.node.angle = (rot * mx * my * 180) / Math.PI;
  s.node.setScale(kx * mx, (z.ky ?? z.k ?? 1) * my);
  s.op.opacity = Math.round(255 * clamp(z.a, 0, 1));
};

/** Box height of a layer in game units at scale 1 (flames are bottom aligned inside their box). */
const boxH = (l: Lay | null): number => (l ? l.item.frames[0].rect.height * KU : 0);

// ---- the board ----

/** Where the board's card standing on `at` really is (the node position is not its centre when the anchor is not 0.5). */
export const centreOf = (ctx: VfxCtx, at: Pt): Pt => {
  const card = boardCardAt(ctx.layer, at);
  const ut = card?.getComponent(UITransform);
  if (!card || !ut) return at;
  return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
};

/** The lane (0..4) of a point: the slot of the row nearest in x. */
const laneOf = (row: Pt[], p: Pt): number => row.reduce((best, q, i) => (Math.abs(q.x - p.x) < Math.abs(row[best].x - p.x) ? i : best), 0);

/** The real board rect in x (game units): the middle lane's x +- half the board, 12 units inside the frame. */
const edgeX = (ctx: VfxCtx): { lo: number; hi: number } => {
  const m = ctx.rows.foe[2]?.x ?? ctx.rows.ally[2]?.x ?? 0;
  return { lo: m - BOARD_HALF + 12, hi: m + BOARD_HALF - 12 };
};

/** Maps mockup crop px (a picture of the board) to game units around a card centre: mirrored, turned over and slid inside the board. */
interface Anch {
  c: Pt;
  refY: number;
  mir: boolean;
  flip: boolean;
  dx: number;
}

/** Slide (game units) that brings the crop-px box [x0, x1] drawn around the card centre `cx` inside the board. */
const slideOf = (cx: number, lim: { lo: number; hi: number }, x0: number, x1: number, mir: boolean): number => {
  const a = cx + (mir ? -(x1 - CX) : x0 - CX) * U;
  const b = cx + (mir ? -(x0 - CX) : x1 - CX) * U;
  return Math.max(0, lim.lo - a) - Math.max(0, b - lim.hi);
};

const anchor = (c: Pt, refY: number, mir: boolean, flip: boolean, lim: { lo: number; hi: number }, x0: number, x1: number): Anch => ({ c, refY, mir, flip, dx: slideOf(c.x, lim, x0, x1, mir) });

/** The game point of the mockup crop px (px, py) under anchor `A`. */
const at = (A: Anch, px: number, py: number): Pt => ({ x: A.c.x + (A.mir ? -1 : 1) * (px - CX) * U + A.dx, y: A.c.y - (A.flip ? -1 : 1) * (py - A.refY) * U });

/** The pose flags of anchor `A` for a piece with the mockup rotation `rot` (radians). */
const pz = (A: Anch, z: Pz): Pz => ({ ...z, mir: A.mir, flip: A.flip });

/** Shakes the board's card on `slot`; `dir` pushes it along the blow first. */
export const jolt = (layer: Node, slot: Pt, amp: number, dir: number, secs = 0.2): void => {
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

/** A flash / flare popping with its centre on `p`: scale k0 -> k1, fading after `hold`. */
const pop = (fx: Fx, l: Lay | null, p: Pt, secs: number, o: { k0: number; k1: number; hold?: number; peak?: number; f?: number }): Promise<void> =>
  over(fx.layer, secs, (t) => {
    const g = ease.out(Math.min(1, t * 2.4));
    draw(l, p, { a: Math.min(1, t * 14) * (o.peak ?? 0.9) * (1 - ramp(t, o.hold ?? 0.3, 1)), k: lerp(o.k0, o.k1, g), f: o.f });
  }).then(() => kill(l));

interface Spray {
  /** Direction (radians, y up) the painted head points at when the piece is drawn unrotated. */
  head: number;
  /** Frames to draw (-1 = a random one). */
  k: number;
}

/** Painted droplets / fragments bursting from `from` along `base` +- `spread`, falling a little, optionally ending anywhere inside the board. */
const spray = (fx: Fx, kit: Kit, name: string, from: Pt, base: number, spread: number, n: number, reach: number, secs: number, o: Spray & { lim: { lo: number; hi: number }; seed: number; fall?: number; spin?: number; delay?: number }): Promise<void> => {
  const bits = Array.from({ length: n }, (_, i) => {
    const l = lay(fx, kit, name);
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * 2 * spread : 0) + (hash(i, o.seed + 3) - 0.5) * 0.4;
    return { l, f: Math.floor(hash(i, o.seed) * (l?.item.frames.length ?? 1)) % Math.max(1, l?.item.frames.length ?? 1), a, r: reach * (0.65 + 0.5 * hash(i, o.seed + 5)), spin: (hash(i, o.seed + 9) - 0.5) * (o.spin ?? 0) };
  });
  const wait0 = o.delay ?? 0;
  return over(fx.layer, secs + wait0, (t0) => {
    const t = clamp((t0 * (secs + wait0) - wait0) / secs, 0, 1);
    bits.forEach(({ l, f, a, r, spin }) => {
      if (t <= 0) return draw(l, from, { a: 0 });
      const e = ease.out(t);
      const p = shift(polar(from, a, r * e), 0, -(o.fall ?? 22) * t * t);
      const dir = Math.atan2(Math.sin(a) * e * r - (o.fall ?? 22) * 2 * t * t, Math.cos(a) * e * r);
      draw(l, { x: clamp(p.x, o.lim.lo, o.lim.hi), y: p.y }, { a: Math.min(1, t * 9) * (1 - ramp(t, 0.5, 1)) ** 1.1, rot: dir - o.head + spin * t, k: o.k * (1 - 0.3 * t), f });
    });
  }).then(() => kill(...bits.map((b) => b.l)));
};

// ---- P: the blood price (one clean beat) ----

/** When the last P beat started (ms): several procs in one action play ONE beat. */
let lastBeat = 0;

/**
 * Sangrath's P beat on his own card centre C: two p-wisp rise out of C (the price), the p-eye opens closed -> half -> open in front of the
 * card (~0.9 opacity), p-glow faint behind the pupil, then four p-drop fly as head + trail from `prey` (the unit he hit, if any) on a short
 * arc into C (lifesteal), the eye closes and everything fades. About 0.9 s; nothing stays.
 */
const bloodPrice = async (ctx: VfxCtx, prey: Pt | null): Promise<void> => {
  const now = Date.now();
  if (now - lastBeat < 1500) return;
  lastBeat = now;
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("p");
  const C = centreOf(ctx, ctx.from);
  const glow = lay(fx, kit, "p-glow");
  const wisps = [0, 1].map((i) => lay(fx, kit, "p-wisp"));
  const eye = lay(fx, kit, "p-eye");
  const T = prey ? centreOf(ctx, prey) : null;
  const drops = Array.from({ length: T ? 4 : 0 }, (_, i) => ({ head: lay(fx, kit, "p-drop"), trail: [lay(fx, kit, "p-drop"), lay(fx, kit, "p-drop"), lay(fx, kit, "p-drop")], i }));
  const side = T && T.x < C.x ? -1 : 1;
  const arc = (i: number, u: number): Pt => {
    const from = shift(T as Pt, (i - 1.5) * 9, 0);
    const mid = { x: (from.x + C.x) / 2 + side * 30 + (i - 1.5) * 10, y: (from.y + C.y) / 2 };
    return mix(mix(from, mid, u), mix(mid, C, u), u);
  };
  await over(layer, 0.9, (t) => {
    // the eye: closed 0..0.12, half 0.12..0.3, open 0.3..0.6, half 0.6..0.7, closed 0.7..0.8, gone by 0.9
    const phase = t < 0.3 ? ramp(t, 0.1, 0.3) * 2 : t < 0.6 ? 2 : 2 - ramp(t, 0.6, 0.8) * 2;
    const fade = Math.min(1, t * 9) * (1 - ramp(t, 0.78, 0.9));
    const w = (i: number): number => clamp(1 - Math.abs(phase - i), 0, 1);
    for (let i = 0; i < 3; i++) draw(eye, C, { a: 0.75 * fade * w(i), k: lerp(0.9, 1.0, ease.out(Math.min(1, t * 3))), f: i });
    draw(glow, C, { a: 0.55 * fade * ramp(phase, 1, 2), k: 0.8 + 0.3 * ramp(t, 0.1, 0.5) });
    wisps.forEach((wl, i) => {
      const u = clamp(t * 1.5 - i * 0.05, 0, 1);
      draw(wl, { x: C.x + (i ? 26 : -26) + Math.sin(u * 6 + i * 2) * 5, y: C.y + 12 + 70 * ease.out(u) }, { a: Math.sin(Math.PI * u) ** 0.8 * 0.9, k: 0.75 + 0.3 * u, f: i });
    });
    if (T) {
      drops.forEach(({ head, trail, i }) => {
        const u = clamp((t - 0.22 - i * 0.04) / 0.32, 0, 1);
        if (u <= 0 || u >= 1) {
          draw(head, C, { a: 0 });
          trail.forEach((tl) => draw(tl, C, { a: 0 }));
          return;
        }
        const q = arc(i, ease.in(u) * 0.85 + u * 0.15);
        const dir = angleOf(arc(i, Math.max(0, u - 0.04)), arc(i, Math.min(1, u + 0.04)));
        draw(head, q, { a: Math.min(1, u * 8) * (1 - ramp(u, 0.85, 1)), rot: dir + Math.PI / 2, k: 0.9, f: 0 });
        trail.forEach((tl, j) => draw(tl, arc(i, Math.max(0, ease.in(u) * 0.85 + u * 0.15 - 0.05 * (j + 1))), { a: (0.45 - 0.13 * j) * Math.min(1, u * 8) * (1 - ramp(u, 0.85, 1)), rot: dir + Math.PI / 2, k: 0.8 - 0.15 * j, f: 0 }));
      });
    }
  });
  kill(glow, ...wisps, eye, ...drops.flatMap((d) => [d.head, ...d.trail]));
};

/** The P beat as its own skill / event: the prey is the last damage target of this play, if any. */
const passive = async (ctx: VfxCtx): Promise<void> => {
  hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  const dmg = hopsOf(ctx).filter((h) => h.kind === "damage" && dist(h.to, ctx.from) > 20);
  await bloodPrice(ctx, dmg.length ? dmg[dmg.length - 1].to : null);
};

// ---- basic ----

/** The game point of the frame position (X, Y) (game units, y up, unmirrored picture) around anchor `A`'s card centre. */
const loc = (A: Anch, X: number, Y: number): Pt => ({ x: A.c.x + (A.mir ? -1 : 1) * X, y: A.c.y + (A.flip ? -1 : 1) * Y });

/** The world angle (radians) of the frame angle `a` under anchor `A`'s mirror / turn-over. */
const worldAngle = (A: Anch, a: number): number => Math.atan2((A.flip ? -1 : 1) * Math.sin(a), (A.mir ? -1 : 1) * Math.cos(a));

/** The frame position of the CENTRE of a piece whose painted point (offset `off` from its centre, unrotated) must sit on frame point `P` at rotation `rot`. */
const centreFor = (P: { X: number; Y: number }, off: { x: number; y: number }, rot: number): { X: number; Y: number } => ({
  X: P.X - (Math.cos(rot) * off.x - Math.sin(rot) * off.y),
  Y: P.Y - (Math.sin(rot) * off.x + Math.cos(rot) * off.y),
});

/** Opacity of the four hit stages (crossfade) at growth g (0..1). */
const stageW = (g: number, i: number): number => clamp(1 - Math.abs(g * 3 - i), 0, 1);

/**
 * Basic (LIGHT tier: core 0.9 W, hit-stop 3 frames, jolt 2 px, life ~0.35 s, ~4 droplets). Melee: nothing travels from his card. At the
 * target T: b-tipglow (first, behind), b-smear (two copies, revealed by an alpha + scale sweep from its start, never a mask), b-streak, two
 * b-tip afterimages and the b-tip itself cut in from the upper right (ease-in) so its POINT lands exactly on T; at contact the four b-hit
 * stages crossfade on T (created last, on top), 0.05 s hit-stop, 2 px jolt, ~4 b-drop droplets, quick fade.
 */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("basic");
  const me = centreOf(ctx, ctx.from);
  const lim = edgeX(ctx);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    if (hop.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const c = centreOf(ctx, hop.to);
    const lane = laneOf(ctx.rows.foe, hop.to);
    const A = anchor(c, ROW_FAR, lane >= 3, c.y < me.y, lim, 740, 790);
    const TH = 213 * DEG; // the swing runs down-left
    const TK = 1.35; // the tip group is drawn 1.35x so it reads as a crimson serrated point about 1 W long
    const TIP = { x: 98.5 * KU * TK, y: 2.9 * KU * TK }; // painted point of b-tip, from its centre
    const GLOW = { x: 147.5 * KU * TK, y: 15.5 * KU * TK }; // painted point of b-tipglow
    const FROM = { X: 190 * Math.cos(33 * DEG), Y: 190 * Math.sin(33 * DEG) }; // where the point starts (upper right of T)
    const rotAt = (u: number): number => TH + 10 * DEG * (1 - u);
    const tipAt = (u: number): { X: number; Y: number } => ({ X: lerp(FROM.X, 0, u), Y: lerp(FROM.Y, 0, u) });
    const blow = worldAngle(A, TH);
    // creation order = draw order: glow, smear, streak, afterimages, tip, droplets, hit core last
    const glow = lay(fx, kit, "b-tipglow");
    const smear = [lay(fx, kit, "b-smear"), lay(fx, kit, "b-smear")];
    const streak = lay(fx, kit, "b-streak");
    const ghosts = [lay(fx, kit, "b-tip"), lay(fx, kit, "b-tip")];
    const tip = lay(fx, kit, "b-tip");
    const glowTop = lay(fx, kit, "b-tipglow"); // one more additive glow ON TOP of the tip: it glows hot red
    const dropsDone = spray(fx, kit, "b-drop", c, blow, 2.0, 4, 62, 0.4, { head: 205 * DEG, k: 0.7, lim, seed: 3 + i, fall: 16, spin: 1.2, delay: 0.25 });
    const hit = [0, 1, 2, 3].map(() => lay(fx, kit, "b-hit"));
    const hit2 = [0, 1, 2, 3].map(() => lay(fx, kit, "b-hit")); // a second additive copy: the star reads on any card colour
    const smearAt = at(A, 811, 222);
    const drawTip = (u: number, a: number, speed: number, f: number): void => {
      const gap = 0.03 + 0.2 * speed;
      ghosts.forEach((g, k) => {
        const v = Math.max(0, u - gap * (k + 1));
        const r = rotAt(v);
        const q = centreFor(tipAt(v), TIP, r);
        draw(g, loc(A, q.X, q.Y), pz(A, { a: a * (k ? 0.18 : 0.35) * clamp(speed * 3, 0, 1), rot: r, f, k: TK }));
      });
      const r = rotAt(u);
      const gq = centreFor(tipAt(u), GLOW, r);
      draw(glow, loc(A, gq.X, gq.Y), pz(A, { a, rot: r, k: TK }));
      const q = centreFor(tipAt(u), TIP, r);
      draw(tip, loc(A, q.X, q.Y), pz(A, { a, rot: r, f, k: TK }));
      draw(glowTop, loc(A, gq.X, gq.Y), pz(A, { a: 0.5 * a, rot: r, k: TK }));
      const len = 0.25 + 0.45 * speed;
      const P = tipAt(u);
      draw(streak, loc(A, P.X + Math.cos(33 * DEG) * 100 * len, P.Y + Math.sin(33 * DEG) * 100 * len), pz(A, { a: 0.8 * speed * a, rot: 33 * DEG, kx: len, ky: 0.7 }));
    };
    await over(layer, 0.2, (t) => {
      const u = t ** 2.2;
      drawTip(u, Math.min(1, 0.4 + t * 4), clamp(t, 0, 1) ** 1.6, Math.floor(t * 12) % 2);
      // the stroke appears by alpha + a scale sweep from its start (the upper right): the painted tapered ends always show whole
      smear.forEach((s) => draw(s, smearAt, pz(A, { a: 0.85 * ramp(t, 0, 0.45), kx: lerp(0.6, 1, ease.out(ramp(t, 0, 1))), piv: 1 })));
    });
    ghosts.forEach((g) => draw(g, c, { a: 0 }));
    draw(streak, c, { a: 0 });
    drawTip(1, 1, 0, 0);
    await wait(layer, 0.05); // hit-stop: 3 frames
    ctx.onBeat?.(i);
    jolt(layer, hop.to, 2, blow, 0.15);
    await over(layer, 0.35, (t) => {
      const g = ramp(t, 0, 0.65);
      const k = lerp(1.9, 2.7, ease.out(Math.min(1, t * 3))); // the painted star fills ~70% of its cell: the visible core is ~0.9 W
      const out = 1 - ramp(t, 0.45, 1);
      hit.forEach((h, s) => {
        const a = Math.min(1, t * 14) * out * stageW(g, s);
        draw(h, c, { a, k, f: s });
        draw(hit2[s], c, { a: a * 0.8, k: k * 0.9, f: s });
      });
      const hold = 1 - ramp(t, 0.35, 0.9);
      const r = rotAt(1);
      const q = centreFor({ X: 0, Y: 0 }, TIP, r);
      const gq = centreFor({ X: 0, Y: 0 }, GLOW, r);
      draw(glow, loc(A, gq.X, gq.Y), pz(A, { a: hold, rot: r, k: TK }));
      draw(tip, loc(A, q.X, q.Y), pz(A, { a: hold, rot: r, k: TK }));
      draw(glowTop, loc(A, gq.X, gq.Y), pz(A, { a: 0.5 * hold, rot: r, k: TK }));
      smear.forEach((s) => draw(s, smearAt, pz(A, { a: 0.85 * (1 - ramp(t, 0.1, 0.8)) })));
    });
    await dropsDone;
    kill(glow, glowTop, ...smear, streak, ...ghosts, tip, ...hit, ...hit2);
  }
};

// ---- Q ----

/**
 * Q Crimson Cleave (MEDIUM tier: core 1.0 W, hit-stop 4 frames, jolt 4 px, life ~0.45 s, ~8 droplets), a close strike at the target. The
 * strokes keep their mockup size and position. Created in order: q-swirl (2 copies, fade in with a small rotation sweep, looping round the
 * target), q-echo, q-crescent copies (revealed by alpha + a scale sweep from the left end, never a mask), the q-spray droplets, then the
 * q-flash core last. Droplets fly off the right end (mirrored at the right corner). Nothing travels from his card.
 */
const cleave = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("q");
  const me = centreOf(ctx, ctx.from);
  const lim = edgeX(ctx);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    if (hop.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const c = centreOf(ctx, hop.to);
    const lane = laneOf(ctx.rows.foe, hop.to);
    const A = anchor(c, ROW_FAR, lane >= 4, c.y < me.y, lim, 440, 1100);
    const swirl = [lay(fx, kit, "q-swirl"), lay(fx, kit, "q-swirl"), lay(fx, kit, "q-swirl")];
    const echo = lay(fx, kit, "q-echo");
    const echo2 = lay(fx, kit, "q-echo");
    // two copies of the crescent further back along the sweep (scaled 0.94 / 0.88, opacity 0.45 / 0.25) so it reads as 4-5 ribbons
    const back = [lay(fx, kit, "q-crescent"), lay(fx, kit, "q-crescent")];
    const cres = [lay(fx, kit, "q-crescent"), lay(fx, kit, "q-crescent")];
    const backAt = [at(A, 740 - 12, 290 - 5), at(A, 740 - 24, 290 - 10)];
    const cresAt = at(A, 740, 290);
    const echoAt = at(A, 690, 340);
    const echo2At = at(A, 640, 238); // a second ribbon looping above the crescent (turned over), as in the mockup
    const swirlAt = at(A, 745, 275);
    const tail = worldAngle(A, 0.5);
    const dropsDone = spray(fx, kit, "q-spray", at(A, 880, 300), tail, 0.9, 8, 150, 0.45, { head: 205 * DEG, k: 0.8, lim, seed: 11 + i, fall: 14, spin: 0.6, delay: 0.3 + 0.067 });
    const core = [lay(fx, kit, "q-flash"), lay(fx, kit, "q-flash")];
    const sweep = (t: number, a: number): number => lerp(0.6, 1, ease.out(ramp(t, a, 1)));
    const drawSwirl = (a: number, rot: number): void => {
      draw(swirl[0], swirlAt, pz(A, { a: Math.min(1, 1.3 * a), k: 1.25, rot, f: 0 }));
      draw(swirl[2], swirlAt, pz(A, { a: 0.9 * a, k: 1.45, rot: -rot * 1.2 - 3 * DEG, f: 0 }));
      draw(swirl[1], swirlAt, pz(A, { a: Math.min(1, 1.1 * a), k: 1.15, rot: -rot * 0.8 + 4 * DEG, f: 1 }));
    };
    await over(layer, 0.3, (t) => {
      drawSwirl(ramp(t, 0, 0.5), lerp(-14 * DEG, 0, ease.out(t)));
      draw(echo, echoAt, pz(A, { a: 0.7 * ramp(t, 0, 0.3), kx: sweep(t, 0), piv: -1 }));
      draw(echo2, echo2At, pz(A, { a: 0.6 * ramp(t, 0.05, 0.35), kx: sweep(t, 0.05), ky: -1, piv: -1 }));
      back.forEach((b, k) => draw(b, backAt[k], pz(A, { a: (k ? 0.25 : 0.45) * ramp(t, 0.1, 0.4), kx: (k ? 0.88 : 0.94) * sweep(t, 0.1), ky: k ? 0.88 : 0.94, piv: -1 })));
      cres.forEach((cr, k) => draw(cr, cresAt, pz(A, { a: (k ? 0.55 : 0.95) * ramp(t, 0.05, 0.35), kx: sweep(t, 0.05), ky: 1.15, piv: -1 })));
    });
    await wait(layer, 0.067); // hit-stop: 4 frames
    ctx.onBeat?.(i);
    jolt(layer, hop.to, 4, A.flip ? -0.4 : 0.4, 0.2);
    await over(layer, 0.45, (t) => {
      const out = 1 - ramp(t, 0.3, 1);
      drawSwirl(out, lerp(0, 8 * DEG, t));
      const stroke = 1 - ramp(t, 0.15, 0.9);
      draw(echo, echoAt, pz(A, { a: 0.7 * (1 - ramp(t, 0, 0.6)), piv: -1 }));
      draw(echo2, echo2At, pz(A, { a: 0.6 * (1 - ramp(t, 0, 0.6)), ky: -1, piv: -1 }));
      back.forEach((b, k) => draw(b, backAt[k], pz(A, { a: (k ? 0.25 : 0.45) * (1 - ramp(t, 0.1, 0.8)), kx: k ? 0.88 : 0.94, ky: k ? 0.88 : 0.94, piv: -1 })));
      cres.forEach((cr, k) => draw(cr, cresAt, pz(A, { a: (k ? 0.55 : 0.95) * stroke, ky: 1.15, piv: -1 })));
      const g = ease.out(Math.min(1, t * 2.4));
      draw(core[0], loc(A, 0, 0), pz(A, { a: Math.min(1, t * 14) * 0.9 * (1 - ramp(t, 0.3, 0.9)), k: lerp(0.9, 1.3, g) }));
      draw(core[1], loc(A, 0, 0), pz(A, { a: Math.min(1, t * 14) * (1 - ramp(t, 0.3, 0.8)), k: lerp(0.45, 0.7, g) }));
    });
    await dropsDone;
    kill(...swirl, echo, echo2, ...back, ...cres, ...core);
  }
};

// ---- E ----

/**
 * E create (self, on his card centre; plays once and is GONE, the amount lives on the hp bar): two e-ribbon rise from C into the wall,
 * e-bubble stages 1 -> 4 crossfade while growing 0.7 -> 1.0 centred exactly on C, e-glint flickers at the upper right; the whole bubble fades by 0.9 s.
 */
const bloodGuard = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("e");
  const hops = hopsOf(ctx);
  const gi = hops.findIndex((h) => h.kind === "shield");
  const C = centreOf(ctx, gi >= 0 ? hops[gi].to : ctx.from);
  const rib = [lay(fx, kit, "e-ribbon"), lay(fx, kit, "e-ribbon")];
  const bubble = [0, 1, 2, 3].map(() => lay(fx, kit, "e-bubble"));
  const rim = [0, 1, 2, 3].map(() => lay(fx, kit, "e-bubble")); // one extra additive copy (0.4) for a bolder rim
  const glint = lay(fx, kit, "e-glint");
  let beat = false;
  await over(layer, 0.95, (t) => {
    const g = ease.out(ramp(t, 0.05, 0.5)); // growth 0..1
    const stage = g * 3;
    const out = 1 - ramp(t, 0.72, 1);
    const k = lerp(0.7, 1.0, g);
    bubble.forEach((b, i) => draw(b, C, { a: Math.min(1, t * 10) * out * clamp(1 - Math.abs(stage - i), 0, 1) * 0.9, k, f: i }));
    // at the peak the last two stages are held together
    rim.forEach((b, i) => draw(b, C, { a: Math.min(1, t * 10) * out * 0.7 * clamp(1 - Math.abs(stage - i), 0, 1) + (i >= 2 ? 0.45 * ramp(g, 0.5, 1) * out : 0), k, f: i }));
    rib.forEach((r, i) => {
      const u = clamp(t * 2.2 - i * 0.08, 0, 1);
      draw(r, { x: C.x + (i ? 1 : -1) * (30 + 18 * u), y: C.y - 20 + 62 * ease.out(u) }, { a: Math.sin(Math.PI * u) ** 0.8 * 0.9 * out, k: 0.8, f: i });
    });
    draw(glint, { x: C.x + 56, y: C.y + 56 }, { a: ramp(t, 0.45, 0.6) * (1 - ramp(t, 0.62, 0.8)), k: 0.6 + 0.5 * Math.sin(Math.PI * ramp(t, 0.45, 0.8)) });
    if (!beat && t > 0.4) {
      beat = true;
      hops.forEach((_h, i) => ctx.onBeat?.(i));
    }
  });
  if (!beat) hops.forEach((_h, i) => ctx.onBeat?.(i));
  kill(...rib, ...bubble, ...rim, glint);
};

/**
 * E break (key sangrath_shield_break), on the card whose shield emptied: x-burst stages 1 -> 4 crossfade while growing 1.0 -> 1.25, x-flash at the
 * top of the ring, x-frag fragments and x-drop droplets fly outward. About 0.6 s. (The shared engine does not fire a shield-break event yet:
 * playable from the gallery.)
 */
const shieldBreak = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("ebreak");
  const lim = edgeX(ctx);
  const C = centreOf(ctx, ctx.from);
  const burst = [0, 1, 2, 3].map(() => lay(fx, kit, "x-burst"));
  const burst2 = [0, 1, 2, 3].map(() => lay(fx, kit, "x-burst"));
  const burst3 = [1, 2].map(() => lay(fx, kit, "x-burst")); // stages 2 and 3 get one more additive copy (0.4): a thicker ring
  const flash = lay(fx, kit, "x-flash");
  const ring = shift(C, 0, 43 * U); // the painted ring sits 21 crop px below the middle of its box, and the mockup ring is centred 22 px above C
  const top = shift(C, 0, 165 * U);
  void spray(fx, kit, "x-frag", C, 0, Math.PI, 8, 120, 0.55, { head: 90 * DEG, k: 1.26, lim, seed: 31, fall: 18, spin: 3 });
  void spray(fx, kit, "x-drop", C, 0, Math.PI, 10, 150, 0.6, { head: 90 * DEG, k: 0.9, lim, seed: 41, fall: 26, spin: 3 });
  void pop(fx, flash, top, 0.4, { k0: 0.5, k1: 0.9, hold: 0.25, peak: 0.9 });
  await over(layer, 0.6, (t) => {
    const g = ramp(t, 0, 0.8);
    const stage = g * 3;
    const k = lerp(1.0, 1.25, ease.out(g));
    burst.forEach((b, i) => { const o = { a: Math.min(1, t * 14) * clamp(1 - Math.abs(stage - i), 0, 1), k, f: i }; draw(b, ring, o); draw(burst2[i], ring, { ...o, a: o.a * 0.8 }); if (i === 1 || i === 2) draw(burst3[i - 1], ring, { ...o, a: o.a * 0.4 }); });
  });
  kill(...burst, ...burst2, ...burst3);
};

// ---- R ----

/**
 * R Demon form (a self buff: a scene, NO hit-stop, NO shake). On his card centre C, created in this order: r-ground, r-flame stages on both
 * sides, r-demon2 (opacity ~0.9, wings open in 0.25 s, held ~0.4 s, then fades; its smoky lower body sinks into his card, chest and head above
 * it toward the river), the r-flare burst ON the card centre (over the demon), r-ember. About 1.15 s. Standing in the top row: the picture
 * is turned over. At the corners the picture slides inside the real board rect.
 */
const demon = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("r");
  const lim = edgeX(ctx);
  const C = centreOf(ctx, ctx.from);
  const flip = C.y > (ctx.rows.foe[2]?.y ?? C.y); // standing in the top row: the picture is turned over (the enemy is below)
  const A = anchor(C, ROW_NEAR, false, flip, lim, 350, 1180);
  const sy = flip ? -1 : 1;
  const ground = lay(fx, kit, "r-ground");
  const flamesL = [0, 1, 2, 3].map(() => lay(fx, kit, "r-flame"));
  const flamesR = [0, 1, 2, 3].map(() => lay(fx, kit, "r-flame"));
  const body = lay(fx, kit, "r-demon2");
  const flare = lay(fx, kit, "r-flare");
  const flare2 = lay(fx, kit, "r-flare");
  const embers = Array.from({ length: 9 }, () => lay(fx, kit, "r-ember"));
  const D = at(A, 764, 695); // the demon's box centre (owner 2026-12-05: mockup size and height, horns clear the top-row HP bars; wings widened toward the mockup span): its smoky tail sinks into the card, the head sits over the river
  const fh = boxH(flamesL[0]);
  const flameAt = (side: number): Pt => {
    const b = at(A, 764 + side * 215, 740);
    return { x: b.x, y: b.y + sy * (fh * 0.5 * 1.05 - 8 * U) };
  };
  let beat = false;
  await over(layer, 1.15, (t) => {
    const sec = t * 1.15;
    const open = ease.out(ramp(sec, 0, 0.25));
    const gone = 1 - ramp(sec, 0.7, 1.15);
    draw(ground, at(A, 764, 790), pz(A, { a: 0.35 * ramp(sec, 0, 0.2) * gone, k: 0.9 }));
    const stage = ramp(sec, 0.02, 0.5) * 3;
    flamesL.forEach((f, i) => draw(f, flameAt(-1), pz(A, { a: clamp(1 - Math.abs(stage - i), 0, 1) * 0.9 * ramp(sec, 0, 0.15) * gone, k: 1.05, f: i })));
    flamesR.forEach((f, i) => draw(f, flameAt(1), pz(A, { a: clamp(1 - Math.abs(stage - i), 0, 1) * 0.9 * ramp(sec, 0, 0.15) * gone, kx: -1.05, ky: 1.05, f: i })));
    // the demon rises a little from his card while the wings open
    draw(body, { x: D.x, y: D.y - sy * 50 * (1 - open) }, pz(A, { a: 0.9 * Math.min(1, ramp(sec, 0, 0.2)) * gone, kx: 1.5 * lerp(0.6, 1, open), ky: 1.4 }));
    const burst = ease.out(ramp(sec, 0, 0.4));
    draw(flare, C, { a: ramp(sec, 0, 0.06) * (1 - ramp(sec, 0.35, 0.9)), k: lerp(0.35, 0.75, burst) });
    draw(flare2, C, { a: ramp(sec, 0, 0.06) * (1 - ramp(sec, 0.3, 0.8)), k: lerp(0.15, 0.38, burst) });
    embers.forEach((m, i) => {
      const u = (sec * 0.9 + hash(i, 7)) % 1;
      const born = ramp(sec, 0.1 + hash(i, 3) * 0.3, 0.25 + hash(i, 3) * 0.3);
      draw(m, { x: C.x + (hash(i, 9) - 0.5) * 120 * U * 2, y: C.y + sy * (20 + 150 * u) }, { a: Math.sin(Math.PI * u) * 0.9 * born * gone, k: 0.8, f: i % 6 });
    });
    if (!beat && sec > 0.3) {
      beat = true;
      hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
    }
  });
  if (!beat) hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  kill(ground, ...flamesL, ...flamesR, body, flare, flare2, ...embers);
};

/**
 * R form EXPIRED (key sangrath_demon_expire, LIGHT, no shards), on his card centre: 2-3 r-mist wisps sink into the card centre and fade, a
 * faint r-ground glow fades. About 0.6 s.
 */
const demonExpire = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("r");
  const C = centreOf(ctx, ctx.from);
  const flip = C.y > (ctx.rows.foe[2]?.y ?? C.y);
  const sy = flip ? -1 : 1;
  const ground = lay(fx, kit, "r-ground");
  const mists = [0, 1, 2].map(() => lay(fx, kit, "r-mist"));
  const mists2 = [0, 1, 2].map(() => lay(fx, kit, "r-mist")); // a second additive copy of each wisp: it reads on the card
  await over(layer, 0.6, (t) => {
    draw(ground, shift(C, 0, sy * -30 * U), { a: 0.8 * Math.min(1, t * 8) * (1 - ramp(t, 0.3, 1)), k: 1.0 });
    mists.forEach((m, i) => {
      const u = clamp(t * 1.15 - i * 0.07, 0, 1);
      const from = { x: C.x + (i - 1) * 55, y: C.y + sy * (95 - i * 12) };
      const q = { x: lerp(from.x, C.x, ease.in(u)), y: lerp(from.y, C.y, ease.in(u)) };
      const z = { a: Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.8, k: 2.1 - 0.55 * u, f: i, rot: (i - 1) * 0.3 };
      draw(m, q, z);
      draw(mists2[i], q, { ...z, a: z.a, k: z.k * 0.9 });
    });
  });
  kill(ground, ...mists, ...mists2);
};

/**
 * R form CONSUMED (key sangrath_demon_consume, STRONG: the form saved him from death), on his card: r-shatter stages 1 -> 4 crossfade over the
 * card while growing 1.0 -> 1.2 with shards flying out, then r-revive rises from the card centre and fades. About 0.9 s.
 */
const demonConsume = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("r");
  const lim = edgeX(ctx);
  const C = centreOf(ctx, ctx.from);
  const flip = C.y > (ctx.rows.foe[2]?.y ?? C.y);
  const sy = flip ? -1 : 1;
  // three additive copies of the thick painted strip
  const shatter = [0, 1, 2].map(() => [0, 1, 2, 3].map(() => lay(fx, kit, "r-shatter")));
  const shards = spray(fx, kit, "r-ember", C, 0, Math.PI, 12, 200, 0.7, { head: 90 * DEG, k: 1.3, lim, seed: 51, fall: 20, spin: 3 });
  const revive = lay(fx, kit, "r-revive");
  const revive2 = lay(fx, kit, "r-revive");
  const at0 = shift(C, 0, sy * 232 * U); // the demon's anchor: the same spot as the R demon above his card
  await over(layer, 0.9, (t) => {
    const g = ramp(t, 0, 0.55);
    const k = lerp(1.0, 1.25, ease.out(g));
    shatter.forEach((set, c) =>
      set.forEach((l, i) => draw(l, at0, { a: Math.min(1, t * 14) * clamp(1.5 - Math.abs(g * 3 - i) * 0.75, 0, 1) * (c < 1 ? 1 : 0.6) * (1 - ramp(t, 0.6, 0.95)), k, f: i })),
    );
    const u = ramp(t, 0.35, 0.9);
    const rp = { x: C.x, y: C.y + sy * (40 + 100 * ease.out(u)) };
    const ra = Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.7;
    draw(revive, rp, { a: ra, k: 1.65 + 0.6 * u });
    draw(revive2, rp, { a: 0.9 * ra, k: 1.35 + 0.45 * u });
  });
  await shards;
  kill(...shatter.flat(), revive, revive2);
};

defineVariant("sangrath", "sangrath", "Kiếm Máu · painted only (2026-12-05)", () => {
  Object.keys(PAGES).forEach((s) => void kitOf(s));
  registerSkillVfx(basicKey("sangrath"), basic, "Đánh thường");
  registerSkillVfx(skillKey("sangrath", "p"), passive, "Giá Máu (P)");
  registerSkillVfx("sangrath_p", passive, "Giá Máu (P)");
  registerSkillVfx("sangrath_blood_price", passive, "Giá Máu (P) · riêng"); // the gallery runs the P scenario for sangrath_p; this key plays the beat alone
  registerSkillVfx(skillKey("sangrath", "q"), cleave, "Crimson Cleave (Q)");
  registerSkillVfx(skillKey("sangrath", "e"), bloodGuard, "Khiên máu (E)");
  registerSkillVfx("sangrath_shield_break", shieldBreak, "E · khiên vỡ");
  registerSkillVfx(skillKey("sangrath", "r"), demon, "Hoá Quỷ (R)");
  registerSkillVfx("sangrath_demon_expire", demonExpire, "R · hết Dạng Quỷ");
  registerSkillVfx("sangrath_demon_consume", demonConsume, "R · Dạng Quỷ cứu chết");
});
