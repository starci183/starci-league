// Variant "brannoch" (owner 2026-12-04): PAINTED ONLY. Every visual is a sprite cut from the approved board mockups
// art/brannoch/vfx/mockup/fx-<skill>.png (pages resources/vfx/brannoch/<skill>-<n>-spritesheet.png/.json, one item per painted piece,
// 1 sheet px = 1 board-image px of 1280x720); code only moves, scales, rotates, fades and repeats copies of the pieces.
// Light pieces ("add" in the json) are drawn additive, solids (the axe segment, chips, dust, chain) normal, on separate textures.
// The melee standard of brannoch-vc is kept: the weapon is the painted axe SEGMENT, every swing ACCELERATES (ease-in), afterimages
// spaced wider near the hit, a `streak` piece behind it growing with speed, glint sparks peeling off, then a bright hit + hit-stop,
// card jolt, chips bursting outward, a soft fade. Every skill starts at the CENTRE of Brannoch's card (a flare hides the root) and
// leaves it straight toward the enemy row. His own card never moves; E drags the hooked card (SELF_MOVING). Nothing stays on the board.
//   basic  LIGHT slash: b-tip chops down-left through the target centre (ember aura rides the tip), b-trail swoosh, b-flash, chips.
//   P      Momentum (v5b): (a) p-slash gash + chips + p-tip on the prey, then (b) one p-flare on his card centre, (c) the number ticks at its peak.
//   Q      MEDIUM slash Felling Arc (v6.2: only the q-tip enters, never the whole weapon): the tip sweeps up through the target (ember aura), q-trail revealed behind it, q-flash, then leaves heal him.
//   E      Timber Hook v3: ONLY a chain (owner 2026-12-05): e-flare2 root cap, link-a / link-b sprites interlocked over an e-band
//          ember strip, a small leaf e-spear whose tip lands on the target centre (e-burst), drags the card opposite, the hit, the chain
//          retracts (pages e-2, e-3).
//   R      Last Fell v5 (HEAVY): r-pillar falls from above onto the target, the r-smear arc onto the target, r-tip (head only) bites in ~0.1 s at
//          contact, r-flash + r-crack + r-rocks, low short r-dust (page r-2 adds r-smear, r-crack).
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
/** Q q-burst peak alpha: raw at 1.0 it measures (255,246,98) over the board, hotter than fx-q (253,216,100), it is drawn at 0.75, the balance between richness and a readable head (v6.13) (v6.8). */
const QBURST_A = 1.0;

/** E hit burst scale (e-burst flareAt k1): sized so the visible burst is about 1.0 W (v4 0.66 = 0.7 W; v5 0.94 -> 1.1 for a measured ~1.0 W core). */
const HITK = 1.1;
/** R pillar: share of the r-pillar picture revealed from its far (top) end: down to the target card's bottom edge (v4: 0.55 reached the river). */
const PILLAR = 0.36;
/** R r-flash scale at the end of its pop (v4: 1.05); the core must stay <= 1.38 W (1.2 W + 15%). */
const FLASHK = 1.05;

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
const chips = (fx: Fx, kit: Kit, prefix: string, at: Pt, base: number, spread: number, n: number, reach: number, secs: number, lim: { lo: number; hi: number }, seed = 1, sc = 1): Promise<void> => {
  const names = biggest(kit, prefix, Math.max(n * 2, 8));
  const pieces = Array.from({ length: n }, (_, i) => {
    const name = names[Math.floor(hash(i, seed) * names.length) % Math.max(1, names.length)];
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * 2 * spread : 0) + (hash(i, seed + 3) - 0.5) * 0.35;
    return { l: name ? lay(fx, kit, name) : null, a, r: reach * (0.7 + 0.5 * hash(i, seed + 5)), spin: (hash(i, seed + 9) - 0.5) * 7 };
  });
  return over(fx.layer, secs, (t) => {
    pieces.forEach(({ l, a, r, spin }) => {
      const p = shift(polar(at, a, r * ease.out(t)), 0, -16 * t * t);
      put(l, { x: clamp(p.x, lim.lo, lim.hi), y: p.y }, { a: Math.min(1, t * 9) * (1 - ramp(t, 0.5, 1)), rot: spin * t, k: (0.85 + 0.25 * (1 - t)) * sc });
    });
  }).then(() => kill(...pieces.map((p) => p.l)));
};

/** v5b: gold glint / leaf sparks flung outward from `at` (small light pieces; they replace the heavy rock chips). */
/** v6.6: the painted gold spark pieces (gold-shard-N, gold-flake-N; owner rule: nothing is cut from a mockup, no leaf / glint white sparks). Empty until the sheet carries them. */
const goldSparks = (kit: Kit): string[] => Object.keys(kit).filter((n) => /^gold-(shard|flake)-[0-9]+$/.test(n)).sort();

