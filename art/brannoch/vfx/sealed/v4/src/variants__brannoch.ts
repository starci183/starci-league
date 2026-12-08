// Variant "brannoch" (owner 2026-12-04): PAINTED ONLY. Every visual is a sprite cut from the approved board mockups
// art/brannoch/vfx/mockup/fx-<skill>.png (pages resources/vfx/brannoch/<skill>-<n>-spritesheet.png/.json, one item per painted piece,
// 1 sheet px = 1 board-image px of 1280x720); code only moves, scales, rotates, fades and repeats copies of the pieces.
// Light pieces ("add" in the json) are drawn additive, solids (the axe segment, chips, dust, chain) normal, on separate textures.
// The melee standard of brannoch-vc is kept: the weapon is the painted axe SEGMENT, every swing ACCELERATES (ease-in), afterimages
// spaced wider near the hit, a `streak` piece behind it growing with speed, glint sparks peeling off, then a bright hit + hit-stop,
// card jolt, chips bursting outward, a soft fade. Every skill starts at the CENTRE of Brannoch's card (a flare hides the root) and
// leaves it straight toward the enemy row. His own card never moves; E drags the hooked card (SELF_MOVING). Nothing stays on the board.
//   basic  flare + streak bridge, backhand chop down-left through the target centre, b-trail swoosh, b-flash, chips.
//   P      Momentum: p-slash gash on the prey, chips, p-axe wrenched out, an ember flies back to him, p-flare (Đà +1).
//   Q      Felling Arc: q-axe arcs from his card into the target, q-trail revealed behind it, q-flash, then leaves heal him.
//   E      Timber Hook v3: ONLY a chain (owner 2026-12-05): e-flare2 root cap, link-a / link-b sprites interlocked over an e-band
//          ember strip, a small leaf e-spear whose tip lands on the target centre (e-burst), drags the card opposite, the hit, the chain
//          retracts (pages e-2, e-3).
//   R      Last Fell v2: r-pillar, the r-smear arc onto the target, r-axe flashes ~0.1 s at contact, r-flash + r-crack + r-rocks, low
//          short r-dust (page r-2 adds r-smear, r-crack).
import { gfx, ImageAsset, JsonAsset, Node, Rect, resources, Size, Sprite, SpriteFrame, Texture2D, UIOpacity, UITransform } from "cc";
import { clamp, dist, ease, lerp, mix, over, polar, shift, UP, wait } from "../helpers";
import { angleOf } from "../particles";
import { defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, SELF_MOVING, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Pt, VfxCtx } from "../types";
import { hash, hopsOf } from "./malus-common";
import { defineVariant } from "./index";

const DIR = "vfx/brannoch";
/** Board-image px per game unit (lane spacing 224 px = 210 units; card centres x 165 390 612 835 1060, rows y 180 and 540). */
const S = 1.0655;
const SLOT_HALF = { w: 90, h: 150 };
/** Direction the painted cutting edge faces in the axe segments (radians, 0 = right): right and a little down. */
const EDGE = -0.55;

interface Fx {
  layer: Node;
}

// ---- kit pages: SpriteFrames cut from the rects of <skill>-<n>-spritesheet.json ----

interface Item {
  add: boolean;
  offset: [number, number];
  frames: SpriteFrame[];
}
type Kit = Record<string, Item>;

const KITS = new Map<string, Promise<Kit>>();

interface PageJson {
  items: Record<string, { blend?: string; offset?: [number, number]; frames: { x: number; y: number; w: number; h: number }[] }>;
}

const loadPage = (name: string): Promise<Kit | null> =>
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
    if (!Object.keys(out).length) console.warn(`brannoch: no kit page for ${skill}`);
    return out;
  })();
  KITS.set(skill, load);
  return load;
};

/** `prefix-1`, `prefix-2` ... items of a kit (islands split out of one layer). */
const family = (kit: Kit, prefix: string): string[] => Object.keys(kit).filter((k) => k.startsWith(`${prefix}-`) && /^\d+$/.test(k.slice(prefix.length + 1))).sort((a, b) => Number(a.slice(prefix.length + 1)) - Number(b.slice(prefix.length + 1)));

/** The biggest `n` items of a family by painted area. */
const biggest = (kit: Kit, prefix: string, n: number): string[] => {
  const area = (k: string): number => (kit[k]?.frames[0] ? kit[k].frames[0].rect.width * kit[k].frames[0].rect.height : 0);
  return family(kit, prefix).sort((a, b) => area(b) - area(a)).slice(0, n);
};

// ---- layers ----

interface Spr {
  node: Node;
  ut: UITransform;
  op: UIOpacity;
  sprite: Sprite;
}

const spr = (fx: Fx, add: boolean): Spr => {
  const node = new Node("br");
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

interface Lay {
  s: Spr;
  f: SpriteFrame;
  ox: number;
  oy: number;
  w: number;
  h: number;
  fillable: boolean;
}

const kill = (...ls: (Lay | null)[]): void => ls.forEach((l) => l?.s.node.isValid && l.s.node.destroy());

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);

/** A layer of `kit`; `fill` makes it revealable bottom to top. Null when the page lacks it. */
const lay = (fx: Fx, kit: Kit, name: string, fill = false): Lay | null => {
  const it = kit[name];
  const f = it?.frames[0];
  if (!it || !f) {
    console.warn(`brannoch: missing layer ${name}`);
    return null;
  }
  const s = spr(fx, it.add);
  return { s, f, ox: it.offset[0], oy: it.offset[1], w: f.rect.width, h: f.rect.height, fillable: fill };
};

/** Maps a board-image px to game units: the px `px` of the mockup lies on the game point `u`. */
interface Anch {
  u: Pt;
  px: [number, number];
  /** Mirror (flip X) the anchored picture about the anchor's vertical axis. */
  mir?: boolean;
  /** Flip Y (Brannoch in the top row: the picture is turned over so the enemy is below). */
  flip?: boolean;
  /** Impact size factor: the whole painted picture is scaled about the anchor point (look.md Impact framework). */
  g?: number;
}

const unit = (a: Anch, px: number, py: number): Pt => {
  const g = a.g ?? 1;
  return { x: a.u.x + (g * (px - a.px[0])) / S, y: a.u.y - (g * (a.flip ? -1 : 1) * (py - a.px[1])) / S };
};

interface Pz {
  a: number;
  k?: number;
  kx?: number;
  ky?: number;
  rot?: number;
  dx?: number;
  dy?: number;
  pivot?: [number, number];
  fill?: number;
  /** Fill start (0 = bottom, 1 = top); with it `fill` is a signed range (negative = toward the bottom). */
  fill0?: number;
}

const homeOf = (l: Lay, a: Anch): Pt => unit(a, l.ox + l.w / 2, l.oy + l.h / 2);

