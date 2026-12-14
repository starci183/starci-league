// The centre stage of a chain of 2+ links (owner lock 2026-12-10, .claude/concepts/ui/match-ux-lock.md sections 2b, 4.5, 5;
// reference art/ui/match-v3/match.js state c4 v=4). When such a chain starts resolving the board dims, the link cards fly
// out of the chain column and fan out on the left; then each link, in resolve order, flies to the centre big and either
// resolves (a ring in its side's colour, then its own VFX plays on the board) or fizzles (the status icon that stopped it
// flies from its caster into the card, the card splits in two, a red NGẮT seal, a light shake). Spent cards rest in the
// done stack on the right with a ✓ or ✕ mark. No banner, no caption: reasons live in the log only (show, don't tell).
// A chain of one link never comes here: it resolves on the board as before (lock 4.4).
import { Color, Graphics, Mask, Node, tween } from "cc";
import { box, image, rect, text } from "../ui/kit";
import { BACK_RATIO, drawShortCard, type CardFace } from "../ui/card";
import { flash, ring } from "../vfx/helpers";
import { cue } from "../vfx/card-cues";
import type { Pt } from "../vfx/particles";

/** One link as the stage shows it. `seq` is its place in the resolve order (0 = resolves first). */
export type StageLink = {
  seq: number;
  /** Its link number on the chain (1 = the bottom link). */
  n: number;
  /** Ours (blue) or theirs (red). */
  ours: boolean;
  face: CardFace;
  /** Who played it: the hero's portrait (round) for skills and attacks, the player's avatar (rounded square) for spells. */
  chip: { path: string; round: boolean } | null;
  /** Set when the link did nothing: the status icon that stopped it (null: no icon, e.g. negated) and where its caster stands. */
  fizzle: { icon: string | null; from: Pt | null } | null;
  /** Where the card starts: its row in the chain column. */
  from: Pt;
  /** The units this link is about (its caster and targets): raised above the dim while it plays. */
  uids: string[];
};

export type StageDeps = {
  /** The stage layer: above the board, under the VFX layer. */
  layer: Node;
  /** The VFX layer (particles of the ring and the flare). */
  fx: Node;
  /** Nodes shaken a little when a link breaks. */
  shake: Node[];
  /** The centre of the board (where a link shows big); in `single` mode, where the lone fizzling card shows. */
  centre: Pt;
  /**
   * A chain of ONE link that fizzled (lock 4.4 + owner 2026-12-10): no dim, no fan; the same fizzle pieces, smaller, at
   * `centre` (beside the chain column), then the card folds away.
   */
  single?: boolean;
  /** Told which units the playing link is about (null: none), so the screen raises their cards above the dim. */
  onFocus?: (uids: string[] | null) => void;
};

/** Timings of the reference (match.js c4 v=4): T0 to fan out, D per link, BIG the card width in the centre. */
const T0 = 0.6;
const D = 0.85;
const BIG = 270;
const CARD_RATIO = BACK_RATIO;
const DIM = 0.62;
/** How dark the board stays while a resolved link's own VFX plays on it. */
const BLUE = 0x4a8fe8;
const RED = 0xe0565b;

type Place = { x: number; y: number; w: number; r: number };
const ez = (u: number): number => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
const mix = (a: Place, b: Place, u: number): Place => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), w: lerp(a.w, b.w, u), r: lerp(a.r, b.r, u) });

/** Runs fn(u), u 0..1, every frame for `secs` seconds (plain time: the stage keeps the reference's timings). */
const animate = (secs: number, fn: (u: number) => void): Promise<void> =>
  new Promise((resolve) => {
    const clock = { u: 0 };
    tween(clock)
      .to(secs, { u: 1 }, { onUpdate: () => fn(clock.u) })
      .call(() => {
        fn(1);
        resolve();
      })
      .start();
  });

/** A ✓ (ok) or ✕ mark drawn with lines (no font needed), `size` across. */
const mark = (parent: Node, ok: boolean, size: number): Node => {
  // at 42% from the card's top, as in the reference
  const node = rect(parent, size, size, 0, BIG * CARD_RATIO * 0.08, ok ? new Color(29, 90, 44, 255) : new Color(90, 16, 16, 255), ok ? new Color(111, 208, 138, 255) : new Color(255, 90, 74, 255), size / 2, size * 0.065);
  const g = box("glyph", node, size, size).addComponent(Graphics);
  g.lineWidth = size * 0.11;
  g.lineCap = Graphics.LineCap.ROUND;
  g.strokeColor = ok ? new Color(201, 255, 211, 255) : new Color(255, 196, 188, 255);
  const s = size * 0.22;
  if (ok) {
    g.moveTo(-s, 0);
    g.lineTo(-s * 0.3, -s * 0.7);
    g.lineTo(s * 1.05, s * 0.75);
  } else {
    g.moveTo(-s, -s);
    g.lineTo(s, s);
    g.moveTo(-s, s);
    g.lineTo(s, -s);
  }
  g.stroke();
  return node;
};