const sparkBurst = (fx: Fx, kit: Kit, names: string[], at: Pt, base: number, spread: number, n: number, reach: number, secs: number, k: number, seed = 1, glow?: { kit: Kit; name: string; a: number; k: number }): Promise<void> => {
  // v6.6: an optional soft painted gold glow (an existing additive light piece, low alpha, a little bigger than the spark) UNDER each spark
  const gl = glow ? Array.from({ length: n }, () => lay(fx, glow.kit, glow.name)) : [];
  const ps = Array.from({ length: n }, (_, i) => ({
    l: lay(fx, kit, names[i % names.length]),
    g: gl[i] ?? null,
    a: base + (n > 1 ? (i / (n - 1) - 0.5) * 2 * spread : 0) + (hash(i, seed + 3) - 0.5) * 0.4,
    r: reach * (0.7 + 0.5 * hash(i, seed + 5)),
    spin: (hash(i, seed + 9) - 0.5) * 6,
  }));
  return over(fx.layer, secs, (t) => {
    ps.forEach(({ l, g, a, r, spin }) => {
      const p = polar(at, a, r * ease.out(t));
      const al = Math.min(1, t * 12) * (1 - ramp(t, 0.35, 1));
      const kk = k * (1 - 0.5 * t);
      if (glow) put(g, p, { a: glow.a * al, k: glow.k * kk });
      put(l, p, { a: al, rot: a + spin * t * 0.3, k: kk });
    });
  }).then(() => kill(...ps.map((p) => p.l), ...ps.map((p) => p.g)));
};

/** v5b: the white-hot core: two crossed additive glints on the target centre at contact, peak in the first 0.05 s, gone by 0.15 s. */
const hotCore = (fx: Fx, kit: Kit, at: Pt, k = 0.8, alpha = 1): Promise<void> => {
  const a = lay(fx, kit, "glint");
  const b = lay(fx, kit, "glint");
  return over(fx.layer, 0.15, (t) => {
    const al = alpha * Math.min(1, t * 20) * (1 - ramp(t, 0.35, 1)); // v6.4: cores follow the mockup colour: small and translucent so they read gold, never white
    put(a, at, { a: al, rot: 0, k: k * (1.1 + 0.5 * t) });
    put(b, at, { a: al, rot: Math.PI / 4, k: k * (0.9 + 0.4 * t) });
  }).then(() => kill(a, b));
};

/**
 * v6.3 E hit: the painted e-bite stages (e-bite, e-bite-1..4: separate additive pieces, 137 x 188, spray opening to +x, white-hot core at
 * (14, 94) in the piece) crossfaded over ~0.3 s with the core on the hook point `at`, the spray turned to the chain's heading `h` (away
 * from the chain). `e-bite-under` (normal blend, null-guarded) sits under the core, a white-hot glint core flashes on top, and ~10 small
 * glint sparks fly along the spray cone over 0.25 s. Does nothing when the sheet has no e-bite.
 */
const biteAt = (fx: Fx, kit: Kit, at: Pt, h: number, seed = 1): Promise<void> => {
  const names = ["e-bite", "e-bite-1", "e-bite-2", "e-bite-3", "e-bite-4"].filter((n) => kit[n]);
  if (!names.length) return Promise.resolve();
  const under = kit["e-bite-under"] ? lay(fx, kit, "e-bite-under") : null;
  const ls = names.map((n) => lay(fx, kit, n));
  void hotCore(fx, kit, at, 0.7, 0.6);
  void sparkBurst(fx, kit, ["glint"], at, h, 0.5, 10, 62, 0.25, 0.7, seed);
  const n = ls.length;
  // the piece centre sits (w/2 - 16) px ahead of the core along the spray; the core (16, 107) is on the vertical middle
  const place = (l: Lay | null, a: number, k: number): void => {
    if (!l) return;
    put(l, polar(at, h, ((l.w / 2 - 16) * k) / S), { a, rot: h, k });
  };
  return over(fx.layer, 0.3, (t) => {
    const k = 0.9 + 0.2 * ease.out(Math.min(1, t * 3));
    const pos = t * (n - 1);
    const fade = Math.min(1, t * 16) * (1 - ramp(t, 0.75, 1));
    ls.forEach((l, i) => place(l, fade * (n === 1 ? 1 : Math.max(0, 1 - Math.abs(pos - i))), k));
    if (under) put(under, at, { a: 0.9 * fade, rot: h, k }); // 53 x 53 at json offset (-12, 67): its centre IS the core (16, 107)
  }).then(() => kill(under, ...ls));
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
  /** Aura (tip ember glow) size and opacity factors (v5; default 1). */
  ak?: number;
  aa?: number;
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
  put(f.aura, at, { a: a * (0.4 + 0.4 * speed) * (o.aa ?? 1), k: (0.34 + 0.14 * speed + 0.03 * Math.sin(clock * 30)) * (o.ak ?? 1) });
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
  // v5: the HP bar moves when the leaves land (~0.3 s in), after the VFX ("VFX first, state changes after"); was at the start
  let beaten = false;
  await over(ctx.layer, 0.55, (t) => {
    if (!beaten && t * 0.55 >= 0.3) {
      beaten = true;
      ctx.onBeat?.(beat);
    }
    leaves.forEach(({ l, x }, i) => {
      const u = clamp(t * 1.25 - i * 0.07, 0, 1);
      put(l, { x: at.x + x + Math.sin(u * 6 + i) * 7, y: at.y - 26 + 64 * ease.out(u) }, { a: Math.sin(Math.PI * u) ** 0.8, rot: Math.sin(u * 5 + i) * 0.5, k: 0.7 + 0.3 * Math.sin(Math.PI * u) });
    });
  });
  if (!beaten) ctx.onBeat?.(beat);
  kill(...leaves.map((x) => x.l));
};