/** Board frame in mockup px (x): pictures slide inward until their box [x0,x1] (anchored at a card centre x=612) sits inside it. */
const slideIn = (lane: number, x0: number, x1: number, mir = false, m0 = 72, m1 = 1148): number => {
  const cx = 612 + 224 * (lane - 2);
  const l0 = cx + (mir ? 1224 - x1 : x0) - 612;
  const l1 = cx + (mir ? 1224 - x0 : x1) - 612;
  return (Math.max(0, m0 - l0) - Math.max(0, l1 - m1)) / S;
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
    s.sprite.fillStart = z.fill0 ?? 0;
    const fr = z.fill ?? 1;
    s.sprite.fillRange = z.fill0 === undefined ? clamp(fr, 0.001, 1) : Math.sign(fr || 1) * clamp(Math.abs(fr), 0.001, 1);
  }
  const c0 = homeOf(l, a);
  const pv = z.pivot ? unit(a, z.pivot[0], z.pivot[1]) : { x: c0.x, y: c0.y };
  const mx = a.mir ? -1 : 1;
  const my = a.flip ? -1 : 1;
  if (a.mir) {
    c0.x = 2 * a.u.x - c0.x;
    pv.x = 2 * a.u.x - pv.x;
  }
  const gk = a.g ?? 1;
  const kx = (z.kx ?? z.k ?? 1) * mx * gk;
  const ky = (z.ky ?? z.k ?? 1) * gk;
  const rot = (z.rot ?? 0) * mx * my;
  const vx = ((c0.x - pv.x) * kx * mx) / gk;
  const vy = ((c0.y - pv.y) * ky) / gk;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  s.node.setPosition(pv.x + vx * cr - vy * sr + (z.dx ?? 0), pv.y + vx * sr + vy * cr + (z.dy ?? 0));
  s.node.angle = (rot * 180) / Math.PI;
  s.node.setScale(kx, ky * my);
  s.op.opacity = Math.round(255 * clamp(z.a, 0, 1));
};

/** The free anchor: pieces that fly are placed by their CENTRE with `put`. */
const FREE: Anch = { u: { x: 0, y: 0 }, px: [612, 180] };

/** Puts the centre of layer `l` on the game point `p` (pose `z`: opacity, scale, rotation about its centre). */
const put = (l: Lay | null, p: Pt, z: Pz): void => {
  if (!l) return;
  const h = homeOf(l, FREE);
  show(l, FREE, { ...z, dx: p.x - h.x, dy: p.y - h.y });
};

/** Anchor for the pieces painted at the target card: slid inward at the board edge, mirrored / flipped on request. */
const hitAnchor = (c: Pt, lane: number, x0: number, x1: number, mir: boolean, flip: boolean, g = 1): Anch => ({
  u: { x: c.x + slideIn(lane, 612 + (x0 - 612) * g, 612 + (x1 - 612) * g, mir), y: c.y },
  px: [612, 180],
  mir,
  flip,
  g,
});