/** The link number badge (side colour) on a card's top-left corner and who played it on the bottom-right. */
const decorate = (card: Node, link: StageLink, w: number, h: number): void => {
  const badge = rect(card, 60, 60, -w / 2 - 8, h / 2 + 8, link.ours ? new Color(74, 143, 232, 255) : new Color(224, 86, 91, 255), new Color(255, 231, 168, 255), 30, 4);
  text(badge, String(link.n), 0, 1, { size: 38, num: true });
  if (!link.chip || link.face.hero) return;
  const d = 74;
  const frame = rect(card, d + 8, d + 8, w / 2 - d / 2 - 2, -h / 2 + d / 2 + 2, new Color(11, 20, 38, 255), link.ours ? new Color(74, 143, 232, 255) : new Color(224, 86, 91, 255), link.chip.round ? (d + 8) / 2 : 14, 4);
  const clip = box("chip-clip", frame, d, d);
  clip.addComponent(Mask).type = link.chip.round ? Mask.Type.GRAPHICS_ELLIPSE : Mask.Type.GRAPHICS_RECT;
  image(clip, link.chip.path, d, d);
};

/** A stage card: the card face at BIG width with its badge and chip; placed and scaled by `put`. */
const stageCard = (parent: Node, link: StageLink): Node => {
  const node = box(`link-${link.n}`, parent, BIG, BIG * CARD_RATIO);
  drawShortCard(node, link.face, BIG);
  decorate(node, link, BIG, BIG * CARD_RATIO);
  return node;
};

const put = (node: Node, p: Place): void => {
  node.setPosition(p.x, p.y);
  const k = p.w / BIG;
  node.setScale(k, k, 1);
  node.angle = p.r;
};

// Both masks share the same jagged edge. Coordinates follow the painted
// diagonal fracture, with the seam reaching both ends of the actual card.
const half = (parent: Node, link: StageLink, side: -1 | 1): Node => {
  const w = BIG, h = BIG*CARD_RATIO;
  const holder = box("half",parent,w,h);
  const clip = box("half-clip",holder,w,h);
  clip.addComponent(Mask).type=Mask.Type.GRAPHICS_STENCIL;
  const g=clip.getComponent(Graphics)!;
  g.clear();
  g.moveTo(side*w/2,-h/2);
  for(const [x,y] of [[-.32,-.5],[-.17,-.21],[-.22,-.23],[-.04,-.02],[-.07,.045],[.095,.13],[.08,.21],[.33,.5]]){
    g.lineTo(x*w,y*h);
  }
  g.lineTo(side*w/2,h/2);
  g.close();
  g.fill();
  const inner=box("inner",clip,w,h);
  drawShortCard(inner,link.face,BIG);
  box("grey",inner,w,h).addComponent(Graphics);
  return holder;
};

/** Greys a half by `a` (0..1): a Graphics fill ignores UIOpacity, so the shade is redrawn with its alpha. */
const greyHalf = (part: Node, a: number): void => {
  const g = part.children[0]?.children[0]?.getChildByName("grey")?.getComponent(Graphics);
  if (!g) return;
  const w = BIG;
  const h = BIG * CARD_RATIO;
  g.clear();
  g.fillColor = new Color(7, 4, 12, Math.round(a * 255));
  g.rect(-w / 2, -h / 2, w, h);
  g.fill();
};

/** The red NGẮT seal (the one-word verdict the lock allows on the board). */
const seal = (parent: Node, at: Pt): Node => {
  const node = box("seal", parent, 260, 90, at.x, at.y);
  rect(node, 220, 76, 0, 0, new Color(160, 28, 24, 255), new Color(255, 210, 122, 255), 14, 4);
  text(node, "NGẮT", 0, 2, { size: 44, title: true, color: new Color(255, 255, 255, 255), width: 220 });
  node.angle = 12;
  node.active = false;
  return node;
};

/**
 * Builds the stage for the links of one resolving chain (in resolve order). `onLink(seq)` is awaited by the VFX player before
 * the effect of link `seq` plays: the stage first plays every link up to it (a fizzled link has no effect of its own, so it
 * plays here only). `onLink(null)` plays what is left and takes the stage down.
 */