// ---- basic ----

/**
 * Basic (v5, LIGHT slash): the b-tip appears up-right of the target and chops on a short backhand curve down-left through its centre
 * (ease-in, afterimages), an additive ember aura (p-flare) riding the tip and the b-trail swoosh fading in behind it; 0.05 s hit-stop
 * (3 f), b-flash pops (peak 0.9), white-hot core, 4 glint sparks fly, 2 px jolt, soft fade in 0.35 s. Nothing travels from his card (melee).
 */
const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("basic");
  const pk = await kitOf("p"); // p-flare: the ember aura on the tip
  const me = centreOf(ctx, ctx.from);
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
    // v6.1 mockup restack: the main shapes (crescent, axe) follow fx-basic.png at g 1 at their json offsets; only the flash core is sized by the tier
    const H = hitAnchor(c, lane, 502, 717, sx < 0, vs < 0, 0.45); // b-flash g 0.6 -> 0.45 (v6.3: the flash must not cover the face)
    const HT = hitAnchor(c, lane, 525, 707, sx < 0, vs < 0, 0.8); // v6.23: g 1.3 -> 0.8, the arc lives inside the card like fx-basic (tail at most at the card edge)
    // v6.3: b-trail-solid (normal blend, alpha ~0.85) UNDER the additive copies, same anchor / g / reveal: the crescent keeps its gold on red cards.
    // Null until the art worker's basic-2 sheet carries it (show() ignores a null layer).
    const solid = kit["b-trail-solid"] ? lay(fx, kit, "b-trail-solid") : null;
    const trail = lay(fx, kit, "b-trail");
    const trail2 = lay(fx, kit, "b-trail"); // v6.1: a second additive copy pushes the crescent to white-gold, so it keeps its value on red / orange cards
    const flash = lay(fx, kit, "b-flash"); // behind the axe: it stays visible, embedded in the card
    const fl = mkFl(fx, kit, "b-tip", 3, 0, "streak", "");
    fl.aura = lay(fx, pk, "p-flare"); // v5: the tip is never bare, a small ember aura moves with it (alpha ~0.6, gone with the tip)
    const tipPose: Drawing = { g: 1, ak: 0.95, aa: 0.85 }; // v6.4: a bigger, brighter ember aura BEHIND the tip so the stone head separates from dark hair // v6.2: only the TIP enters (never the whole weapon), g 0.8 -> 1 so the head reads
    // the chop happens AT the target (melee: nothing crosses the board): up-right of the target, a short backhand curve down-left through its centre
    // v6.4: the head lands where fx-basic.png has it: on the lower-right of the card face, below the portrait's head area
    const cT = shift(c, 30 * sx, -16 * vs);
    const from = shift(cT, 63 * sx, 50 * vs);
    const ctrl = shift(cT, 46 * sx, 66 * vs);
    const path = (u: number): Pt => quad(from, ctrl, cT, u);
    await over(layer, 0.17, (t) => {
      drawFl(fl, path, t ** 2.4, Math.min(1, 0.4 + t * 4), clamp(t, 0, 1) ** 1.6, t, tipPose);
      show(solid, HT, { a: 0.85 * ramp(t, 0.3, 1), k: 0.94 + 0.06 * t });
      show(trail, HT, { a: ramp(t, 0.3, 1), k: 0.94 + 0.06 * t });
      show(trail2, HT, { a: 0.8 * ramp(t, 0.3, 1), k: 0.94 + 0.06 * t });
    });
    kill(...fl.ghosts);
    hold(fl, path, 1, 1, tipPose);
    await wait(layer, 0.05); // hit-stop: 3 f
    ctx.onBeat?.(i);
    const blow = angleOf(ctrl, c);
    jolt(layer, hop.to, 2, blow); // v5: 6 -> 2 (LIGHT)
    // v5b: as rich as fx-basic.png: flash peak 0.9 (v5a 0.5), a white-hot core, 4 gold glint sparks instead of rock chips, the crescent at full alpha
    void pop(fx, flash, H, 0.12, { k0: 0.6, k1: 0.85, hold: 0.3, peak: 0.9 }); // v6.3: life 0.33 -> 0.12 s (gone by 0.12 s so the crescent shows)
    void hotCore(fx, kit, c, 0.5, 0.4); // v6.5: alpha 0.6 -> 0.4 so the core stays gold
    if (goldSparks(kit).length) void sparkBurst(fx, kit, goldSparks(kit), c, blow, 1.2, 4, 46, 0.3, 0.6, 3 + i); // v6.6: only the painted gold pieces; none until the sheet has them
    fl.axe?.s.node.setSiblingIndex(layer.children.length - 1); // v6.3: the tip draws OVER the flash, core and chips, opaque at contact
    // the tip holds through the jolt (shaking with the card), then fades: hit life 0.35 s
    await over(layer, 0.35, (t) => {
      const o = shake(2, blow, t * 0.35); // v5: 6 -> 2
      drawFl(fl, (u) => shift(path(u), o.x, o.y), 1, 1 - ramp(t, 0.43, 0.8), 0, 1 + t, tipPose); // v6.2: the tip stays embedded ~0.15 s, shaking with the card, then fades
      show(solid, HT, { a: 0.85 * (1 - ramp(t, 0.35, 0.95)) });
      show(trail2, HT, { a: 0.8 * (1 - ramp(t, 0.35, 0.95)) });
      show(trail, HT, { a: 1 - ramp(t, 0.35, 0.95) }); // full alpha through contact and the first ~0.12 s, then fades
    });
    killFl(fl);
    kill(trail, trail2, solid);
  }
  await wait(layer, 0.05);
};