/** A launch curve: leaves `a` straight toward the enemy row and bends into `b`; point and heading (y up) at u in 0..1. */
const launch = (a: Pt, b: Pt, vs = 1): ((u: number) => { p: Pt; h: number }) => {
  const d = dist(a, b);
  const ux = d > 1 ? (b.x - a.x) / d : 0;
  const uy = d > 1 ? (b.y - a.y) / d : vs;
  const p1 = { x: a.x, y: a.y + vs * d * 0.4 };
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

const cubic = (a: Pt, b: Pt, c: Pt, d: Pt, u: number): Pt => {
  const m = 1 - u;
  return {
    x: m * m * m * a.x + 3 * m * m * u * b.x + 3 * m * u * u * c.x + u * u * u * d.x,
    y: m * m * m * a.y + 3 * m * m * u * b.y + 3 * m * u * u * c.y + u * u * u * d.y,
  };
};

const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => mix(mix(a, c, t), mix(c, b, t), t);

// ---- board helpers ----

/** Where the board's card standing on `at` really is (the node position is not its centre when the anchor is not 0.5). */
const centreOf = (ctx: VfxCtx, at: Pt): Pt => {
  const card = boardCardAt(ctx.layer, at);
  const ut = card?.getComponent(UITransform);
  if (!card || !ut) return at;
  return { x: card.position.x + (0.5 - ut.anchorX) * ut.width, y: card.position.y + (0.5 - ut.anchorY) * ut.height };
};

const nearest = (row: Pt[], p: Pt): number => row.reduce((best, q, i) => (dist(q, p) < dist(row[best], p) ? i : best), 0);

/** Left / right limit of the board, game units, kept 16 units inside the frame. */
const edgeX = (ctx: VfxCtx): { lo: number; hi: number } => {
  const m = ctx.rows.foe[2]?.x ?? 0;
  return { lo: m - 540 / S + 16, hi: m + 536 / S - 16 };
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

/** An anchored piece pops: scale about its pivot k0 -> k1 -> 1 with the opacity fading after `hold` (0..1 of the time). */
const pop = (fx: Fx, l: Lay | null, a: Anch, secs: number, o: { k0?: number; k1?: number; hold?: number; peak?: number } = {}): Promise<void> =>
  over(fx.layer, secs, (t) => {
    const g = ease.out(Math.min(1, t * 2.4));
    const k = lerp(o.k0 ?? 0.55, o.k1 ?? 1.12, g) + 0.04 * Math.sin(Math.PI * Math.min(1, t * 2));
    show(l, a, { a: Math.min(1, t * 14) * (o.peak ?? 1) * (1 - ramp(t, o.hold ?? 0.35, 1)), k });
  }).then(() => kill(l));

/** A flare popping with its centre on the game point `p`. */
const flareAt = (fx: Fx, l: Lay | null, p: Pt, secs: number, o: { k0?: number; k1?: number; hold?: number; peak?: number } = {}): Promise<void> =>
  over(fx.layer, secs, (t) => {
    const g = ease.out(Math.min(1, t * 2.4));
    const k = lerp(o.k0 ?? 0.3, o.k1 ?? 0.45, g);
    put(l, p, { a: Math.min(1, t * 14) * (o.peak ?? 0.9) * (1 - ramp(t, o.hold ?? 0.3, 1)), k });
  }).then(() => kill(l));

/** Painted chips (individual islands of the sheet, used only as images) bursting from `at` along `base` +- `spread`, then falling a little. */
const chips = (fx: Fx, kit: Kit, prefix: string, at: Pt, base: number, spread: number, n: number, reach: number, secs: number, lim: { lo: number; hi: number }, seed = 1): Promise<void> => {
  const names = biggest(kit, prefix, Math.max(n * 2, 8));
  const pieces = Array.from({ length: n }, (_, i) => {
    const name = names[Math.floor(hash(i, seed) * names.length) % Math.max(1, names.length)];
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * 2 * spread : 0) + (hash(i, seed + 3) - 0.5) * 0.35;
    return { l: name ? lay(fx, kit, name) : null, a, r: reach * (0.7 + 0.5 * hash(i, seed + 5)), spin: (hash(i, seed + 9) - 0.5) * 7 };
  });
  return over(fx.layer, secs, (t) => {
    pieces.forEach(({ l, a, r, spin }) => {
      const p = shift(polar(at, a, r * ease.out(t)), 0, -16 * t * t);
      put(l, { x: clamp(p.x, lim.lo, lim.hi), y: p.y }, { a: Math.min(1, t * 9) * (1 - ramp(t, 0.5, 1)), rot: spin * t, k: 0.85 + 0.25 * (1 - t) });
    });
  }).then(() => kill(...pieces.map((p) => p.l)));
};

// ---- the flying axe segment: streak, afterimages, axe, sparks ----

interface Fl {
  streak: Lay | null;
  ghosts: (Lay | null)[];
  axe: Lay | null;
  sparks: (Lay | null)[];
  /** His energy riding the prop: an additive ember glow on the axe head (painted flare, small). */
  aura: Lay | null;
}

/** Layers in depth order: streak (behind), afterimages, the axe, sparks (light on top). */
const mkFl = (fx: Fx, kit: Kit, axe: string, ghosts = 3, sparks = 5, streak = "streak", aura = ""): Fl => ({
  streak: lay(fx, kit, streak),
  ghosts: Array.from({ length: ghosts }, () => lay(fx, kit, axe)),
  axe: lay(fx, kit, axe),
  sparks: Array.from({ length: sparks }, () => lay(fx, kit, "glint")),
  aura: aura ? lay(fx, kit, aura) : null,
});

const killFl = (f: Fl): void => kill(f.streak, ...f.ghosts, f.axe, ...f.sparks, f.aura);

interface Drawing {
  /** Keep the painted cutting edge facing this angle whatever the path does (R: down). */
  fixed?: number;
  /** Angle the piece's own "forward" points at, relative to its motion (axe: EDGE; hook: PI/2 = blade up). */
  off?: number;
  /** Streak length factor at full speed. */
  sk?: number;
  /** Afterimage opacity factor (default 1). */
  ga?: number;
  /** Absolute rotation of the piece (radians), ignoring the motion; with `flipX` the sprite is mirrored first. */
  rotFixed?: number;
  flipX?: boolean;
  /** Size factor of the weapon piece and its afterimages (Impact framework). */
  g?: number;
}

/**
 * One frame of an axe flight at u along `path`: the afterimage gap grows with `speed`, the streak (painted pointing right, head on the
 * right) trails the axe along its motion and grows longer and brighter with speed, sparks peel off the edge in the fast part.
 */
const drawFl = (f: Fl, path: (u: number) => Pt, u: number, a: number, speed: number, clock: number, o: Drawing = {}): void => {
  const dir = angleOf(path(Math.max(0, u - 0.02)), path(Math.min(1, u + 0.02)));
  const rot = o.rotFixed ?? (o.fixed ?? dir) - (o.off ?? EDGE);
  const fx = o.flipX ? -1 : 1;
  const at = path(u);
  const gz = o.g ?? 1;
  const gap = 0.012 + 0.11 * speed;
  // the painted head sits up-right of the sprite centre (0.18 x, 0.12 y of the piece): the HEAD rides the path point
  const headOff = (k: number): Pt => {
    const hx = f.axe && o.off === undefined ? 0.18 * (f.axe.w / S) * k * gz * fx : 0;
    const hy = f.axe && o.off === undefined ? 0.12 * (f.axe.h / S) * k * gz : 0;
    return { x: hx * Math.cos(rot) - hy * Math.sin(rot), y: hx * Math.sin(rot) + hy * Math.cos(rot) };
  };
  const at0 = (p: Pt, k: number): Pt => {
    const d = headOff(k);
    return { x: p.x - d.x, y: p.y - d.y };
  };
  f.ghosts.forEach((g, i) => put(g, at0(path(Math.max(0, u - gap * (i + 1))), 1 - 0.04 * (i + 1)), { a: a * (0.1 + 0.3 * speed) * (o.ga ?? 1) * (1 - i * 0.28), rot, kx: fx * gz * (1 - 0.04 * (i + 1)), ky: gz * (1 - 0.04 * (i + 1)) }));
  put(f.axe, at0(at, 1), { a, rot, kx: fx * gz, ky: gz });
  if (f.streak) {
    const k = (0.25 + 0.95 * speed) * (o.sk ?? 1);
    const len = (f.streak.w / S) * k;
    const lead = f.axe ? (f.axe.w / S) * 0.25 : 18;
    put(f.streak, polar(at, dir + Math.PI, len / 2 - lead), { a: a * speed * 0.95, rot: dir, kx: k, ky: 0.55 + 0.45 * speed });
  }
  // the aura rides the head: it swells and brightens with the speed, so the axe is never shown bare
  put(f.aura, at, { a: a * (0.4 + 0.4 * speed), k: 0.34 + 0.14 * speed + 0.03 * Math.sin(clock * 30) });
  const edge = polar(at, dir, f.axe ? (f.axe.w / S) * 0.3 : 20);
  f.sparks.forEach((sp, i) => {
    const age = (clock * 2.2 + i / f.sparks.length) % 1;
    const side = i % 2 ? 0.7 : -0.7;
    const on = ramp(speed, 0.4, 0.7);
    put(sp, polar(polar(edge, dir + UP * (i % 2 ? 1 : -1), 8 + 6 * age), dir + Math.PI + side, 8 + 40 * age * (0.5 + speed)), { a: a * on * (1 - age) ** 1.2, rot: dir, k: 0.4 + 0.4 * (1 - age) });
  });
};

const hold = (f: Fl, path: (u: number) => Pt, u: number, a: number, o: Drawing = {}): void => drawFl(f, path, u, a, 0, 1, o);

/** The axe shakes with the card at the hit: offset at time `t` (secs) of a blow along `dir` (the same curve as `jolt`). */
const shake = (amp: number, dir: number, t: number, secs = 0.2): Pt => {
  const u = clamp(t / secs, 0, 1);
  const k = amp * (1 - u) * (1 - u);
  const shove = amp * 1.2 * Math.sin(Math.min(1, u * 4) * Math.PI) * (1 - u);
  return { x: Math.sin(u * 70) * k + Math.cos(dir) * shove, y: Math.cos(u * 53) * k * 0.6 + Math.sin(dir) * shove };
};

// ---- heal ----

/** Q's heal on Brannoch: four painted leaves rise softly on his card. */
const heal = async (ctx: VfxCtx, at: Pt, beat: number): Promise<void> => {
  const fx: Fx = { layer: ctx.layer };
  const kit = await kitOf("q");
  const leaves = [-24, -8, 8, 24].map((x) => ({ l: lay(fx, kit, "leaf"), x }));
  ctx.onBeat?.(beat);
  await over(ctx.layer, 0.55, (t) => {
    leaves.forEach(({ l, x }, i) => {
      const u = clamp(t * 1.25 - i * 0.07, 0, 1);
      put(l, { x: at.x + x + Math.sin(u * 6 + i) * 7, y: at.y - 26 + 64 * ease.out(u) }, { a: Math.sin(Math.PI * u) ** 0.8, rot: Math.sin(u * 5 + i) * 0.5, k: 0.7 + 0.3 * Math.sin(Math.PI * u) });
    });
  });
  kill(...leaves.map((x) => x.l));
};

// ---- basic ----

/**
 * Basic: a flare pops on his card centre and a streak shoots from it straight to the target (the bridge); then the axe chops on a
 * short backhand curve down-left through the target centre (ease-in, afterimages, streak, sparks) with the b-trail swoosh fading in
 * behind it; 0.07 s hit-stop, b-flash pops, chips fly, jolt, soft fade.
 */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("basic");
  const me = centreOf(ctx, ctx.from);
  const lim = edgeX(ctx);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    if (hop.kind === "heal") {
      await heal(ctx, centreOf(ctx, hop.to), i);
      continue;
    }
    if (hop.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const c = centreOf(ctx, hop.to);
    const lane = nearest(ctx.rows.foe, hop.to);
    const vs = c.y >= me.y ? 1 : -1;
    const sx = lane >= 4 ? -1 : 1;
    // Impact kind SLASH (look.md): smear 0.9 W, 3 f hit-stop, 0.35 s hit life, the weapon shows its tip only
    const H = hitAnchor(c, lane, 495, 725, sx < 0, vs < 0, 0.66);
    const trail = lay(fx, kit, "b-trail");
    const flash = lay(fx, kit, "b-flash"); // behind the axe: it stays visible, embedded in the card
    const fl = mkFl(fx, kit, "b-tip", 3, 0, "streak", "");
    const tipPose: Drawing = { g: 0.8 };
    // the chop happens AT the target (melee: nothing crosses the board): up-right of the target, a short backhand curve down-left through its centre
    const from = shift(c, 63 * sx, 50 * vs);
    const ctrl = shift(c, 46 * sx, 66 * vs);
    const path = (u: number): Pt => quad(from, ctrl, c, u);
    await over(layer, 0.17, (t) => {
      drawFl(fl, path, t ** 2.4, Math.min(1, 0.4 + t * 4), clamp(t, 0, 1) ** 1.6, t, tipPose);
      show(trail, H, { a: 0.95 * ramp(t, 0.4, 1), k: 0.92 + 0.08 * t });
    });
    kill(...fl.ghosts);
    hold(fl, path, 1, 1, tipPose);
    await wait(layer, 0.05); // hit-stop: 3 f
    ctx.onBeat?.(i);
    const blow = angleOf(ctrl, c);
    jolt(layer, hop.to, 6, blow);
    void pop(fx, flash, H, 0.33, { k0: 0.6, k1: 0.85, hold: 0.25, peak: 0.85 });
    void chips(fx, kit, "chip", c, blow, 1.2, 4, 46, 0.3, lim, 3 + i);
    // the tip holds through the jolt (shaking with the card), then fades: hit life 0.35 s
    await over(layer, 0.35, (t) => {
      const o = shake(6, blow, t * 0.35);
      drawFl(fl, (u) => shift(path(u), o.x, o.y), 1, 1 - ramp(t, 0.25, 0.8), 0, 1 + t, tipPose);
      show(trail, H, { a: 0.95 * (1 - ramp(t, 0.15, 0.9)) });
    });
    killFl(fl);
    kill(trail);
  }
  await wait(layer, 0.05);
};