export const chainStage = (deps: StageDeps, links: StageLink[]): { onLink: (seq: number | null) => Promise<void>; lift: Node } => {
  const { layer, fx, centre } = deps;
  const single = !!deps.single;
  const SMALL = 170;
  const root = box("chain-stage", layer, 1920, 1080);
  // the dim is redrawn with its alpha (a Graphics fill ignores UIOpacity here)
  const dim = box("dim", root, 1920, 1080).addComponent(Graphics);
  const setDim = (a: number): void => {
    dim.clear();
    dim.fillColor = new Color(4, 2, 12, Math.round(a * 255));
    dim.rect(-960, -540, 1920, 1080);
    dim.fill();
  };
  setDim(0);
  /** Hero cards and status icons the screen raises above the dim (it fills this on every redraw while the stage is up). */
  const lift = box("lift", root, 1920, 1080);
  // Never hide lift. It owns real hero cards and status slots during a redraw.
  const fan = box("fan", root, 1920, 1080);
  let dimNow = 0;
  const dimTo = (a: number, secs: number): Promise<void> => {
    if (single) return Promise.resolve();
    const from = dimNow;
    dimNow = a;
    return animate(secs, (u) => setDim(lerp(from, a, ez(u))));
  };
  const count = links.length;
  const step = Math.min(140, 560 / Math.max(1, count - 1));
  const WAIT = (i: number): Place => ({ x: centre.x - 600 + i * step, y: centre.y - 30 + i * 6, w: 140, r: 10 - i * 3 });
  const DONE = (k: number): Place => (single ? { x: centre.x, y: centre.y, w: 130, r: -4 } : { x: centre.x + 380 + k * 26, y: centre.y - 10 - k * 14, w: 118, r: -(4 + k * 2) });
  const CENT: Place = single ? { x: centre.x, y: centre.y, w: SMALL, r: 0 } : { x: centre.x, y: centre.y + 20, w: BIG, r: 0 };
  /** Size of the verdict pieces (seal, flare) against the stage's big card. */
  const K = CENT.w / BIG;
  const MARK = 46 / (DONE(0).w / BIG);
  const cards = links.map((l) => stageCard(fan, l));
  // the waiting fan: the first to resolve sits rightmost, nearest the centre; a lone card starts in its chain row
  const waitOf = (seq: number): Place => (single ? { x: links[seq].from.x, y: links[seq].from.y, w: 50, r: 0 } : WAIT(count - 1 - seq));
  let started: Promise<void> | null = null;
  let next = 0;
  let unmarked: { node: Node; ok: boolean } | null = null;
  let busy: Promise<void> = Promise.resolve();
  let ended = false;

  const start = async (): Promise<void> => {
    links.forEach((l, i) => put(cards[i], { x: l.from.x, y: l.from.y, w: 50, r: 0 }));
    if (single) return;
    await Promise.all([
      dimTo(DIM, T0),
      animate(T0, (t) =>
        links.forEach((l, i) => {
          const u = ez((t * T0 - (count - 1 - i) * 0.08) / (T0 * 0.8));
          put(cards[i], mix({ x: l.from.x, y: l.from.y, w: 50, r: 0 }, waitOf(i), u));
        }),
      ),
    ]);
  };

  const shakeAt = (u: number): void => {
    for (const n of deps.shake) if (n.isValid) n.setPosition(u >= 1 ? 0 : Math.sin(u * 30) * 6, u >= 1 ? 0 : Math.cos(u * 26) * 4);
  };

  const flushMark = (): void => {
    if (unmarked && unmarked.node.isValid) mark(unmarked.node, unmarked.ok, MARK);
    unmarked = null;
  };

  /** A link that resolves: flies to the centre, its side's ring, then rests in the done stack while its VFX plays on the board. */
  const resolveOne = async (i: number): Promise<void> => {
    const card = cards[i];
    const l = links[i];
    card.setSiblingIndex(fan.children.length - 1);
    if (dimNow < DIM) void dimTo(DIM, 0.25);
    await animate(0.22 * D, (u) => put(card, mix(waitOf(i), CENT, ez(u))));
    const p = { x: CENT.x, y: CENT.y };
    flash(fx, p, [0xfff6d0, 0xffe7a8], 120, 360, 0.35, 0.6);
    ring(fx, p, [l.ours ? BLUE : RED], 200, 420, 0.6, 0.9);
    await new Promise((r) => setTimeout(r, 0.5 * D * 1000));
    await Promise.all([animate(0.28 * D, (u) => put(card, mix(CENT, DONE(i), ez(u)))), dimTo(0, 0.28 * D)]);
    fan.active = false;
    unmarked = { node: card, ok: true };
    // The entire board is visible until the next link.
    deps.onFocus?.(l.uids);
  };

  /** A link that fizzles: the cause icon flies in, the card cracks in two, NGẮT, a light shake, then ✕ in the done stack. */
  const fizzleOne = async (i: number): Promise<void> => {
    const card = cards[i];
    const l = links[i];
    const why = l.fizzle;
    card.setSiblingIndex(fan.children.length - 1);
    if (dimNow < DIM) void dimTo(DIM, 0.25);
    // the caster the cause icon leaves from stays bright
    deps.onFocus?.(l.uids.slice(0, 1));
    let icon: Node | null = null;
    let halves: Node | null = null;
    let parts: Node[] = [];
    let stamp: Node | null = null;
    const from = why?.from ?? null;
    const trail = box("tear-light", fan, BIG, BIG*CARD_RATIO, CENT.x, CENT.y);
    trail.setScale(K,K,1);
    const crack = cue(trail,"fracture"), flare = cue(trail,"flare");
    const paper = cue(trail,"paper"), ash = cue(trail,"ash");
    await animate(1.32, (u) => {
      const p = u < 0.22 ? mix(waitOf(i), CENT, ez(u / 0.22)) : u < 0.72 ? CENT : mix(CENT, DONE(i), ez((u - 0.72) / 0.28));
      // the cause: the status icon flies from the caster into the card just before it cracks
      if (why?.icon && from && u > 0.14 && u < 0.34) {
        icon ??= image(fan, why.icon, 54, 54);
        const f = ez((u - 0.14) / 0.16);
        icon.setPosition(lerp(from.x, p.x, f), lerp(from.y, p.y, f));
        icon.setScale(1 + f * 0.6, 1 + f * 0.6, 1);
      } else if (icon && u >= 0.34) {
        icon.destroy();
        icon = null;
      }
      if (u <= 0.22) {
        put(card, p);
        return;
      }
      if (!halves) {
        card.active = false;
        halves = box("split", fan, BIG, BIG * CARD_RATIO);
        parts = [
          half(halves, l, -1),
          half(halves, l, 1),
        ];
        trail.setSiblingIndex(fan.children.length-1);
        stamp = seal(fan, { x: CENT.x, y: CENT.y + 3 * K });
      }
      put(halves, p);
      const sp = ez((u - 0.47) / 0.24);
      const light = ez((u-.35)/.095)*(1-ez((u-.48)/.2));
      crack(0,0,448,light,0,26);
      flare(0,0,238,light*.76);
      paper(0,-sp*106,245+sp*188,sp*(1-ez((u-.68)/.18)),0,-14*sp);
      ash(0,sp*78,304+sp*225,sp*.68*(1-ez((u-.67)/.25)));
      parts.forEach((part, k) => {
        const sg = k ? 1 : -1;
        part.setPosition(sg * 88 * sp, -sg * 32 * sp);
        part.angle = -sg * 16 * sp;
        greyHalf(part, 0.94 * ez((u - 0.22) / 0.14));
      });
      if (u > 0.44 && u < 0.56) shakeAt((u - 0.44) / 0.12);
      else if (u >= 0.56) shakeAt(1);
      if (stamp) {
        const sk = ez((u - 0.56) / 0.08);
        stamp.active = u > 0.56 && u < 0.84;
        const s = (2.2 - 1.2 * sk) * Math.max(K, 0.75);
        stamp.setScale(s, s, 1);
      }
    });
    (stamp as Node | null)?.destroy();
    trail.destroy();
    shakeAt(1);
    const split = halves as Node | null;
    if (split) mark(split, false, MARK);
  };

  const playUpTo = async (seq: number | null): Promise<void> => {
    if (ended) return;
    started ??= start();
    await started;
    const last = seq === null ? count - 1 : Math.min(seq, count - 1);
    while (next <= last) {
      const i = next++;
      fan.active = true;
      flushMark();
      deps.onFocus?.(null);
      if (links[i].fizzle) await fizzleOne(i);
      else await resolveOne(i);
    }
    if (seq !== null || ended) return;
    ended = true;
    flushMark();
    deps.onFocus?.(null);
    if (!fan.active) {
      if (root.isValid) root.destroy();
      return;
    }
    await new Promise((r) => setTimeout(r, 350));
    // the spent cards fold away while the board comes back
    const rest = root.children.filter((c) => c.name !== "dim" && c.name !== "lift").map((c) => ({ c, k: c.scale.x }));
    const from = dimNow;
    await animate(0.35, (u) => {
      setDim(lerp(from, 0, u));
      for (const { c, k } of rest) if (c.isValid) c.setScale(k * (1 - ez(u)), k * (1 - ez(u)), 1);
    });
    shakeAt(1);
    if (root.isValid) root.destroy();
  };

  // calls are chained: two groups of one link never start the same link twice
  const onLink = (seq: number | null): Promise<void> => {
    busy = busy.then(() => playUpTo(seq)).catch((err) => console.warn("[stage]", err));
    return busy;
  };
  return { onLink, lift };
};