// ---- Q ----

/**
 * Q Felling Arc (v5, MEDIUM slash): melee, nothing travels from his card: the q-tip appears just below-right of the target and sweeps
 * up and left through its centre (ember aura riding it), the q-trail crescent is revealed behind it; 0.067 s hit-stop (4 f),
 * q-flash (1.0 W, peak 0.75), 8 chips, 4 px jolt, soft fade in 0.45 s; then, as a separate beat, leaves heal Brannoch and the HP bar
 * moves when they land.
 */
const fellingArc = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("q");
  const pk = await kitOf("p"); // p-flare: the ember aura on the tip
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
    // v5: Impact kind MEDIUM (was HEAVY): 1.0 W, 4 f hit-stop, 0.45 s hit life, 4 px shake, ~8 debris; the axe head flashes only at contact
    // v6.1 mockup restack: crescent and the full axe at g 1 at their json offsets (fx-q.png); only the flash is sized by the tier
    const H = hitAnchor(c, lane, 502, 717, sx < 0, vs < 0, 1.15); // q-flash g -> 1.15 (v6.5; v6.3 1.0: mockup size at its json offset, sits left of the head like fx-q.png)
    const TA = hitAnchor(c, lane, 589, 737, sx < 0, vs < 0, 1); // q-trail g 0.53 -> 0.44 -> 1
    const solid = kit["q-trail-solid"] ? lay(fx, kit, "q-trail-solid", true) : null; // v6.3: normal-blend copy UNDER the additive trail (null until q-2 carries it)
    const trail = lay(fx, kit, "q-trail", true);
    const trail2 = lay(fx, kit, "q-trail", true); // v6.1: second additive copy keeps the crescent bright on red cards
    // v6.20: draw order is the node SIBLING order (creation order): the painted spray burst is created BEFORE the tip so the solid head draws OVER the light (QBURST_A 1.0)
    const burst = kit["q-burst"] ? lay(fx, kit, "q-burst") : null; // v6.19: q-flash (a mockup separation) is gone from the sheet; the painted q-burst is the only splash
    const flash = burst;
    const flash2: Lay | null = null;
    // v6.2: only the q-tip (the head), leading its smear, drawn over the flash; afterimages, streak and ember aura
    const fl = mkFl(fx, kit, "q-tip", 3, 3, "streak", ""); // v6.2: the TIP only (never the whole weapon)
    fl.aura = lay(fx, pk, "p-flare");
    // melee: the axe appears just below-right of the target (bottom edge of the card) and sweeps up and left through its centre
    // v6.9: the head lands right of the centre (+25 px x, 5 px up, as in fx-q.png) so the burst core shows on its left; mirrored with sx / vs
    const cT = shift(c, 25 * sx, 5 * vs);
    const from = shift(cT, 37 * sx, -69 * vs);
    const ctrl = shift(cT, 37 * sx, -29 * vs);
    const path = (u: number): Pt => quad(from, ctrl, cT, u);
    // pose as fx-q.png: haft up-right (up-left at the mirrored lane), edge down; the head only flashes in at the end of the sweep
    const pose: Drawing = { rotFixed: 1.66 * sx, flipX: sx > 0, g: 0.78, ak: 0.8, aa: 0.75 }; // v6.2: the q-tip at g 1 (113 px); v6.10: x0.78 so the head is ~0.75 W like fx-q
    await over(layer, 0.2, (t) => {
      const u = t ** 1.8;
      drawFl(fl, path, u, ramp(t, 0.6, 0.95), clamp(t, 0, 1) ** 1.3, t, pose);
      // v6.15: whole crescents, never cut by a fill: alpha and a short scale-in carry the sweep
      const qa = ramp(t, 0, 0.15) * (0.25 + 0.75 * ramp(u, 0.04, 1));
      const qk = 0.9 + 0.1 * ramp(u, 0.04, 1);
      show(solid, TA, { a: 0.85 * qa, k: qk });
      show(trail, TA, { a: qa, k: qk });
      show(trail2, TA, { a: 0.8 * qa, k: qk });
    });
    kill(...fl.ghosts);
    hold(fl, path, 1, 1, pose);
    show(solid, TA, { a: 0.85 });
    show(trail, TA, { a: 1 });
    show(trail2, TA, { a: 0.8 });
    await wait(layer, 0.067); // hit-stop: 4 f (v5: 0.1 -> 0.067)
    ctx.onBeat?.(i);
    const end = angleOf(path(0.97), c);
    jolt(layer, hop.to, 4, end); // v5: 10 -> 4
    void pop(fx, flash, burst ? { ...H, u: { x: H.u.x - 25 * sx, y: H.u.y } } : H, 0.45, { // v6.14: the burst core sits ~25 px toward the side away from the head (the head is at +25 * sx), on its left edge like fx-q
       k0: 0.7, k1: 1.0, hold: burst ? 0.4 : 0.25, peak: burst ? QBURST_A : 1.0 }); // v6.10: the burst stays near peak ~0.18 s (hold 0.4 of 0.45 s) before fading // v5: 0.6 s -> 0.45 s; peak 0.85 -> 0.75 -> v5b 1.0
    void pop(fx, flash2, H, 0.45, { k0: 0.7, k1: 1.0, hold: 0.25, peak: 0.9 }); // v6.7: second copy 0.5 -> 0.9 (more of the mockup's own splash colour)
    // v6.20: one small hot glint (<= 24 px, alpha <= 0.6) created AFTER the tip, only on the contact edge where the head meets the spray
    const gfl = goldSparks(kit).filter((n) => n.includes("flake"))[0];
    if (gfl) {
      const g1 = lay(fx, kit, gfl);
      void over(layer, 0.2, (t) => put(g1, shift(c, 2 * sx, 0), { a: 0.7 * Math.min(1, t * 16) * (1 - ramp(t, 0.3, 1)), rot: 0.5 * t, k: 2 })).then(() => kill(g1));
    }
    // v6.5: no glint anywhere in Q (no hotCore, no glint sparks): gold leaves and chips only
    // v5b: 8 gold glint / leaf sparks flung outward + only 2 small rock chips (v5a: 8 rock chips, which covered the face)
    if (goldSparks(kit).length) void sparkBurst(fx, kit, goldSparks(kit), c, end, 1.9, 12, 95, 0.4, 0.8, 11 + i); // v6.6: painted gold pieces only (leaf is pale green-white, p-chips are cut from the mockup)
    // v6.15: a gold-flake glint on the burst core was tried (alpha 0.5, k 2.6) and moved the 90-100% band by +2 only: dropped
    void chips(fx, kit, "chip", c, end, 1.8, 4, 70, 0.4, lim, 11 + i, 0.45);
    // the head flashes at contact and is gone by ~0.11 s (no slide past); the trail fades: hit life 0.45 s (v5: 0.6 s, ramps x0.75)
    await over(layer, 0.45, (t) => {
      const o = shake(4, end, t * 0.45); // v5: 10 -> 4
      drawFl(fl, (u) => shift(path(u), o.x, o.y), 1, 1 - ramp(t, 0.33, 0.55), 0, 1 + t, pose); // the tip stays embedded ~0.15 s
      show(solid, TA, { a: 0.85 * (1 - ramp(t, 0.25, 0.8)) });
      show(trail2, TA, { a: 0.8 * (1 - ramp(t, 0.25, 0.8)) });
      show(trail, TA, { a: 1 - ramp(t, 0.25, 0.8) }); // v5b: crescent at full alpha through the first ~0.1 s
    });
    killFl(fl);
    kill(trail, trail2, solid);
  }
  await wait(layer, 0.05);
};