// ---- Q ----

/**
 * Q Felling Arc: the axe launches from his card centre straight up and arcs along a curve bulging right (left at lane 5) into the
 * target, accelerating, with afterimages and streak; the q-trail crescent is revealed bottom to top behind it; 0.1 s hit-stop,
 * q-flash, chips, jolt; the axe slides a little past and fades, the trail fades; then leaves heal Brannoch.
 */
const fellingArc = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("q");
  const me = centreOf(ctx, ctx.from);
  const lim = edgeX(ctx);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    if (hop.kind === "heal") {
      await heal(ctx, me, i);
      continue;
    }
    if (hop.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const c = centreOf(ctx, hop.to);
    const lane = nearest(ctx.rows.foe, hop.to);
    const vs = c.y >= me.y ? 1 : -1;
    const sx = lane >= 4 ? -1 : 1;
    // Impact kind HEAVY (look.md): core 1.2 W, debris to 1.8 W, 6 f hit-stop, 0.6 s hit life; the axe head flashes only at contact
    const H = hitAnchor(c, lane, 495, 729, sx < 0, vs < 0, 0.8);
    const TA = hitAnchor(c, lane, 580, 745, sx < 0, vs < 0, 0.53);
    const trail = lay(fx, kit, "q-trail", true);
    const flash = lay(fx, kit, "q-flash");
    const fl = mkFl(fx, kit, "q-tip", 0, 0, "streak", "");
    // melee: the axe appears just below-right of the target (bottom edge of the card) and sweeps up and left through its centre
    const from = shift(c, 37 * sx, -69 * vs);
    const ctrl = shift(c, 37 * sx, -29 * vs);
    const path = (u: number): Pt => quad(from, ctrl, c, u);
    // pose as fx-q.png: haft up-right (up-left at the mirrored lane), edge down; the head only flashes in at the end of the sweep
    const pose: Drawing = { rotFixed: 1.66 * sx, flipX: sx > 0, g: 0.75 };
    await over(layer, 0.2, (t) => {
      const u = t ** 1.8;
      drawFl(fl, path, u, ramp(t, 0.6, 0.95), clamp(t, 0, 1) ** 1.3, t, pose);
      show(trail, TA, { a: 0.95 * ramp(t, 0, 0.15), fill0: 0.35, fill: 0.65 * ramp(u, 0.04, 1) });
    });
    kill(...fl.ghosts);
    hold(fl, path, 1, 1, pose);
    show(trail, TA, { a: 0.95, fill0: 0.35, fill: 0.65 });
    await wait(layer, 0.1); // hit-stop: 6 f
    ctx.onBeat?.(i);
    const end = angleOf(path(0.97), c);
    jolt(layer, hop.to, 10, end);
    void pop(fx, flash, H, 0.6, { k0: 0.7, k1: 1.0, hold: 0.25, peak: 0.85 });
    void chips(fx, kit, "chip", c, end, 1.6, 6, 80, 0.5, lim, 11 + i);
    // the head flashes at contact and is gone by 0.15 s (no slide past); the trail fades: hit life 0.6 s
    await over(layer, 0.6, (t) => {
      const o = shake(10, end, t * 0.6);
      drawFl(fl, (u) => shift(path(u), o.x, o.y), 1, 1 - ramp(t, 0.08, 0.25), 0, 1 + t, pose);
      show(trail, TA, { a: 0.95 * (1 - ramp(t, 0.1, 0.7)), fill0: 0.35, fill: 0.65 });
    });
    killFl(fl);
    kill(trail);
  }
  await wait(layer, 0.05);
};

// ---- P ----

/**
 * P Momentum (a stack reaction after a hit on the prey): p-slash glows across the prey card, the p-chips pop out along their mockup
 * directions and p-axe is wrenched out of the gash up-right to its mockup place, then fades; a gold ember (glint + small streak) flies
 * back to Brannoch's card centre and a p-flare pops there (Đà +1). `loss`: no slash, a dim p-flare and four embers drifting down.
 */
