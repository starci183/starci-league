// Variant "ravessa-vc" v5 (owner 2026-12-04, LAYER SEPARATION from the approved board mockups art/ravessa/vfx/mockup/fx-<skill>.png).
// Every page resources/vfx/ravessa-vc/<skill>-<n>-spritesheet.png/.json holds LAYERS cut out of the mockup of that skill (one Codex edit per
// layer: the big shapes kept whole at the same canvas place, everything else removed). 1 sheet px = 1 board-image px (1280x720); the json
// gives each layer's board offset, so placing every layer at its offset restacks the mockup 1:1, and code only moves, scales, rotates and
// fades the layers (never resizes one alone: only the whole stack follows the cards). Light layers (flash, ribbon, ring, smoke, spirit)
// were painted on black and are drawn ADDITIVE; solids (kunai, lotus) were painted on magenta and are drawn normal.
//   basic  melee: b-kunai thrusts into the target AT the card (nothing crosses the board), b-glow streak and glint pop at the tip.
//   P      p-ring + p-kunai: the ring swirls in round her card and the kunai spiral in from outside to their mockup places.
//   Q      melee stab: q-kunai drives into the target with the top q-ribbon bands as its smear, q-flash pops on the card.
//   E      see shadowStep (cards lift and slide, spirit layers).
//   R      lotus, glow, streams, dart fans and flashes (see emeraldLotus).
// Three beats everywhere: gather, one hit (0.05 s hit-stop, card jolt, pop), short fade. Everything plays once.
import { gfx, ImageAsset, JsonAsset, Node, Rect, resources, Size, Sprite, SpriteFrame, Texture2D, UIOpacity, UITransform } from "cc";
import { clamp, dist, ease, lerp, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, SELF_MOVING, setDodgeHook, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { hash, hopsOf } from "./malus-common";
import { defineVariant } from "./index";

const DIR = "vfx/ravessa-vc";
/** Board-image px per game unit (lane spacing 224 px = 210 units; card centres x 165 390 612 835 1060, rows y 180 and 540). */
const S = 1.0655;
const SLOT_HALF = { w: 90, h: 150 };

/** Where an effect draws. */
interface Fx {
  layer: Node;
}

// ---- kit pages: SpriteFrames cut from the rects of <skill>-<n>-spritesheet.json ----

interface Item {
  /** json blend "add": painted on black, drawn additive. */
  add: boolean;
  /** Board-image px of the layer's top-left corner. */
  offset: [number, number];
  frames: SpriteFrame[];
}
type Kit = Record<string, Item>;

const KITS = new Map<string, Promise<Kit>>();

interface PageJson {
  items: Record<string, { blend?: string; offset?: [number, number]; frames: { x: number; y: number; w: number; h: number }[] }>;
}

/** Loads one page, null when it does not exist. */
const loadPage = (name: string): Promise<Kit | null> =>
  new Promise((resolve) => {
    const path = `${DIR}/${name}-spritesheet`;
    resources.load(path, ImageAsset, (e1, img) => {
      if (e1 || !img) return resolve(null);
      resources.load(path, JsonAsset, (e2, js) => {
        if (e2 || !js) return resolve(null);
        // two textures of the same image: normal and additive sprites never share a texture, so the 2D batcher cannot merge them
        // and draw an additive sprite with a normal item's blend state
        const texN = new Texture2D();
        texN.image = img;
        const texA = new Texture2D();
        texA.image = img;
        const out: Kit = {};
        for (const [k, it] of Object.entries((js.json as PageJson).items)) {
          out[k] = {
            add: it.blend === "add",
            offset: it.offset ?? [0, 0],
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

/** The merged items of every page <skill>-1, <skill>-2 ... until one is missing. */
const kitOf = (skill: string): Promise<Kit> => {
  const have = KITS.get(skill);
  if (have) return have;
  const load = (async (): Promise<Kit> => {
    const out: Kit = {};
    for (let n = 1; n < 9; n++) {
      const page = await loadPage(`${skill}-${n}`);
      if (!page) break;
      Object.assign(out, page);
    }
    if (!Object.keys(out).length) console.warn(`ravessa-vc: no kit page for ${skill}`);
    return out;
  })();
  KITS.set(skill, load);
  return load;
};

/** The names of the items `prefix-1`, `prefix-2` ... of a kit (islands split out of one layer), left to right. */
const family = (kit: Kit, prefix: string): string[] => Object.keys(kit).filter((k) => k.startsWith(`${prefix}-`) && /^\d+$/.test(k.slice(prefix.length + 1))).sort((a, b) => Number(a.slice(prefix.length + 1)) - Number(b.slice(prefix.length + 1)));

// ---- layers ----

interface Spr {
  node: Node;
  ut: UITransform;
  op: UIOpacity;
  sprite: Sprite;
}

const spr = (fx: Fx, add: boolean): Spr => {
  const node = new Node("rv");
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

const kill = (...ls: (Lay | null)[]): void => ls.forEach((l) => l?.s.node.isValid && l.s.node.destroy());

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);

/** One layer of the mockup: its sprite, frame and where it sits on the board image (px of its top-left, size in px). */
interface Lay {
  s: Spr;
  f: SpriteFrame;
  ox: number;
  oy: number;
  w: number;
  h: number;
  fillable: boolean;
}

/** A layer of `kit`; `more` draws a second copy (extra light), `fill` makes it revealable bottom to top. Null when the page lacks it. */
const lay = (fx: Fx, kit: Kit, name: string, fill = false): Lay | null => {
  const it = kit[name];
  const f = it?.frames[0];
  if (!it || !f) {
    console.warn(`ravessa-vc: missing layer ${name}`);
    return null;
  }
  const s = spr(fx, it.add);
  return { s, f, ox: it.offset[0], oy: it.offset[1], w: f.rect.width, h: f.rect.height, fillable: fill };
};

/** Maps a board-image px to game units: the px `px` of the mockup lies on the game point `u`. */
interface Anch {
  u: Pt;
  px: [number, number];
  /** Mirror (flip X) the whole anchored picture about the anchor's vertical axis. */
  mir?: boolean;
}

const unit = (a: Anch, px: number, py: number): Pt => ({ x: a.u.x + (px - a.px[0]) / S, y: a.u.y - (py - a.px[1]) / S });

interface Pz {
  /** Opacity 0..1. */
  a: number;
  /** Uniform scale, or kx / ky. */
  k?: number;
  kx?: number;
  ky?: number;
  /** Rotation about the pivot, radians (y up, counter-clockwise). */
  rot?: number;
  /** Extra shift, game units. */
  dx?: number;
  dy?: number;
  /** Pivot of scale and rotation, board px (the layer centre when absent). */
  pivot?: [number, number];
  /** Part shown of a fillable layer (0 = bottom, 1 = top). */
  fill?: number;
}

/** Centre of the layer's home place, game units. */
const homeOf = (l: Lay, a: Anch): Pt => unit(a, l.ox + l.w / 2, l.oy + l.h / 2);

/** Board frame in mockup px (x): pictures slide inward until their box [x0,x1] (mockup px, anchored at a card centre x=612) sits inside it. */
const slideIn = (lane: number, x0: number, x1: number, mir = false, m0 = 72, m1 = 1148): number => {
  const cx = 612 + 224 * (lane - 2);
  const l0 = cx + (mir ? 1224 - x1 : x0) - 612;
  const l1 = cx + (mir ? 1224 - x0 : x1) - 612;
  return (Math.max(0, m0 - l0) - Math.max(0, l1 - m1)) / S;
};

/** A launch curve: leaves `a` straight up (the mockup's direction) and bends into `b`; point and heading (y up) at u in 0..1. */
const launch = (a: Pt, b: Pt): ((u: number) => { p: Pt; h: number }) => {
  const d = dist(a, b);
  const ux = d > 1 ? (b.x - a.x) / d : 0;
  const uy = d > 1 ? (b.y - a.y) / d : 1;
  const p1 = { x: a.x, y: a.y + d * 0.4 };
  const p2 = { x: b.x - ux * d * 0.3, y: b.y - uy * d * 0.3 };
  return (u) => {
    const m = 1 - u;
    const p = {
      x: m * m * m * a.x + 3 * m * m * u * p1.x + 3 * m * u * u * p2.x + u * u * u * b.x,
      y: m * m * m * a.y + 3 * m * m * u * p1.y + 3 * m * u * u * p2.y + u * u * u * b.y,
    };
    const dx = 3 * m * m * (p1.x - a.x) + 6 * m * u * (p2.x - p1.x) + 3 * u * u * (b.x - p2.x);
    const dy = 3 * m * m * (p1.y - a.y) + 6 * m * u * (p2.y - p1.y) + 3 * u * u * (b.y - p2.y);
    return { p, h: Math.atan2(dy, dx) };
  };
};

/** Shows layer `l` at its mockup place (anchored by `a`) with the pose `z`; scale and rotation act about the pivot. */
const show = (l: Lay | null, a: Anch, z: Pz): void => {
  if (!l || !l.s.node.isValid) return;
  const s = l.s;
  if (z.a <= 0.004) {
    s.op.opacity = 0;
    return;
  }
  if (s.sprite.spriteFrame !== l.f) {
    s.sprite.spriteFrame = l.f;
    (s.sprite as unknown as { _updateBlendFunc?: () => void })._updateBlendFunc?.();
    s.ut.setContentSize(l.w / S, l.h / S);
  }
  if (l.fillable) {
    if (s.sprite.type !== Sprite.Type.FILLED) {
      s.sprite.type = Sprite.Type.FILLED;
      s.sprite.fillType = Sprite.FillType.VERTICAL;
    }
    s.sprite.fillStart = 0;
    s.sprite.fillRange = clamp(z.fill ?? 1, 0.001, 1);
  }
  const c0 = homeOf(l, a);
  const pv = z.pivot ? unit(a, z.pivot[0], z.pivot[1]) : { x: c0.x, y: c0.y };
  const mx = a.mir ? -1 : 1;
  if (a.mir) {
    c0.x = 2 * a.u.x - c0.x;
    pv.x = 2 * a.u.x - pv.x;
  }
  const kx = (z.kx ?? z.k ?? 1) * mx;
  const ky = z.ky ?? z.k ?? 1;
  const rot = (z.rot ?? 0) * mx;
  const vx = (c0.x - pv.x) * kx * mx;
  const vy = (c0.y - pv.y) * ky;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  s.node.setPosition(pv.x + vx * cr - vy * sr + (z.dx ?? 0), pv.y + vx * sr + vy * cr + (z.dy ?? 0));
  s.node.angle = (rot * 180) / Math.PI;
  s.node.setScale(kx, ky);
  s.op.opacity = Math.round(255 * clamp(z.a, 0, 1));
};

// ---- board helpers ----

/** Where the board's card standing on `at` really is (the node position is not its centre when the anchor is not 0.5). */
const centreOf = (ctx: { layer: Node }, at: Pt): Pt => {
  const card = boardCardAt(ctx.layer, at);
  const ut = card?.getComponent(UITransform);
  if (!card || !ut) return at;
  return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
};

/** Shakes the board's card on `slot`; `dir` pushes it along the blow first. */
const jolt = (layer: Node, slot: Pt, amp: number, dir: number, secs = 0.2): void => {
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

/** The tip pops: scale about `pivot` 0.55 -> 1.12 -> 1 with the opacity fading after `hold` (0..1 of the time). */
const pop = (fx: Fx, l: Lay | null, a: Anch, secs: number, o: { k0?: number; k1?: number; hold?: number; pivot?: [number, number]; rot?: number; peak?: number } = {}): Promise<void> =>
  over(fx.layer, secs, (t) => {
    const g = ease.out(Math.min(1, t * 2.4));
    const k = lerp(o.k0 ?? 0.55, o.k1 ?? 1.12, g) + 0.04 * Math.sin(Math.PI * Math.min(1, t * 2));
    show(l, a, { a: Math.min(1, t * 14) * (o.peak ?? 1) * (1 - ramp(t, o.hold ?? 0.35, 1)), k, pivot: o.pivot, rot: (o.rot ?? 0) * t });
  }).then(() => kill(l));

// ---- the kunai's energy (owner 2026-12-05 "nhìn xẻng thô chán": a Blender prop is never shown bare) ----

/** r-kunai tip in board px: r-aura, r-shade and r-burst (R sheet) all share it as their pivot. */
const KT: [number, number] = [618, 172.5];
/** r-kunai length tip -> ring, board px (the aura is scaled to the length of the kunai it wraps). */
const K_LEN = 88;

interface Aura {
  shade: Lay | null;
  violet: Lay | null;
  aura: Lay | null;
}

/**
 * The aura pieces, laid BEFORE the kunai so the kunai stays the core: r-shade (violet, normal blend) and r-violet (additive violet) are
 * drawn 1.15x the jade r-aura so a violet rim shows round it (owner 2026-12-05: the purple must read).
 */
const auraOf = (fx: Fx, rk: Kit): Aura => ({ shade: lay(fx, rk, "r-shade"), violet: lay(fx, rk, "r-violet"), aura: lay(fx, rk, "r-aura") });

/** How far the aura is pulled back behind the tip, aura px (its flames trail the tip instead of leading it). */
const AURA_BACK = 42;
/** The violet layers' size against the jade aura. */
const RIM = 1.15;

/** Draws the three aura layers for pose `z` (pivot = the tip), pulled back along the kunai so the flames trail it. */
const drawAura = (w: Aura, a: Anch, z: Pz, alpha: number): void => {
  const r = (z.rot ?? 0) + Math.PI / 2; // the tip's heading
  const kl = z.ky ?? z.k ?? 1; // along the blade
  const back = (AURA_BACK * kl) / S;
  const zb: Pz = { ...z, dx: (z.dx ?? 0) - Math.cos(r) * back, dy: (z.dy ?? 0) - Math.sin(r) * back };
  const big: Pz = { ...zb, k: undefined, kx: (z.kx ?? z.k ?? 1) * RIM, ky: (z.ky ?? z.k ?? 1) * RIM };
  show(w.shade, a, { ...big, a: alpha * 0.85 });
  show(w.violet, a, { ...big, a: alpha * 0.7 });
  show(w.aura, a, { ...zb, a: alpha });
};

/**
 * Shows the aura on a kunai whose tip sits at board px `tip` (anchored by `a`), pointing along `head` (radians, y up), `len` px long;
 * `dx`/`dy` is the kunai's current shift (game units).
 */
const showAura = (w: Aura, a: Anch, tip: [number, number], head: number, len: number, alpha: number, dx = 0, dy = 0, wide = 1): void =>
  drawAura(w, a, { a: alpha, pivot: KT, rot: head - Math.PI / 2, kx: (len / K_LEN) * wide, ky: len / K_LEN, dx: (tip[0] - KT[0]) / S + dx, dy: (KT[1] - tip[1]) / S + dy }, alpha);

/** Removes the aura layers. */
const killAura = (w: Aura): void => kill(w.shade, w.violet, w.aura);

/** The contact burst of the aura at the kunai tip (one shot, killed at the end). */
const burstAt = (fx: Fx, rk: Kit, a: Anch, tip: [number, number], k: number, secs = 0.32, dx = 0, dy = 0): Promise<void> => {
  const b = lay(fx, rk, "r-burst");
  return over(fx.layer, secs, (t) =>
    show(b, a, { a: Math.min(1, t * 10) * (1 - ramp(t, 0.3, 1)), k: k * (0.6 + 0.6 * ease.out(t)), pivot: KT, dx: (tip[0] - KT[0]) / S + dx, dy: (KT[1] - tip[1]) / S + dy }),
  ).then(() => kill(b));
};

// ---- skills ----

/** Mockup pose of the kunai: the tip points up-left (128 deg, y up) when the layer is not rotated. */
const Q_TIP = 2.24;
/** Same for the basic kunai: the tip points up-right (38 deg). */
const B_TIP = 0.67;
/** Tip of b-kunai in its mockup pose (board px) and its length tip -> ring; same for q-kunai (measured on the sheets). */
const B_TIP_PX: [number, number] = [650, 156];
const B_LEN = 101;
/** The basic kunai's aura is narrower (owner 2026-12-05: the point must stay sharp). */
const B_WIDE = 0.7;
const Q_TIP_PX: [number, number] = [609, 156];
/** The q-kunai is 198 px long; its aura is held a little shorter so the trail does not swallow the card. */
const Q_LEN = 170;

/**
 * Basic (melee, owner 2026-12-04 "cận chiến đừng vẽ vfx bắn"): nothing crosses the board. The b-kunai appears just below-left of the
 * target card and THRUSTS along its own axis (tip up-right) into the card centre, accelerating, with afterimages spaced wider near the
 * hit and b-glow (speed streak + tip glint) riding on it; at contact a 0.07 s hit-stop, a card jolt, the glint pops, then it all fades.
 */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("basic");
  const rk = await kitOf("r");
  const me = centreOf(ctx, ctx.from);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, hop.to);
    const A: Anch = { u: c, px: [612, 180] };
    const halo = auraOf(fx, rk);
    const body = lay(fx, kit, "b-kunai");
    const glow = lay(fx, kit, "b-glow");
    const glow2 = lay(fx, kit, "b-glow");
    const ghosts = [0, 1, 2].map(() => lay(fx, kit, "b-kunai"));
    if (!body) return;
    // the thrust runs along the blade (B_TIP, up-right) and ends in the mockup pose on the target
    const D = 70;
    const at = (u: number): { dx: number; dy: number } => ({ dx: -Math.cos(B_TIP) * D * (1 - u), dy: -Math.sin(B_TIP) * D * (1 - u) });
    await over(layer, 0.22, (t) => {
      const u = ease.in(t);
      const q = at(u);
      const a = Math.min(1, t * 6);
      show(body, A, { a, ...q });
      ghosts.forEach((g, k) => {
        const uu = Math.max(0, u - 0.16 * (k + 1));
        show(g, A, { a: a * 0.45 * 0.65 ** k * ramp(u, 0.2, 0.5), ...at(uu) });
      });
      show(glow, A, { a: a * 0.6 * u, ...q });
      showAura(halo, A, B_TIP_PX, B_TIP, B_LEN, a, q.dx, q.dy, B_WIDE);
    });
    kill(...ghosts);
    show(body, A, { a: 1 });
    showAura(halo, A, B_TIP_PX, B_TIP, B_LEN, 1, 0, 0, B_WIDE);
    await wait(layer, 0.07); // hit-stop
    ctx.onBeat?.(i);
    jolt(layer, hop.to, 7, angleOf(me, c));
    void pop(fx, glow2, A, 0.4, { k0: 0.7, k1: 1.35, hold: 0.25, pivot: [643, 162] });
    void burstAt(fx, rk, A, B_TIP_PX, 0.9);
    await over(layer, 0.4, (t) => {
      show(body, A, { a: 1 - ramp(t, 0.35, 1) });
      show(glow, A, { a: 0.6 * (1 - ramp(t, 0, 0.6)) });
      showAura(halo, A, B_TIP_PX, B_TIP, B_LEN, 1 - ramp(t, 0, 0.5), 0, 0, B_WIDE);
    });
    kill(body, glow);
    killAura(halo);
  }
  await wait(layer, 0.05);
};

/**
 * Q Chém Ngọc (melee stab, owner 2026-12-04: assassins never shoot; the Q icon is a hand GRIPPING the kunai). Everything plays at the
 * target card: the big q-kunai drives up-left along its own axis into the card centre, accelerating, with afterimages; the top of the
 * jade ribbon (q-ribbon bands near the target) unfurls behind it as its smear. At contact a 0.07 s hit-stop, a card jolt and q-flash
 * (burst, orbit ring, leaves) pop ON the card; the smear thins out and fades, the kunai fades last. At the right corner the whole
 * picture slides inward so the kunai ring stays on the board.
 */
const bladeToss = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("q");
  const rk = await kitOf("r");
  const me = centreOf(ctx, ctx.from);
  // only the bands of the ribbon that lie on the target card (the top three) are drawn: nothing crosses the board
  const names = family(kit, "q-ribbon").slice(-3);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    const c = centreOf(ctx, hop.to);
    const laneQ = nearest(ctx.rows.foe, hop.to);
    const A: Anch = { u: { x: c.x + slideIn(laneQ, 575, 751, false, 72, 1150), y: c.y }, px: [612, 180] };
    const AF: Anch = { u: { x: c.x + slideIn(laneQ, 495, 729), y: c.y }, px: [612, 180] };
    const bands = names.map((n) => lay(fx, kit, n));
    const bands2 = names.map((n) => lay(fx, kit, n));
    const ghosts = [0, 1, 2, 3].map(() => lay(fx, kit, "q-kunai"));
    const halo = auraOf(fx, rk);
    const body = lay(fx, kit, "q-kunai");
    const glint = lay(fx, kit, "q-kunai");
    const flash = lay(fx, kit, "q-flash");
    if (!body) return;
    // the thrust runs along the blade (Q_TIP, up-left): from below-right of the card into the mockup pose
    const D = 95;
    const at = (u: number): { dx: number; dy: number } => ({ dx: -Math.cos(Q_TIP) * D * (1 - u), dy: -Math.sin(Q_TIP) * D * (1 - u) });
    // band k (0 = lowest) shows once the kunai has passed it; the smear trails the blade
    const drawSmear = (u: number, a: number): void =>
      bands.forEach((l, k) => {
        const v = ramp(u, 0.25 + 0.22 * k, 0.5 + 0.22 * k) * a;
        show(l, A, { a: v, k: 0.9 + 0.1 * v });
        show(bands2[k], A, { a: v * 0.45, k: 0.9 + 0.1 * v });
      });
    // gather: the kunai fades in below the card, a short pull back before the drive
    await over(layer, 0.08, (t) => {
      const q = at(-0.12 * ease.out(t));
      show(body, A, { a: 0.8 * t, ...q });
      showAura(halo, A, Q_TIP_PX, Q_TIP, Q_LEN, 0.8 * t, q.dx, q.dy);
    });
    await over(layer, 0.22, (t) => {
      const u = ease.in(t);
      const q = at(u);
      show(body, A, { a: 0.8 + 0.2 * t, ...q });
      showAura(halo, A, Q_TIP_PX, Q_TIP, Q_LEN, 0.8 + 0.2 * t, q.dx, q.dy);
      show(glint, A, { a: 0.35 * u, ...q, k: 1.02 });
      ghosts.forEach((g, k) => {
        const uu = Math.max(0, u - 0.14 * (k + 1));
        show(g, A, { a: 0.42 * 0.7 ** k * ramp(u, 0.15, 0.45), ...at(uu), k: 1 - 0.03 * (k + 1) });
      });
      drawSmear(u, 1);
    });
    kill(...ghosts);
    show(body, A, { a: 1 });
    await wait(layer, 0.07); // hit-stop
    ctx.onBeat?.(i);
    jolt(layer, hop.to, 9, angleOf(me, c));
    void pop(fx, flash, AF, 0.55, { k0: 0.55, k1: 1.05, hold: 0.35, peak: 1 });
    void burstAt(fx, rk, A, Q_TIP_PX, 1.2, 0.4);
    await over(layer, 0.5, (t) => {
      drawSmear(1, 1 - ramp(t, 0.1, 0.9));
      show(body, A, { a: 1 - ramp(t, 0.5, 1) });
      showAura(halo, A, Q_TIP_PX, Q_TIP, Q_LEN, 1 - ramp(t, 0, 0.18)); // gone fast so the target's face is clear
      show(glint, A, { a: 0.35 * (1 - ramp(t, 0, 0.5)) });
    });
    kill(...bands, ...bands2, body, glint);
    killAura(halo);
  }
  await wait(layer, 0.05);
};

/** p-kunai pieces: tip (board px), heading (radians, y up) and length tip -> ring, measured on the p sheet (2026-12-05). */
const P_KUNAI: Record<string, [number, number, number, number]> = {
  "p-kunai-1": [480.1, 479.1, -2.11, 101.9],
  "p-kunai-2": [535.2, 610.9, -1.15, 96.3],
  "p-kunai-3": [561.3, 677.7, -0.71, 79.4],
  "p-kunai-4": [506.7, 498.8, -2.19, 26.6],
  "p-kunai-5": [564.1, 377.1, -2.39, 31.1],
  "p-kunai-6": [606.3, 395.2, -2.27, 58.9],
  "p-kunai-7": [646.9, 667.9, -2.22, 148.4],
  "p-kunai-8": [651.9, 449.9, -2.2, 125.4],
  "p-kunai-9": [753.2, 419.1, 0.94, 103.6],
  "p-kunai-10": [727.1, 521.1, -2.3, 40.4],
};

/**
 * P Lá Bài Rơi: p-ring (three additive copies, it is thin on its own) swirls in round her card while the p-kunai islands (each kunai whole)
 * spiral in from a wider radius to their mockup places (the whole picture turns rigidly about her card); a pulse, then it fades.
 */
const fallenBlades = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("p");
  const me = centreOf(ctx, ctx.from);
  const A: Anch = { u: me, px: [612, 540] };
  const pv: [number, number] = [612, 535];
  // centred on her card in every lane; at a corner lane the swirl narrows (kx) so the ring (half-width 198 px) stays on the board
  const cx = 612 + 224 * (nearest(ctx.rows.ally, ctx.from) - 2);
  const fit = clamp(Math.min(cx - 60, 1162 - cx) / 198, 0.55, 1);
  const rk = await kitOf("r");
  const rings = [lay(fx, kit, "p-ring"), lay(fx, kit, "p-ring"), lay(fx, kit, "p-ring")];
  // a subtle aura on every kunai (props are never bare), laid before the kunai; the swirl ring stays the read
  const names = family(kit, "p-kunai");
  const halos = names.map(() => auraOf(fx, rk));
  const knives = names.map((n) => lay(fx, kit, n));
  const pvU = unit(A, pv[0], pv[1]);
  const ktU = unit(A, KT[0], KT[1]);
  /** The aura of kunai `n` under the whole picture's turn `rot` and scale kx/ky about pv. */
  const haloAt = (w: Aura, n: string, alpha: number, rot: number, kx: number, ky: number): void => {
    const g = P_KUNAI[n];
    if (!g) return;
    const tp = unit(A, g[0], g[1]);
    const vx = (tp.x - pvU.x) * kx;
    const vy = (tp.y - pvU.y) * ky;
    const px = pvU.x + vx * Math.cos(rot) - vy * Math.sin(rot);
    const py = pvU.y + vx * Math.sin(rot) + vy * Math.cos(rot);
    const z: Pz = { a: alpha, pivot: KT, rot: g[2] - Math.PI / 2 + rot, kx: (g[3] / K_LEN) * kx, ky: (g[3] / K_LEN) * ky, dx: px - ktU.x, dy: py - ktU.y };
    drawAura(w, A, z, alpha * 0.56); // softer than on a thrown kunai so the swirl ring stays the read (thinned 25%, owner 2026-12-05)
  };
  const total = 1.1;
  let beat = false;
  await over(layer, total, (t) => {
    const e = ease.out(Math.min(1, t / 0.55));
    const spin = -1.7 * (1 - e) * fit ** 2; // a narrowed (corner) swirl turns less, so rotated kunai never swing off the board
    const env = Math.min(1, t * 7) * (1 - ramp(t, 0.72, 1));
    rings.forEach((r, i) => {
      const k = (0.8 + 0.2 * e) * (1 + 0.03 * i);
      show(r, A, { a: env * [0.75, 0.52, 0.34][i], rot: spin * 0.5 + i * 0.02 * t, kx: k * fit, ky: k, pivot: pv });
    });
    knives.forEach((kn, i) => {
      // the spiral-in starts wider; at a corner lane it starts only a little wider so no kunai flies off the board
      const k = 0.93 + 0.6 * (1 - e) * fit ** 3;
      const a = Math.min(1, t * 6 + i * 0.03) * (1 - ramp(t, 0.7, 1));
      show(kn, A, { a, rot: spin, kx: k * fit, ky: k, pivot: pv });
      haloAt(halos[i], names[i], a, spin, k * fit, k);
    });
    if (!beat && t > 0.5) {
      beat = true;
      ctx.onBeat?.(0);
    }
  });
  kill(...rings, ...knives);
  halos.forEach(killAura);
  if (!beat) ctx.onBeat?.(0);
};

/** A card with the pieces drawn around it (name, HP bar: every board child inside its slot), so they move together. */
interface Grab {
  parts: { n: Node; dx: number; dy: number; op: UIOpacity; own: boolean; was: number; index: number }[];
}

const grab = (layer: Node, at: Pt): Grab | null => {
  const card = boardCardAt(layer, at);
  if (!card?.parent) return null;
  const parts = card.parent.children
    .filter((n) => {
      const t = n.getComponent(UITransform);
      return (!t || (t.width < 2 * SLOT_HALF.w + 20 && t.height < 2 * SLOT_HALF.h + 20)) && Math.abs(n.position.x - at.x) < SLOT_HALF.w && Math.abs(n.position.y - at.y) < SLOT_HALF.h;
    })
    .map((n) => {
      const have = n.getComponent(UIOpacity);
      const op = have ?? n.addComponent(UIOpacity);
      return { n, dx: n.position.x - at.x, dy: n.position.y - at.y, op, own: !have, was: have ? have.opacity : 255, index: n.getSiblingIndex() };
    });
  return { parts };
};

const place = (g: Grab | null, at: Pt, alpha = 1, s = 1): void => {
  g?.parts.forEach((p) => {
    if (!p.n.isValid) return;
    p.n.setPosition(at.x + p.dx * s, at.y + p.dy * s);
    p.n.setScale(s, s, 1);
    p.op.opacity = Math.round(p.was * clamp(alpha, 0, 1));
  });
};

const raise = (g: Grab | null): void => {
  g?.parts.slice().sort((a, b) => a.index - b.index).forEach((p) => p.n.isValid && p.n.parent && p.n.setSiblingIndex(p.n.parent.children.length - 1));
};

const release = (g: Grab | null): void => {
  g?.parts.forEach((p) => {
    if (!p.n.isValid) return;
    p.op.opacity = p.was;
    p.n.setScale(1, 1, 1);
    if (p.n.parent) p.n.setSiblingIndex(Math.min(p.index, p.n.parent.children.length - 1));
    if (p.own) p.op.destroy();
  });
};

const nearest = (row: Pt[], p: Pt): number => row.reduce((best, q, i) => (dist(q, p) < dist(row[best], p) ? i : best), 0);

/**
 * E Bước Bóng (a half-figure stab; her card lifts and flies, the swapped card slides flat; SELF_MOVING). The e-wisp bands (jade shadow)
 * rise out of her card centre and run, up first and then bending, to the target; Ravessa (e-fig, hips up, the kunai blade-down in her
 * fist) fades in above the target card, drops in a true downward stab (afterimages above her) and the tip lands ON the card centre:
 * hit-stop, jolt, a big jade burst (e-burst2); then the figure and the wisps fade (one-shot). At the right edge the figure is mirrored,
 * at the left edge it slides inward; nothing leaves the board.
 */
/** Where Ravessa stood when her last Shadow Step began (the dodge afterimage is left there); cleared when the dodge plays. */
let stepFrom: Pt | null = null;

const shadowStep = async (ctx: VfxCtx): Promise<void> => {
  const { layer, from } = ctx;
  const fx: Fx = { layer };
  stepFrom = centreOf(ctx, from);
  const kit = await kitOf("e");
  const foe = ctx.to[0];
  const mine = nearest(ctx.rows.ally, from);
  const lane = foe ? nearest(ctx.rows.foe, foe) : mine;
  const there = ctx.rows.ally[lane];
  const swaps = !!foe && lane !== mine && dist(there, from) > 30;
  const me = grab(layer, from);
  const mate = swaps ? grab(layer, there) : null;
  const c0 = centreOf(ctx, from);
  const c = foe ? centreOf(ctx, foe) : shift(c0, 0, 360 / S);
  const mir = lane >= 4;
  const T: Anch = { u: c, px: [612, 180], mir };
  const KF = 0.78; // the figure is scaled about the kunai tip so her head and arms stay inside the frame
  const TIP: [number, number] = [600, 175]; // the kunai tip: where the figure scales and lands
  const dxFig = slideIn(lane, TIP[0] - (TIP[0] - 521) * KF, TIP[0] + (875 - TIP[0]) * KF, mir, 84, 1130);
  const dxHit = slideIn(lane, 467, 715, mir);
  const TF: Anch = { ...T, u: { x: c.x + dxFig, y: c.y } };
  const TH: Anch = { ...T, u: { x: c.x + dxHit, y: c.y } };
  // the jade wisp: a start cap on her card centre, a seamless tileable body repeated along the launch curve (never stretched beyond
  // +-10%), an end cap under the figure
  const GK = 0.75;
  const capS = lay(fx, kit, "w-start");
  const tiles = Array.from({ length: 8 }, () => lay(fx, kit, "w-body"));
  const capE = lay(fx, kit, "w-end");
  const burst = lay(fx, kit, "e-burst2"); // behind the figure so the blade and her hand read
  const burst2 = lay(fx, kit, "e-burst2");
  const burst3 = lay(fx, kit, "e-burst2");
  const ghosts = [0, 1, 2].map(() => lay(fx, kit, "e-fig"));
  const fig = lay(fx, kit, "e-fig");
  const AR: Anch = { u: c0, px: [612, 540] };
  const path = launch(c0, c);
  const pts = Array.from({ length: 49 }, (_, i) => path(i / 48));
  const cum = pts.reduce<number[]>((acc, q, i) => [...acc, i === 0 ? 0 : acc[i - 1] + dist(q.p, pts[i - 1].p)], []);
  const total = cum[48];
  const arc = (sLen: number): { p: Pt; h: number } => {
    const sc = clamp(sLen, 0, total);
    const k = cum.findIndex((v) => v >= sc);
    const i = Math.max(1, k < 0 ? 48 : k);
    const w = (sc - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    return { p: { x: pts[i - 1].p.x + (pts[i].p.x - pts[i - 1].p.x) * w, y: pts[i - 1].p.y + (pts[i].p.y - pts[i - 1].p.y) * w }, h: pts[i].h };
  };
  const sH = (capS?.h ?? 0) * GK / S;
  const eH = (capE?.h ?? 0) * GK / S;
  const tH = (tiles[0]?.h ?? 1) * GK / S;
  const startEnd = sH * 0.88;
  const fillLen = Math.max(0, total - startEnd - eH);
  const nTile = Math.min(tiles.length, Math.max(0, Math.round(fillLen / tH)));
  const tScale = nTile > 0 ? clamp(fillLen / (nTile * tH), 0.9, 1.1) : 1;
  // one wisp piece centred at arc length sMid (heading follows the curve), shown after the reveal has passed its start
  const put = (l: Lay | null, sMid: number, sFrom: number, p: number, a: number, k: number, ky = k): void => {
    if (!l) return;
    const q = arc(sMid);
    const home = homeOf(l, AR);
    const v = clamp((p * total - sFrom) / (0.14 * total + 1), 0, 1);
    show(l, AR, { a: a * v * 0.85, rot: q.h - Math.PI / 2, kx: k, ky, dx: q.p.x - home.x, dy: q.p.y - home.y });
  };
  const drawWisp = (p: number, a: number): void => {
    put(capS, sH * 0.38, 0, p, a, GK);
    for (let i = 0; i < tiles.length; i++) {
      if (i >= nTile) {
        show(tiles[i], AR, { a: 0 });
        continue;
      }
      const seg = fillLen / nTile;
      put(tiles[i], startEnd + seg * (i + 0.5), startEnd + seg * i, p, a, GK, GK * tScale);
    }
    put(capE, total - eH / 2, total - eH, p, a, GK);
  };
  // 1. gather: the wisps rise out of her card centre
  await over(layer, 0.32, (t) => drawWisp(ease.out(t) * 0.35, ease.out(t)));
  // 2. her card lifts and flies, the swapped card slides; the wisps reach the target and the figure fades in above it
  raise(me);
  await over(layer, 0.5, (t) => {
    const k = ease.inOut(t);
    const ground = mix(from, there, swaps ? k : 0);
    const lift = Math.sin(Math.PI * Math.min(1, t * 1.1));
    place(me, { x: ground.x, y: ground.y + lift * 90 }, 1, 1 + 0.14 * lift);
    if (mate) place(mate, mix(there, from, k));
    drawWisp(0.35 + 0.65 * ease.out(t), 1);
    if (foe) show(fig, TF, { a: 0.9 * ramp(t, 0.35, 0.9), dy: 10, k: KF * (0.94 + 0.06 * t), pivot: TIP });
  });
  place(me, there, 1);
  if (mate) place(mate, from, 1);
  release(me);
  release(mate);
  if (!foe) {
    ctx.onBeat?.(0);
    await over(layer, 0.4, (t) => drawWisp(1, 1 - ramp(t, 0, 1)));
    kill(capS, ...tiles, capE, fig, ...ghosts, burst, burst2, burst3);
    return;
  }
  // 3. the downward stab: she drops with afterimages above her, the tip lands on the card centre
  const drop = (u: number): number => 10 * (1 - u);
  await over(layer, 0.14, (t) => {
    const u = ease.in(t);
    show(fig, TF, { a: 1, dy: drop(u), pivot: TIP, k: KF });
    ghosts.forEach((g, i) => {
      const uu = Math.max(0, u - 0.18 * (i + 1));
      show(g, TF, { a: 0.4 * 0.6 ** i, dy: drop(uu), pivot: TIP, k: KF });
    });
    drawWisp(1, 1);
  });
  kill(...ghosts);
  show(fig, TF, { a: 1, pivot: TIP, k: KF });
  await wait(layer, 0.05); // hit-stop
  jolt(layer, foe, 9, angleOf(c0, c));
  ctx.onBeat?.(0);
  void pop(fx, burst, TH, 0.65, { k0: 0.55, k1: 1.15, hold: 0.35, peak: 1 });
  void pop(fx, burst2, TH, 0.45, { k0: 0.7, k1: 1.3, hold: 0.25, peak: 0.7 });
  void pop(fx, burst3, TH, 0.3, { k0: 0.35, k1: 0.6, hold: 0.4, peak: 1 }); // the bright core
  await wait(layer, 0.15);
  await over(layer, 0.5, (t) => {
    const f = 1 - ramp(t, 0, 1);
    show(fig, TF, { a: f, pivot: TIP, k: KF });
    drawWisp(1, f);
  });
  kill(capS, ...tiles, capE, fig);
};

/**
 * R Sen Ngọc: the lotus (solid) is born on her card centre and blooms in the river with its light rings (r-glow); r-streams grow out of
 * it toward the three cards (the opposite card and its two neighbours); then nine single kunai (r-kunai) fly one by one, 1-2-3 x3, each
 * striking its place of that card's r-darts fan with a small flash and jolt, then vanishing in 0.12 s (nothing stays stuck); the last one gets a hit-stop and the biggest flash;
 * then the lotus dissolves. A lane without a target gets no throws.
 */
const emeraldLotus = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("r");
  const me = centreOf(ctx, ctx.from);
  const A: Anch = { u: me, px: [612, 540] };
  const mineLane = nearest(ctx.rows.ally, ctx.from);
  const hops = hopsOf(ctx).map((h, i) => ({ h, i, c: centreOf(ctx, h.to), d: nearest(ctx.rows.foe, h.to) - mineLane })).filter((x) => x.h.kind === "damage" && Math.abs(x.d) <= 1);
  const lotus = lay(fx, kit, "r-lotus");
  const glow = lay(fx, kit, "r-glow");
  const glow2 = lay(fx, kit, "r-glow");
  const streamOf = (d: number): Lay | null => lay(fx, kit, d < 0 ? "r-streams-l" : d > 0 ? "r-streams-r" : "r-streams-c");
  const fans = [-1, 0, 1].map((d, k) => {
    const hit = hops.find((x) => x.d === d);
    if (!hit) return null;
    const beats = hops.filter((x) => x.d === d).map((x) => x.i);
    const T: Anch = { u: hit.c, px: [612 + 224 * d, 180] };
    const names = [`r-darts-${k + 1}`, `r-flash-${k + 1}`];
    const stream = streamOf(d);
    const flash = lay(fx, kit, names[1]);
    const flash2 = lay(fx, kit, names[1]);
    const darts = lay(fx, kit, names[0]); // drawn after the flashes: the kunai stay in front
    const ghosts = [lay(fx, kit, names[0]), lay(fx, kit, names[0])];
    return { hit, T, darts, ghosts, flash, flash2, stream, d, beats };
  });
  const kRow = hops[0] ? Math.abs(hops[0].c.y - me.y) / (360 / S) : 1; // real row distance vs the mockup's
  const dxLotus = slideIn(mineLane, 471, 760);
  // the glow rings stay centred on the lotus; at the corners they narrow (kx) so they never leave the board
  const lotusX = 612 + 224 * (mineLane - 2) + dxLotus * S;
  // at a corner the rings narrow only a little (never below 0.78) and slide inward of the lotus so they stay on the board
  const kGlow = clamp(Math.min(lotusX - 60, 1162 - lotusX) / 259, 0.78, 1);
  const glowX = clamp(lotusX, 60 + 259 * kGlow, 1162 - 259 * kGlow);
  const dxGlow = dxLotus + (glowX - lotusX) / S;
  // owner 2026-12-04: the lotus sits a little higher than the mockup so it does not cover Ravessa's name
  const LIFT = 26 / S;
  const from0 = { x: unit(A, 612, 340).x + dxLotus, y: unit(A, 612, 340).y + LIFT }; // the lotus heart: where the darts leave
  // 0. the lotus is born on her card CENTRE (a flare hides the root) and rises into the river while it blooms
  const rise = (u: number): number => ((540 - 390) / S) * -(1 - u); // lotus heart (612,390) starts on the card centre (612,540)
  const rootFlash = lay(fx, kit, "r-flash-2");
  void pop(fx, rootFlash, { u: me, px: [619, 189] }, 0.4, { k0: 0.4, k1: 0.8, hold: 0.25, peak: 0.7 });
  // 1. bloom
  await over(layer, 0.45, (t) => {
    const e = ease.out(t);
    show(lotus, A, { a: Math.min(1, t * 4), k: (0.45 + 0.55 * e) * 1.1, pivot: [612, 470], dx: dxLotus * e, dy: rise(e) + LIFT });
    show(glow, A, { a: e * 0.9, kx: (0.7 + 0.3 * e) * 1.08 * kGlow, ky: (0.7 + 0.3 * e) * 1.08, rot: -0.5 * (1 - e), pivot: [612, 400], dx: dxGlow * e, dy: rise(e) + LIFT });
    show(glow2, A, { a: e * 0.4, kx: (0.7 + 0.3 * e) * kGlow, ky: 0.7 + 0.3 * e, rot: -0.5 * (1 - e), pivot: [612, 400], dx: dxGlow * e, dy: rise(e) + LIFT });
  });
  // 2. the streams grow out of the lotus toward the three cards (they stay as the lanes the kunai fly along)
  await over(layer, 0.25, (t) => {
    show(lotus, A, { a: 1, k: 1.1 + 0.02 * Math.sin(t * 9), pivot: [612, 470], dx: dxLotus, dy: LIFT });
    show(glow, A, { a: 0.9, kx: 1.08 * kGlow, ky: 1.08, rot: 0.1 * t, pivot: [612, 400], dx: dxGlow, dy: LIFT });
    show(glow2, A, { a: 0.4, kx: kGlow, rot: 0.1 * t, pivot: [612, 400], dx: dxGlow, dy: LIFT });
    fans.forEach((f) => show(f?.stream ?? null, A, { a: Math.min(1, t * 5), kx: 0.3 + 0.7 * ease.out(t), ky: (0.3 + 0.7 * ease.out(t)) * kRow, pivot: [612, 380] }));
  });
  // 3. owner 2026-12-04: the kunai fly ONE BY ONE, 1-2-3, 1-2-3, 1-2-3 (left, opposite, right), nine short flights from the lotus heart,
  // a little quicker each round; each strikes its place of that card's fan with its own small flash and jolt and is gone 0.12 s later
  // (nothing lingers on the card); the very last one gets a 0.12 s hit-stop and the biggest flash. A target's damage events are
  // spread over its throws (one event = its round-3 throw; three events = one per throw).
  const live = fans.filter((f): f is NonNullable<typeof f> => !!f);
  const order = [0, 1, 2].flatMap((r) => live.map((f) => ({ r, f })));
  const FLY = [0.2, 0.16, 0.13];
  const GAP = [0.14, 0.11, 0.09];
  const LEAN = (d: number): number => (d < 0 ? 0.45 : d > 0 ? -0.45 : 0); // the side fans lean toward their card like the mockup
  const throwOne = async (r: number, f: (typeof live)[number], last: boolean): Promise<void> => {
    const k = f.d + 1;
    // owner 2026-12-05 "nhìn xẻng thô chán": the kunai never flies bare; her jade + shadow aura (r-aura, drawn first so the kunai stays
    // the readable core) rides it with the very same pose, and r-burst splashes from its tip on contact
    const halo = auraOf(fx, kit); // violet rim (normal + additive) under the additive jade, so the purple reads
    const piece = lay(fx, kit, "r-kunai");
    const ghosts = [lay(fx, kit, "r-kunai"), lay(fx, kit, "r-kunai")];
    if (!piece || !f.darts) return;
    const KC: [number, number] = [600 + 33 / 2, 171 + 92 / 2]; // r-kunai centre: the pivot its pose turns about
    // the aura turns with the kunai about KC; drawAura pulls it back along the blade from that pose
    const withAura = (z: Pz, a: number): void => drawAura(halo, f.T, { ...z, pivot: KC }, a);
    const spot = unit(f.T, f.darts.ox + f.darts.w * [0.2, 0.5, 0.8][r], f.darts.oy + f.darts.h * 0.5);
    const home = homeOf(piece, f.T);
    const size = (f.d === 0 ? 1 : 0.72) * 1.2; // owner 2026-12-05: the kunai read bigger at board scale
    const rest = LEAN(f.d) + [0.3, 0, -0.3][r] * size;
    const head = Math.atan2(spot.y - from0.y, spot.x - from0.x) - Math.PI / 2;
    const at = (u: number): Pz => ({
      a: Math.min(1, u * 8),
      dx: from0.x + (spot.x - from0.x) * u - home.x,
      dy: from0.y + (spot.y - from0.y) * u - home.y,
      rot: head + (rest - head) * ramp(u, 0.7, 1),
      k: size * (0.75 + 0.25 * u),
    });
    await over(layer, FLY[r], (t) => {
      const u = ease.in(t) * 0.5 + t * 0.5;
      show(piece, f.T, at(u));
      withAura(at(u), Math.min(1, u * 6));
      ghosts.forEach((g, gi) => {
        const uu = Math.max(0, u - 0.12 * (gi + 1));
        show(g, f.T, { ...at(uu), a: 0.35 * 0.65 ** gi * ramp(uu, 0.05, 0.2) });
      });
    });
    kill(...ghosts);
    show(piece, f.T, { ...at(1), a: 1 });
    withAura(at(1), 1);
    // owner 2026-12-04 "cái nào phóng r thì xóa đi": nothing stays stuck on the card; the kunai melts into its flash in 0.12 s
    const gone = async (): Promise<void> => {
      await over(layer, 0.12, (t) => {
        show(piece, f.T, { ...at(1), a: 1 - t, k: size * (1 + 0.15 * t) });
        withAura({ ...at(1), k: size * (1 + 0.15 * t) }, 1 - t);
      });
      kill(piece);
      killAura(halo);
    };
    // the burst sits on the landed tip: the tip point under the landed pose (turned about KC, scaled, shifted)
    const z1 = at(1);
    const pc = unit(f.T, KC[0], KC[1]);
    const tp = unit(f.T, KT[0], KT[1]);
    const rr = z1.rot ?? 0;
    const kk = z1.k ?? 1;
    const vx = (tp.x - pc.x) * kk;
    const vy = (tp.y - pc.y) * kk;
    const tipAt = { x: pc.x + vx * Math.cos(rr) - vy * Math.sin(rr) + (z1.dx ?? 0), y: pc.y + vx * Math.sin(rr) + vy * Math.cos(rr) + (z1.dy ?? 0) };
    const burst = lay(fx, kit, "r-burst");
    void over(layer, last ? 0.45 : 0.3, (t) => show(burst, f.T, { a: (last ? 1 : 0.85) * Math.min(1, t * 10) * (1 - ramp(t, 0.3, 1)), k: (last ? 1.3 : 0.8 + 0.1 * r) * (0.6 + 0.6 * ease.out(t)), pivot: KT, dx: tipAt.x - tp.x, dy: tipAt.y - tp.y })).then(() => kill(burst));
    if (last) await wait(layer, 0.12); // hit-stop on the final kunai
    const beats = f.beats;
    const n = beats.length;
    const j = r - (3 - n); // with n events, they fall on the last n throws of this lane
    if (j >= 0 && j < n) ctx.onBeat?.(beats[j]);
    jolt(layer, f.hit.h.to, last ? 11 : 3 + 2 * r, angleOf(me, f.hit.c), last ? 0.26 : 0.14);
    const fl = lay(fx, kit, `r-flash-${k + 1}`);
    void pop(fx, fl, f.T, last ? 0.6 : 0.3, last ? { k0: 0.5, k1: 1.15, hold: 0.35, peak: 1 } : { k0: 0.35, k1: 0.5 + 0.08 * r, hold: 0.2, peak: 0.55 + 0.1 * r });
    if (last) void pop(fx, lay(fx, kit, `r-flash-${k + 1}`), f.T, 0.4, { k0: 0.5, k1: 1.0, hold: 0.25, peak: 0.6 });
    await gone();
  };
  const flights: Promise<void>[] = [];
  let tSum = 0;
  for (const [i, o] of order.entries()) {
    const last = i === order.length - 1;
    if (i > 0) {
      await wait(layer, GAP[o.r]);
      tSum += GAP[o.r];
    }
    flights.push(throwOne(o.r, o.f, last));
    // the lotus and glow breathe while the kunai fly
    show(lotus, A, { a: 1, k: 1.1 + 0.02 * Math.sin(tSum * 9), pivot: [612, 470], dx: dxLotus, dy: LIFT });
  }
  await Promise.all(flights);
  if (!live.length) ctx.onBeat?.(0);
  // 4. the lotus and the streams fade (every kunai is already gone)
  await over(layer, 0.75, (t) => {
    const f = 1 - ramp(t, 0.25, 1);
    show(lotus, A, { a: f, k: 1.1 + 0.08 * t, pivot: [612, 470], dx: dxLotus, dy: LIFT });
    show(glow, A, { a: 0.9 * f, kx: 1.08 * kGlow, ky: 1.08, rot: 0.1 + 0.1 * t, pivot: [612, 400], dx: dxGlow, dy: LIFT });
    show(glow2, A, { a: 0.4 * f, kx: kGlow, rot: 0.1 + 0.1 * t, pivot: [612, 400], dx: dxGlow, dy: LIFT });
    fans.forEach((q) => show(q?.stream ?? null, A, { a: f, ky: kRow, pivot: [612, 380] }));
  });
  kill(lotus, glow, glow2);
  fans.forEach((f) => f && kill(f.darts, f.flash, f.flash2, f.stream, ...f.ghosts));
};

/**
 * Her dodge (OWN_DODGE; owner 2026-12-05): when Shadow Step makes a link aimed at her miss, a jade-and-violet shadow afterimage stands in
 * the lane she left (w-start over r-shade) and the incoming blow, a dark streak (r-aura) from the attacker, passes THROUGH it and on;
 * the afterimage tears and fades. Plays once, about 0.6 s.
 */
const shadowDodge = async (layer: Node, attacker: Pt, target: Pt): Promise<void> => {
  const fx: Fx = { layer };
  const ek = await kitOf("e");
  const rk = await kitOf("r");
  const old = stepFrom ?? centreOf({ layer }, target);
  stepFrom = null;
  const src = centreOf({ layer }, attacker);
  // the ghost stands a little above the card (toward the river) so it does not sit on the face of the ally who stepped into the lane
  const lift = { x: old.x, y: old.y + 70 / S };
  const AO: Anch = { u: lift, px: [612, 540] }; // w-start (107x266) is centred on the (612,540) card of its mockup
  const AS: Anch = { u: lift, px: [618, 172.5] };
  const shade = lay(fx, rk, "r-shade");
  const ghost = lay(fx, ek, "w-start");
  const ghost2 = lay(fx, ek, "w-start");
  const streakShade = lay(fx, rk, "r-shade");
  const streakV = lay(fx, rk, "r-violet");
  const streak = lay(fx, rk, "r-aura");
  const h = Math.atan2(lift.y - src.y, lift.x - src.x);
  const far = dist(src, lift);
  // the afterimage rises where she stood
  await over(layer, 0.12, (t) => {
    show(shade, AS, { a: 0.8 * t, k: 1.6, pivot: KT, dy: -40 / S });
    show(ghost, AO, { a: 0.9 * t, k: 0.75 });
  });
  // the blow passes through it (from the attacker to 40% beyond her old lane), the afterimage tears sideways and fades
  await over(layer, 0.45, (t) => {
    const u = ease.in(Math.min(1, t / 0.6)) * 1.4;
    const p = { x: src.x + Math.cos(h) * far * u, y: src.y + Math.sin(h) * far * u };
    const z: Pz = { a: Math.min(1, t * 8) * (1 - ramp(t, 0.6, 1)), pivot: KT, rot: h - Math.PI / 2, kx: 2.2, ky: 1.7, dx: p.x - AS.u.x, dy: p.y - AS.u.y }; // a thick blow
    show(streakShade, AS, { ...z, a: z.a * 0.85 });
    show(streakV, AS, { ...z, a: z.a * 0.8 });
    show(streak, AS, z);
    const tear = ramp(t, 0.35, 1);
    show(shade, AS, { a: 0.8 * (1 - tear), k: 1.6 + 0.4 * tear, pivot: KT, dy: -40 / S });
    show(ghost, AO, { a: 0.9 * (1 - tear), kx: 0.75 + 0.5 * tear, ky: 0.75, dx: -18 * tear / S });
    show(ghost2, AO, { a: 0.5 * tear * (1 - tear) * 4, kx: 0.75, ky: 0.75 + 0.2 * tear, dx: 18 * tear / S });
  });
  kill(shade, ghost, ghost2, streakShade, streakV, streak);
};

defineVariant("ravessa-vc", "ravessa", "Layer-separated from the board mockups: kunai, xoáy lá bài rơi, chém ngọc, bước bóng, sen ngọc", () => {
  ["basic", "p", "q", "e", "r"].forEach((s) => void kitOf(s));
  setDodgeHook("ravessa", shadowDodge);
  defineStackReactions({ "ravessa.jadeEdge": skillKey("ravessa", "p") });
  registerSkillVfx(basicKey("ravessa"), basic, "Đánh thường (kunai)");
  registerSkillVfx(skillKey("ravessa", "p"), fallenBlades, "Nội tại (Lá Bài Rơi)");
  registerSkillVfx(skillKey("ravessa", "q"), bladeToss, "Chém Ngọc (Q)");
  registerSkillVfx(skillKey("ravessa", "e"), shadowStep, "Bước Bóng (E)");
  registerSkillVfx(skillKey("ravessa", "r"), emeraldLotus, "Sen Ngọc (R)");
  SELF_MOVING.add(skillKey("ravessa", "e"));
});

// kept for the P / E / R builds below
void [TAU, UP, hash, lerp];