// ---- P ----

/**
 * P Momentum (v5b, two sequential beats; the stack reaction plays AFTER the basic's own VFX has ended, so they are not nested):
 * (a) the v4 prey part: the p-slash gash glows across the prey card, the p-chips pop out and the p-tip is wrenched out of it (0.35 s);
 * (b) when (a) has ended, ONE p-flare on Brannoch's own card centre (1.1 W, 0.5 s, no stop); (c) the number ticks at the flare's peak
 * (~0.15 s). Matches fx-p.png. A Momentum loss plays nothing here: "brannoch_chainbreak" / "brannoch_downed" are gone, it is a number
 * change only and the move or death that caused it has its own VFX.
 */
/** When the last Momentum gain effect started (ms). */
let lastGain = 0;

const momentum = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const fx: Fx = { layer };
  const kit = await kitOf("p");
  const me = centreOf(ctx, ctx.from);
  const mine = nearest(ctx.rows.ally, ctx.from);
  const hops = hopsOf(ctx);
  // the prey is the unit the effect was given (read when it plays), the opposite slot only when ctx names none
  // (a stack reaction is played on Brannoch's own slot: targets and hops on his row are skipped, the prey is then the opposite foe)
  const foeSide = (t: Pt): boolean => ctx.rows.ally.every((a) => dist(a, t) > 20);
  const dmg = hops.filter((h) => h.kind === "damage" && foeSide(h.to));
  const named = ctx.to.find(foeSide);
  const preySlot: Pt | undefined = dmg.length ? dmg[dmg.length - 1].to : (named ?? ctx.rows.foe[mine]);
  // several gains in one action play ONCE as one clean beat: a gain started less than 1.5 s ago only reports its hops
  const now = Date.now();
  const recent = now - lastGain < 1500;
  if (!recent) lastGain = now;
  if (recent) {
    hops.forEach((_h, i) => ctx.onBeat?.(i));
    return;
  }
  // (a) the gash on the prey (v4 code and values)
  if (preySlot) {
    const c = centreOf(ctx, preySlot);
    const vs = c.y >= me.y ? 1 : -1;
    const preyLane = nearest(ctx.rows.foe, preySlot);
    const sx = preyLane >= 4 ? -1 : 1;
    // v6.1 mockup restack (fx-p.png): the long gold stroke, the p-tip and the chips (the stroke and chips at g 1 at their json offsets, was g 0.4)
    const HP = hitAnchor(c, preyLane, 448, 750, sx < 0, vs < 0, 1);
    const chipL = family(kit, "p-chips").map((n) => lay(fx, kit, n));
    const axe = lay(fx, kit, "p-tip"); // v6.2: the tip only, never the whole weapon
    // v6.24: the gash is created AFTER the tip so it draws over the axe head where they cross, as in fx-p
    const slash = lay(fx, kit, "p-slash");
    const slash2 = lay(fx, kit, "p-slash"); // second copy on top: the pale-gold core brightness
    const core = lay(fx, kit, "glint");
    const gash = slash ? homeOf(slash, HP) : c;
    const axeHome = axe ? homeOf(axe, HP) : c;
    const chipHome = chipL.map((l) => (l ? homeOf(l, HP) : c));
    await over(layer, 0.35, (t) => {
      show(slash, HP, { a: ramp(t, 0, 0.1) * (1 - ramp(t, 0.5, 1)), k: 0.92 + 0.08 * ease.out(Math.min(1, t * 4)) });
      show(slash2, HP, { a: 0.6 * ramp(t, 0, 0.1) * (1 - ramp(t, 0.4, 0.9)), k: 0.92 + 0.08 * ease.out(Math.min(1, t * 4)) });
      put(core, gash, { a: 0.5 * Math.min(1, t * 14) * (1 - ramp(t, 0.3, 0.7)), k: 0.6, rot: 0.6 }); // v6.4: small and translucent, the slash stays gold-orange
      const e = ease.out(Math.min(1, t / 0.36));
      chipL.forEach((l, i) => {
        const pos = mix(gash, chipHome[i], e);
        put(l, { x: pos.x, y: pos.y - 10 * Math.max(0, t - 0.36) }, { a: ramp(t, 0, 0.05) * (1 - ramp(t, 0.45, 1)), rot: (hash(i, 2) - 0.5) * 3 * t, k: 1 });
      });
      const w = ease.out(Math.min(1, t / 0.36));
      const start = shift(axeHome, -14 * sx, -10 * vs);
      put(axe, mix(start, axeHome, w), { a: ramp(t, 0, 0.1) * (1 - ramp(t, 0.55, 1)), rot: 0.6 * sx * (1 - w), k: 1 });
    });
    kill(slash, slash2, core, ...chipL, axe);
  }
  // (b) when (a) has ended: one flare on his own card centre (ON SELF 1.1 W, 0.5 s), (c) the number ticks at its peak
  const flare = lay(fx, kit, "p-flare");
  const done = flareAt(fx, flare, me, 0.5, { k0: 0.55, k1: 0.9, hold: 0.3, peak: 1 }); // v5b: k1 0.68 -> 0.9 (measured 1.1 W)
  await wait(layer, 0.15);
  hops.forEach((h, i) => h.kind !== "heal" && ctx.onBeat?.(i));
  await done;
  for (const [i, h] of hops.entries()) if (h.kind === "heal") await heal(ctx, me, i);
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
const chainPath = (a: Pt, b: Pt, vs: number, bow = 1): ((u: number) => { p: Pt; h: number }) => {
  const dy = Math.max(60, Math.abs(b.y - a.y));
  // v6.3: a sideways bulge of ~0.18 of the chain length, always, like fx-e-v2.png (leaves his card up, curves, enters the target from
  // below), even when the target is straight opposite. It bows toward the side AWAY from the target's x (the mockup's chain swings out
  // to the left of a target on its right); straight opposite it bows to -x. `bow` 0..1 scales it (the pull eases it, never to 0).
  const L = dist(a, b);
  const side = b.x - a.x >= 0 ? -1 : 1;
  const B = 0.26 * L * bow * side;
  const p1 = { x: a.x + B * 0.6, y: a.y + vs * dy * 0.8 };
  const p2 = { x: b.x + B, y: b.y - vs * dy * 0.6 };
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
    const z: Pz = { a: a * (frac < 1 ? frac * frac : 1), rot: q.h - Math.PI / 2 }; // v6.15: the root tile fades out whole instead of being cut by a fill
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
    const hitB = kit["e-bite"] ? null : lay(fx, kit, "e-burst"); // v6.3: e-bite replaces the hit burst once e-2 carries it (null guard until then)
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
    // v5: the latch burst and jolt only play when the card is pulled (already opposite: the hit alone, no two bursts on one card);
    // jolt 8 -> 4. E draws no Root / lane lock: the match's shared status look shows them after.
    if (pulled) {
      void wait(layer, 0.05).then(() => flareAt(fx, latch, tc, 0.3, { k0: 0.22, k1: 0.45, hold: 0.3, peak: 0.9 }));
      jolt(layer, tSlot, 4, h0 + Math.PI, 0.18);
    }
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
        const bowK = 1 - 0.15 * ease.inOut(t); // the bow eases a little as the card arrives (v6.3b: 0.5 -> 0.15, the first build showed it nearly straight at the hit)
        const aim = chainPath(me, card, vs, bowK);
        eye = eyeOf(card, aim(1).h);
        curve = chainPath(me, eye, vs, bowK);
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
    // 5. the hit on the card now opposite: Pierce shape, force MEDIUM (v5: 1.0 W, 4 f hit-stop, 0.45 s hit life, 4 px shake, ~8 chips)
    await wait(layer, 0.067); // v5: 0.04 -> 0.067
    ctx.onBeat?.(i);
    const blow = angleOf(oc, me);
    jolt(layer, pulled ? oSlot : tSlot, 4, blow); // v5: 9 -> 4
    void biteAt(fx, kit, oc, curve(1).h, 31 + i);
    void flareAt(fx, hitB, oc, 0.45, { k0: 0.43, k1: HITK, hold: 0.3, peak: 0.75 }); // v5: k1 0.66 -> HITK (1.0 W visible), 0.3 s -> 0.45 s, peak 0.9 -> 0.75
    void sparkBurst(fx, kit, ["glint"], oc, angleOf(me, oc), 1.6, 8, 60, 0.4, 0.7, 21 + i); // v5b: ~8 small gold sparks (v5a: rock chips)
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
 * R Last Fell v5 (look.md "Weapons: show the trail, not the weapon"): r-flare on his card centre (the cast); r-pillar falls from above
 * the target (revealed from the far end of the board down, ending at the target card's bottom edge; v5: it used to reach down into the
 * river toward his card, which R's text does not describe); the r-smear crescent (the axe blade's arc) is revealed top to bottom in 0.2 s, its thickest, hottest end landing
 * on the target centre; at contact the r-tip (head only) bites into the card for ~0.2 s; 0.1 s hit-stop (6 f); the HIT is the focus: r-flash,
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
    const axe = lay(fx, kit, "r-tip"); // v6.2: the head only (page r-2); null (warn) until the sheet holds it
    // the smear's hot end (v6.17 repainted thick blade crescent: head painted at 0.11 w, 0.86 h from the top) sits on the target centre; its arc bulges left, so at lane 1 it is
    // mirrored to bulge right (over the board, not out past the left edge)
    const sx = lane <= 0 ? -1 : 1;
    // v6.17: the blade's tail enters from the side away from the nearer board edge (to the right on the left half, mirrored on the right half)
    const tx = c.x > 640 ? -1 : 1;
    const sw = (smear?.w ?? 341) / S;
    const sh = (smear?.h ?? 388) / S;
    // v6: the crescent is 1.25x bigger (hot end still on the target centre), full alpha through contact
    const SK = 1.25;
    const sCentre = { x: c.x - tx * (0.11 - 0.5) * sw * SK, y: c.y - vs * (0.5 - 0.86) * sh * SK };
    const smearPose = (a: number, fill: number): void => put(smear, sCentre, { a: a * (0.3 + 0.7 * fill), kx: tx * SK * (0.88 + 0.12 * fill), ky: vs * SK * (0.88 + 0.12 * fill) }); // v6.15: the whole crescent scales in, no fill cut
    // 1. gather on his card centre
    void flareAt(fx, flare, me, 0.3, { k0: 0.3, k1: 0.55, hold: 0.4, peak: 0.95 });
    await wait(layer, 0.12);
    // 2. the smear sweeps down onto the target while the pillar falls from above onto it
    await over(layer, 0.2, (t) => {
      const u = ease.in(t);
      smearPose(Math.min(1, t * 5), 0.08 + 0.92 * u);
      show(pillar, AP, { a: 0.9 * Math.min(1, t * 8), kx: fit, ky: 0.55 + 0.45 * ease.out(t), pivot: [612, 259] }); // v5: ends at the card's bottom edge, -0.55 -> -PILLAR
    });
    // 3. contact: the axe flashes on the card for ~0.1 s, hit-stop
    const pose = { rot: -0.35 * sx * vs, kx: sx, ky: vs };
    put(axe, shift(c, 6 * sx, 18 * vs), { a: 1, ...pose }); // v6: biting into the card
    void hotCore(fx, kit, c, 1.3); // v6: white-hot glint core on the bite
    smearPose(1, 1);
    put(flash, c, { a: 0.9, k: 0.55 });
    await wait(layer, 0.1); // hit-stop: 6 f (v5: 0.08 -> 0.1)
    ctx.onBeat?.(i);
    jolt(layer, hop.to, 8, -vs * (Math.PI / 2), 0.26); // v5: 14 -> 8
    // 4. the HIT
    const names = biggest(kit, "r-rocks", 16);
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
    // v5: hit life 0.7 s -> 0.6 s, every ramp x 6/7
    await over(layer, 0.6, (t) => {
      put(axe, shift(c, 6 * sx, 18 * vs), { a: 1 - ramp(t, 0.17, 0.3), ...pose }); // v6: the head stays ~0.2 s (0.1 s stop + 0.1 s), was 0.1 s
      put(flash, c, { a: 0.95 * (1 - ramp(t, 0.21, 0.64)), k: lerp(0.55, FLASHK, ease.out(Math.min(1, t * 3.5))) });
      put(crack, c, { a: Math.min(1, t * 14) * (1 - ramp(t, 0.3, 0.77)), k: lerp(0.7, 1.0, ease.out(Math.min(1, t * 4.7))) });
      smearPose(1 - ramp(t, 0.35, 0.75), 1); // v6: full alpha through contact, then fades
      // the dust stays low (below the card, over the river) and is gone by 0.45: the name and HP bar read after the burst
      show(dust, H, { a: 0.45 * Math.min(1, t * 9) * (1 - ramp(t, 0.15, 0.58)), k: lerp(0.4, 0.55, ease.out(t)), dy: -vs * 40 }); // v6.3: a soft warm haze at the card's feet (k max 0.55, alpha 0.45, gone by 0.35 s), no longer a muddy blob
      show(pillar, AP, { a: 0.9 * (1 - ramp(t, 0, 0.43)), kx: fit, ky: 1, pivot: [612, 259] });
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
  registerSkillVfx(skillKey("brannoch", "p"), momentum, "Momentum (P)");
  registerSkillVfx(skillKey("brannoch", "q"), fellingArc, "Felling Arc (Q)");
  registerSkillVfx(skillKey("brannoch", "e"), timberHook, "Timber Hook (E)");
  SELF_MOVING.add(skillKey("brannoch", "e")); // the hook drags the cards itself
  registerSkillVfx(skillKey("brannoch", "r"), lastFell, "Last Fell (R)");
  // v5: "brannoch_chainbreak" and "brannoch_downed" are gone: a Momentum loss is a number change only (the cause has its own VFX)
  registerSkillVfx("brannoch_return", returned, "Hạ gục · lá R về tay");
});