/** When the last Momentum gain effect started (ms). */
let lastGain = 0;

const momentum = async (ctx: VfxCtx, loss = false): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("p");
  const me = centreOf(ctx, ctx.from);
  const mine = nearest(ctx.rows.ally, ctx.from);
  // the prey is the unit the effect was given (read when it plays), the opposite slot only when ctx names none
  // (a stack reaction is played on Brannoch's own slot: targets and hops on his row are skipped, the prey is then the opposite foe)
  const foeSide = (t: Pt): boolean => ctx.rows.ally.every((a) => dist(a, t) > 20);
  const dmg = hopsOf(ctx).filter((h) => h.kind === "damage" && foeSide(h.to));
  const named = ctx.to.find(foeSide);
  const preySlot: Pt | undefined = dmg.length ? dmg[dmg.length - 1].to : (named ?? ctx.rows.foe[mine]);
  // several gains in one action play ONCE as one clean beat: a gain started less than 1.5 s ago only reports its hops
  if (!loss) {
    const now = Date.now();
    const recent = now - lastGain < 1500;
    if (!recent) lastGain = now;
    if (recent) {
      hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
      return;
    }
  }
  const flare = lay(fx, kit, "p-flare");
  const tail = async (): Promise<void> => {
    const hops = hopsOf(ctx);
    for (const [i, h] of hops.entries()) {
      if (h.kind === "heal") await heal(ctx, me, i);
      else ctx.onBeat?.(i);
    }
  };
  if (loss || !preySlot) {
    const embers = [-26, -9, 9, 26].map((x) => ({ l: lay(fx, kit, "glint"), x }));
    const vs = preySlot && preySlot.y < me.y ? -1 : 1;
    void flareAt(fx, flare, me, 0.45, { k0: 0.5, k1: 0.8, hold: 0.25, peak: 0.45 });
    await over(layer, 0.6, (t) => {
      embers.forEach(({ l, x }, i) => {
        const u = clamp(t * 1.2 - i * 0.08, 0, 1);
        put(l, { x: me.x + x + Math.sin(u * 5 + i) * 6, y: me.y - vs * (6 + 56 * ease.out(u)) }, { a: Math.sin(Math.PI * u) ** 0.9 * 0.85, rot: 0, k: 0.7 * (1 - 0.3 * u) });
      });
    });
    kill(...embers.map((e) => e.l));
    await tail();
    return;
  }
  const c = centreOf(ctx, preySlot);
  const vs = c.y >= me.y ? 1 : -1;
  const preyLane = nearest(ctx.rows.foe, preySlot);
  const sx = preyLane >= 4 ? -1 : 1;
  // Impact kind SLASH on the prey (gash 0.9 W, 0.35 s) + ON SELF on Brannoch (flare 1.1 W, 0.5 s); the axe shows its tip only
  const HP = hitAnchor(c, preyLane, 448, 752, sx < 0, vs < 0, 0.4);
  const slash = lay(fx, kit, "p-slash");
  const chipL = family(kit, "p-chips").map((n) => lay(fx, kit, n));
  const axe = lay(fx, kit, "p-tip");
  const gash = slash ? homeOf(slash, HP) : c;
  const axeHome = axe ? homeOf(axe, HP) : c;
  const chipHome = chipL.map((l) => (l ? homeOf(l, HP) : c));
  // the gash, chips and axe tip (hit life 0.35 s, peak in the first 0.08 s)
  const act = over(layer, 0.35, (t) => {
    show(slash, HP, { a: ramp(t, 0, 0.12) * (1 - ramp(t, 0.25, 1)), k: 0.92 + 0.08 * ease.out(Math.min(1, t * 4)) });
    const e = ease.out(Math.min(1, t / 0.36));
    chipL.forEach((l, i) => {
      const pos = mix(gash, chipHome[i], e);
      put(l, { x: pos.x, y: pos.y - 10 * Math.max(0, t - 0.36) }, { a: ramp(t, 0, 0.05) * (1 - ramp(t, 0.45, 1)), rot: (hash(i, 2) - 0.5) * 3 * t, k: 0.6 });
    });
    const w = ease.out(Math.min(1, t / 0.36));
    const start = shift(axeHome, -14 * sx, -10 * vs);
    put(axe, mix(start, axeHome, w), { a: ramp(t, 0, 0.1) * (1 - ramp(t, 0.4, 1)), rot: 0.6 * sx * (1 - w), k: 0.55 });
  });
  // at the same moment, no travel: a p-flare pops on Brannoch's own card centre (Đà +1), on-self 1.1 W, 0.5 s
  void flareAt(fx, flare, me, 0.5, { k0: 0.45, k1: 0.68, hold: 0.3, peak: 1 });
  await Promise.all([act, tail()]);
  kill(slash, ...chipL, axe);
};

// ---- E ----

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

const place = (g: Grab | null, at: Pt, s = 1): void => {
  g?.parts.forEach((p) => {
    if (!p.n.isValid) return;
    p.n.setPosition(at.x + p.dx * s, at.y + p.dy * s);
    p.n.setScale(s, s, 1);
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

/** Arc-length table of `curve(0..1)` (root at 0, head at 1); `at(s)` reads point and heading at distance s from the root
 * (s < 0 continues straight back from the root, so a tile half inside the root keeps its place). */
const arcOf = (curve: (u: number) => { p: Pt; h: number }): { total: number; at: (s: number) => { p: Pt; h: number } } => {
  const pts = Array.from({ length: 49 }, (_, i) => curve(i / 48));
  const cum: number[] = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i].p, pts[i - 1].p));
  const total = cum[cum.length - 1];
  const at = (s: number): { p: Pt; h: number } => {
    if (s <= 0) return { p: polar(pts[0].p, pts[0].h, s), h: pts[0].h };
    const sc = Math.min(s, total);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < sc) i++;
    const w = (sc - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    return { p: mix(pts[i - 1].p, pts[i].p, w), h: Math.atan2(pts[i].p.y - pts[i - 1].p.y, pts[i].p.x - pts[i - 1].p.x) };
  };
  return { total, at };
};

/** E chain path: leaves `a` straight toward the enemy row (unrotated first segment) and enters `b` from below, an S between. */
const chainPath = (a: Pt, b: Pt, vs: number): ((u: number) => { p: Pt; h: number }) => {
  const dy = Math.max(60, Math.abs(b.y - a.y));
  const p1 = { x: a.x, y: a.y + vs * dy * 0.8 };
  const p2 = { x: b.x, y: b.y - vs * dy * 0.6 };
  return (u) => {
    const m = 1 - u;
    const p = cubic(a, p1, p2, b, u);
    const dx = 3 * m * m * (p1.x - a.x) + 6 * m * u * (p2.x - p1.x) + 3 * u * u * (b.x - p2.x);
    const dyy = 3 * m * m * (p1.y - a.y) + 6 * m * u * (p2.y - p1.y) + 3 * u * u * (b.y - p2.y);
    return { p, h: Math.atan2(dyy, dx) };
  };
};

/**
 * Cap + seamless tiled body (look.md "How a path covers any distance"): the chain tiles (one painted period, two links, seamless by
 * construction) are laid end to end along `curve` from the HEAD back to the root, never stretched; the links stay fixed to the head,
 * so when the head comes back (pull, retract) they slide into the root, where the tile that crosses it is cut by a fill and the flare
 * covers the cut. `band` (the ember aura, same period) rides the same places, additive, on top.
 */
const layLinks = (tiles: (Lay | null)[], band: (Lay | null)[], curve: (u: number) => { p: Pt; h: number }, a: number, glow: number): void => {
  const { total, at } = arcOf(curve);
  const per = Math.max(8, (tiles.find((t) => t)?.h ?? 77) / S);
  tiles.forEach((t, k) => {
    const top = total - k * per;
    const b = band[k] ?? null;
    if (top <= 0 || a <= 0.004) {
      show(t, FREE, { a: 0 });
      show(b, FREE, { a: 0 });
      return;
    }
    const frac = clamp(top / per, 0, 1);
    const q = at(top - per / 2);
    const z: Pz = frac < 1 ? { a, rot: q.h - Math.PI / 2, fill0: 1 - frac, fill: frac } : { a, rot: q.h - Math.PI / 2, fill0: 0, fill: 1 };
    put(t, q.p, z);
    put(b, q.p, { ...z, a: a * glow });
  });
};

interface ChainLinks {
  /** The ember-glow strip under the links (additive, seamless tiles, cut by a fill at the root). */
  band: (Lay | null)[];
  /** Face-on links (odd places from the head) and edge-on links (even places, drawn on top: they pass through the rings). */
  a: (Lay | null)[];
  b: (Lay | null)[];
}

/**
 * E v3 chain from LINK SPRITES (owner 2026-12-05: "nhìn sợi xích hơi đứt"): link B (edge-on) at the head, then A, B, A ... back to the
 * root at a fixed pitch of 0.56 of the link length, so each link sits inside the previous one's hole like a real chain. Links are never
 * scaled; distance only changes how many show. They stay fixed to the head, so they spawn out of the root as the head travels and slide
 * back into it on retract; the root flare (drawn on top) covers the last one. A continuous ember strip under them hides any background.
 */
const layChain = (cl: ChainLinks, curve: (u: number) => { p: Pt; h: number }, a: number, glow: number): void => {
  layLinks(cl.band.map(() => null), cl.band, curve, a, glow);
  const { total, at } = arcOf(curve);
  const len = (cl.a.find((l) => l)?.h ?? 70) / S;
  const pitch = len * 0.56;
  const n = Math.max(cl.a.length, cl.b.length) * 2;
  for (let k = 0; k < n; k++) {
    const l = k % 2 ? cl.a[(k - 1) / 2] : cl.b[k / 2];
    if (!l) continue;
    const s = total - k * pitch;
    if (s < -pitch * 0.25 || a <= 0.004) {
      show(l, FREE, { a: 0 });
      continue;
    }
    const q = at(s);
    put(l, q.p, { a: a * ramp(s, -pitch * 0.25, pitch * 0.3), rot: q.h - Math.PI / 2 });
  }
};

/**
 * E Timber Hook v3 (owner 2026-12-05: "E của Brannoch là thanh sợi xích kéo tới nhé, không cần rìu nữa"): ONLY a chain. The e-flare2
 * start cap pops on the CENTRE of Brannoch's card and stays as the root; a thick chain of interlocked link sprites over an e-band ember
 * strip (layChain) shoots out of it, straight toward the enemy row first, then entering the target from below, with a small leaf e-spear
 * on the chain axis at its head ("móc phải lưỡi giáo ở center và nhỏ lại"). The spear's TIP lands on the target card centre (read where
 * that unit stands NOW): hit-stop, e-burst at the centre, the card jolts. Not opposite: the card lifts and is dragged along the chain's
 * pull to the opposite slot (the card there slides flat to the old slot, SELF_MOVING). Then the hit (onBeat, a smaller burst) and the
 * chain retracts link by link into the root, which fades.
 */
const timberHook = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("e");
  const me = centreOf(ctx, ctx.from);
  const mine = nearest(ctx.rows.ally, ctx.from);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    if (hop.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const tSlot = hop.to; // the target unit's slot when this plays (targets follow the unit)
    const oSlot = ctx.rows.foe[mine] ?? tSlot;
    const pulled = dist(tSlot, oSlot) > 30;
    const tc = centreOf(ctx, tSlot);
    const oc = pulled ? centreOf(ctx, oSlot) : tc;
    const vs = tc.y >= me.y ? 1 : -1;
    // draw order: ember strip, face-on links, edge-on links, spearhead, embers, bursts, then the root flare over the last link
    const cl: ChainLinks = {
      band: Array.from({ length: 22 }, () => lay(fx, kit, "e-band", true)),
      a: Array.from({ length: 16 }, () => lay(fx, kit, "link-a")),
      b: Array.from({ length: 16 }, () => lay(fx, kit, "link-b")),
    };
    // the spear's ember rim: a soft flare drawn additive just under the spearhead, along its length (main 2026-12-05: it must read
    // through the latch burst); a white-hot glint on its tip is drawn over the bursts
    const rim = lay(fx, kit, "e-flare2");
    const spear = lay(fx, kit, "e-spear");
    const embers = Array.from({ length: 7 }, () => lay(fx, kit, "glint"));
    const latch = lay(fx, kit, "e-burst");
    const hitB = lay(fx, kit, "e-burst");
    const tipG = lay(fx, kit, "glint");
    const root = lay(fx, kit, "e-flare2");
    const spearLen = (spear?.h ?? 76) / S;
    // the spearhead on the chain axis: its TIP lands on the card centre (painted tip at 0.987 h, ring eye at 0.105 h from the bottom)
    const eyeOf = (card: Pt, h: number): Pt => polar(card, h + Math.PI, spearLen * (0.987 - 0.105));
    const glowAt = (clock: number): number => 0.5 + 0.12 * Math.sin(clock * 17);
    const emberAlong = (curve: (u: number) => { p: Pt; h: number }, a: number, clock: number): void => {
      embers.forEach((l, k) => {
        const u = (k + 0.5) / embers.length;
        const age = (clock * 1.6 + k * 0.37) % 1;
        const q = curve(u);
        put(l, polar(q.p, q.h + (k % 2 ? 1 : -1) * UP, 10 + 22 * age), { a: a * 0.8 * Math.sin(Math.PI * age), k: 0.45 * (1 - 0.4 * age) });
      });
    };
    const drawHook = (eye: Pt, h: number, a: number, k = 1): void => {
      const c = polar(eye, h, spearLen * (0.5 - 0.105) * k);
      put(rim, polar(c, h, spearLen * 0.1 * k), { a: a * (0.75 + 0.15 * Math.sin(clock * 21)), rot: h - Math.PI / 2, kx: 0.42 * k, ky: 0.85 * k });
      put(spear, c, { a, rot: h - Math.PI / 2, k });
      put(tipG, polar(eye, h, spearLen * (0.987 - 0.105) * k), { a: a * (0.85 + 0.15 * Math.sin(clock * 37)), rot: h, k: 0.75 * k + 0.08 * Math.sin(clock * 29) });
    };
    let clock = 0;
    const rootPose = (a: number, k = 0.55): void => put(root, me, { a, k: k + 0.04 * Math.sin(clock * 23) });
    // 1. gather: the start cap pops on his card centre
    await over(layer, 0.14, (t) => {
      clock = t * 0.14;
      rootPose(Math.min(1, t * 3), lerp(0.3, 0.6, ease.out(t)));
    });
    // 2. the chain shoots out of the root, straight toward the enemy row, bending into the target
    const aim0 = chainPath(me, tc, vs);
    const eye0 = eyeOf(tc, aim0(1).h);
    const fly = chainPath(me, eye0, vs);
    await over(layer, 0.26, (t) => {
      clock = 0.14 + t * 0.26;
      const u = 1 - (1 - t) ** 2.2;
      const curve = (v: number): { p: Pt; h: number } => fly(u * v);
      rootPose(1);
      layChain(cl, curve, 1, glowAt(clock) + 0.2 * (1 - t));
      emberAlong(curve, Math.min(1, t * 3), clock);
      const q = fly(u);
      drawHook(q.p, q.h, Math.min(1, t * 10));
    });
    // 3. latch: hit-stop, the latch burst, the card jolts toward Brannoch
    const h0 = fly(1).h;
    drawHook(eye0, h0, 1);
    await wait(layer, 0.06);
    void wait(layer, 0.05).then(() => flareAt(fx, latch, tc, 0.3, { k0: 0.22, k1: 0.45, hold: 0.3, peak: 0.9 }));
    jolt(layer, tSlot, 8, h0 + Math.PI, 0.18);
    let curve = fly;
    let eye = eye0;
    await over(layer, 0.14, (t) => {
      clock = 0.4 + t * 0.14;
      rootPose(1);
      layChain(cl, curve, 1, glowAt(clock) + 0.35 * (1 - t));
      emberAlong(curve, 1, clock);
      drawHook(eye, h0, 1);
    });
    if (pulled) {
      // 4. the pull: the hooked card lifts and follows the hook to the opposite slot; the card there slides flat to the old slot
      const gT = grab(layer, tSlot);
      const gO = grab(layer, oSlot);
      raise(gT);
      await over(layer, 0.44, (t) => {
        clock = 0.54 + t * 0.44;
        const k = ease.inOut(t);
        const sc = 1 + 0.08 * Math.min(1, t * 6) * (1 - ramp(t, 0.85, 1));
        const base = mix(tSlot, oSlot, k);
        const pos = { x: base.x, y: base.y - vs * 26 * Math.sin(Math.PI * k) };
        place(gT, pos, sc);
        place(gO, mix(oSlot, tSlot, k));
        const card = { x: tc.x + (pos.x - tSlot.x), y: tc.y + (pos.y - tSlot.y) };
        const aim = chainPath(me, card, vs);
        eye = eyeOf(card, aim(1).h);
        curve = chainPath(me, eye, vs);
        rootPose(1);
        layChain(cl, curve, 1, glowAt(clock) + 0.15);
        emberAlong(curve, 1, clock);
        drawHook(eye, curve(1).h, 1);
      });
      place(gT, oSlot, 1);
      place(gO, tSlot, 1);
      release(gT);
      release(gO);
    }
    // 5. the hit on the card now opposite: Impact kind PIERCE (0.7 W, 2-3 f hit-stop, 0.3 s hit life)
    await wait(layer, 0.04);
    ctx.onBeat?.(i);
    const blow = angleOf(oc, me);
    jolt(layer, pulled ? oSlot : tSlot, 9, blow);
    void flareAt(fx, hitB, oc, 0.3, { k0: 0.3, k1: 0.66, hold: 0.3, peak: 0.9 });
    const hEnd = curve(1).h;
    await over(layer, 0.12, (t) => {
      clock = 1 + t * 0.12;
      rootPose(1);
      layChain(cl, curve, 1, glowAt(clock) + 0.3 * (1 - t));
      emberAlong(curve, 1, clock);
      drawHook(eye, hEnd, 1);
    });
    // 6. the hook lets go and the chain retracts link by link into the root
    const last = curve;
    await over(layer, 0.3, (t) => {
      clock = 1.12 + t * 0.3;
      const u = 1 - ease.in(t);
      const c2 = (v: number): { p: Pt; h: number } => last(u * v);
      rootPose(1);
      layChain(cl, c2, 1, glowAt(clock));
      emberAlong(c2, 1 - t, clock);
      const q = last(u);
      drawHook(q.p, q.h, 1 - ramp(t, 0.7, 1), 1 - 0.3 * ramp(t, 0.6, 1));
    });
    kill(spear, rim, tipG, ...cl.band, ...cl.a, ...cl.b, ...embers);
    await over(layer, 0.16, (t) => rootPose(1 - t, 0.6 + 0.15 * t));
    kill(root);
    await wait(layer, 0.05);
  }
};

// ---- R ----

/**
 * R Last Fell v2 (look.md "Weapons: show the trail, not the weapon"): r-flare on his card centre; r-pillar rises from his card up
 * through the target; the r-smear crescent (the axe blade's arc) is revealed top to bottom in 0.2 s, its thickest, hottest end landing
 * on the target centre; at contact the r-axe FLASHES on the card for ~0.1 s only; 0.08 s hit-stop; the HIT is the focus: r-flash,
 * r-crack on the card, r-rocks bursting outward, heavy jolt; a low r-dust puff that is gone before the end so the target's name and
 * HP bar read again; smear and pillar fade.
 */
const lastFell = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("r");
  const me = centreOf(ctx, ctx.from);
  const lim = edgeX(ctx);
  for (const [i, hop] of hopsOf(ctx).entries()) {
    if (hop.kind !== "damage") {
      ctx.onBeat?.(i);
      continue;
    }
    const c = centreOf(ctx, hop.to);
    const lane = nearest(ctx.rows.foe, hop.to);
    const vs = c.y >= me.y ? 1 : -1;
    const mirP = lane >= 4;
    const cx = 612 + 224 * (lane - 2);
    const fit = clamp(Math.min((cx - 74) / (mirP ? 221 : 143), (1146 - cx) / (mirP ? 143 : 221)), 0.55, 1);
    const AP: Anch = { u: c, px: [612, 180], mir: mirP, flip: vs < 0 };
    const H = hitAnchor(c, lane, 423, 813, false, vs < 0);
    const dust = lay(fx, kit, "r-dust");
    const pillar = lay(fx, kit, "r-pillar", true);
    const flare = lay(fx, kit, "r-flare");
    const smear = lay(fx, kit, "r-smear", true);
    const crack = lay(fx, kit, "r-crack");
    const flash = lay(fx, kit, "r-flash");
    const axe = lay(fx, kit, "r-axe");
    // the smear's hot end (painted at 0.548 w, 0.889 h from the top) sits on the target centre; its arc bulges left, so at lane 1 it is
    // mirrored to bulge right (over the board, not out past the left edge)
    const sx = lane <= 0 ? -1 : 1;
    const sw = (smear?.w ?? 341) / S;
    const sh = (smear?.h ?? 388) / S;
    const sCentre = { x: c.x - sx * (0.548 - 0.5) * sw, y: c.y - vs * (0.5 - 0.889) * sh };
    const smearPose = (a: number, fill: number): void => put(smear, sCentre, { a, kx: sx, ky: vs, fill0: 1, fill: -fill });
    // 1. gather on his card centre
    void flareAt(fx, flare, me, 0.3, { k0: 0.3, k1: 0.55, hold: 0.4, peak: 0.95 });
    await wait(layer, 0.12);
    // 2. the smear sweeps down onto the target while the pillar rises from his card
    await over(layer, 0.2, (t) => {
      const u = ease.in(t);
      smearPose(Math.min(1, t * 5), 0.08 + 0.92 * u);
      show(pillar, AP, { a: 0.9 * Math.min(1, t * 8), fill0: 1, fill: -0.55 * ease.out(t), kx: fit, ky: 1, pivot: [612, 360] });
    });
    // 3. contact: the axe flashes on the card for ~0.1 s, hit-stop
    const pose = { rot: -0.35 * sx * vs, kx: sx, ky: vs };
    put(axe, shift(c, 10 * sx, 26 * vs), { a: 1, ...pose });
    smearPose(1, 1);
    put(flash, c, { a: 0.9, k: 0.55 });
    await wait(layer, 0.08); // hit-stop
    ctx.onBeat?.(i);
    jolt(layer, hop.to, 14, -vs * (Math.PI / 2), 0.26);
    // 4. the HIT
    const names = biggest(kit, "r-rocks", 18);
    const rocks = names.map((n) => lay(fx, kit, n));
    const ends = rocks.map((_l, k) => {
      const a = -vs * (Math.PI / 2) + Math.PI + (hash(k, 6) - 0.5) * 2 * 2.3;
      const r = 70 + 70 * hash(k, 8);
      const e = polar(c, a, r);
      return { x: clamp(e.x, lim.lo, lim.hi), y: e.y, spin: (hash(k, 4) - 0.5) * 8 };
    });
    const rocksDone = over(layer, 0.6, (t) => {
      const e = ease.out(Math.min(1, t * 1.4));
      rocks.forEach((l, k) => put(l, { x: lerp(c.x, ends[k].x, e), y: lerp(c.y, ends[k].y, e) - 30 * t * t }, { a: Math.min(1, t * 10) * (1 - ramp(t, 0.4, 1)), rot: ends[k].spin * t, k: 0.85 - 0.2 * t }));
    }).then(() => kill(...rocks));
    await over(layer, 0.7, (t) => {
      put(axe, shift(c, 10 * sx, 26 * vs), { a: 1 - ramp(t, 0, 0.07), ...pose });
      put(flash, c, { a: 0.95 * (1 - ramp(t, 0.25, 0.75)), k: lerp(0.55, 1.05, ease.out(Math.min(1, t * 3))) });
      put(crack, c, { a: Math.min(1, t * 12) * (1 - ramp(t, 0.35, 0.9)), k: lerp(0.7, 1.0, ease.out(Math.min(1, t * 4))) });
      smearPose(1 - ramp(t, 0.05, 0.45), 1);
      // the dust stays low (below the card, over the river) and is gone by 0.45: the name and HP bar read after the burst
      show(dust, H, { a: 0.7 * Math.min(1, t * 8) * (1 - ramp(t, 0.15, 0.45)), k: lerp(0.55, 0.8, ease.out(t)), dy: -vs * 40 });
      show(pillar, AP, { a: 0.9 * (1 - ramp(t, 0, 0.5)), fill0: 1, fill: -0.55, kx: fit, ky: 1, pivot: [612, 360] });
    });
    await rocksDone;
    kill(dust, pillar, smear, crack, flash, axe);
  }
  await wait(layer, 0.05);
};

// ---- the R card returns ----

/** brannoch_return: a gold streak and a glint fly from his card centre to the hand, a small p-flare pops there. */
const returned = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("p");
  const me = centreOf(ctx, ctx.from);
  const hand = ctx.anchors.handAlly;
  const dir = angleOf(me, hand);
  const streak = lay(fx, kit, "streak");
  const glint = lay(fx, kit, "glint");
  const flare = lay(fx, kit, "p-flare");
  const root = lay(fx, kit, "p-flare");
  void flareAt(fx, root, me, 0.2, { k0: 0.25, k1: 0.35, hold: 0.2, peak: 0.6 });
  await over(layer, 0.3, (t) => {
    const head = mix(me, hand, ease.in(t));
    const k = 0.7;
    put(streak, polar(head, dir + Math.PI, ((streak?.w ?? 0) / S) * k * 0.5), { a: 0.9 * Math.min(1, t * 8) * (1 - ramp(t, 0.85, 1)), rot: dir, kx: k, ky: 0.7 });
    put(glint, head, { a: Math.min(1, t * 8) * (1 - ramp(t, 0.9, 1)), k: 0.9 });
  });
  kill(streak, glint);
  hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
  await flareAt(fx, flare, hand, 0.4, { k0: 0.3, k1: 0.5, hold: 0.3, peak: 0.85 });
};

defineVariant("brannoch", "brannoch", "Thợ săn: Đà, mảnh rìu, móc xích và nhát đốn cuối (vẽ tay, tách lớp từ mockup)", () => {
  ["basic", "p", "q", "e", "r"].forEach((s) => void kitOf(s));
  // a Momentum gain (a hit that lands on the opposite) plays P on Brannoch once per change, after the links
  defineStackReactions({ "brannoch.momentum": skillKey("brannoch", "p") });
  registerSkillVfx(basicKey("brannoch"), basic, "Đánh thường");
  registerSkillVfx(skillKey("brannoch", "p"), (ctx) => momentum(ctx), "Momentum (P)");
  registerSkillVfx(skillKey("brannoch", "q"), fellingArc, "Felling Arc (Q)");
  registerSkillVfx(skillKey("brannoch", "e"), timberHook, "Timber Hook (E)");
  SELF_MOVING.add(skillKey("brannoch", "e")); // the hook drags the cards itself
  registerSkillVfx(skillKey("brannoch", "r"), lastFell, "Last Fell (R)");
  registerSkillVfx("brannoch_chainbreak", (ctx) => momentum(ctx, true), "Đứt chuỗi · mất Đà");
  registerSkillVfx("brannoch_downed", (ctx) => momentum(ctx, true), "Bị hạ · mất Đà");
  registerSkillVfx("brannoch_return", returned, "Hạ gục · lá R về tay");
});
