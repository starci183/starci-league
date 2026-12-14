// The shared SWAP / MOVE effect for every hero (docs/VFX.md section 14, owner 2026-12-02): the MOVING hero's card LIFTS off the
// board (grows a little, casts a ground shadow), flies on an arc to its new slot and lands with a small jolt; the OTHER card
// (the one swapped) SLIDES flat across to the mover's old slot, low on the table, never lifted. A hero's own look (shadow, leaf
// trail, smoke...) is only an overlay on this motion: `opts.trail`, called every frame with the mover's point; a hero registers
// it once with registerMoveTrail and the match screen (screens/match-fx.ts) plays every engine unitMoved with it.
// The real board cards are moved when they are found under the board node (the layer's sibling "board"); they are left on
// their new slots (the board's next redraw puts them where the engine has them). Without a board card (an effect played
// elsewhere), ghost copies of the card portraits play the same motion.
import { Graphics, Node, UIOpacity, UITransform } from "cc";
import { image } from "../ui/kit";
import { burst, emit, over, wait } from "./helpers";
import { col } from "./shape";
import { angleOf, ease, mix, type Pt } from "./particles";
import type { Palette } from "./types";

export interface SwapSide {
  hero: string;
  pos: Pt;
}

export interface MoveOpts {
  /** The hero's own overlay, called every frame with the mover's point (lifted), t 0..1 and the lift 0..1. */
  trail?: (at: Pt, t: number, lift: number) => void;
}

const LIFT_SECS = 0.55;
const SLIDE_SECS = 0.45;
const APEX = 120;
const LIFT_SCALE = 1.14;
const GHOST_W = 144;
const GHOST_H = 156;

/** A card being moved: the real board card with the pieces drawn around it (name, HP bar, icons: every board child inside
 * its slot), each with its offset and draw index; or a ghost. */
interface Mover {
  node: Node;
  ghost: boolean;
  op?: UIOpacity;
  index: number;
  parts: { n: Node; dx: number; dy: number; index: number }[];
}

/** The board node: a sibling of the layer (the match screen), else anywhere under the scene (the gallery's direct layer). */
const boardOf = (layer: Node): Node | null => {
  const near = layer.parent?.getChildByName("board");
  if (near) return near;
  let root: Node = layer;
  while (root.parent) root = root.parent;
  const find = (n: Node, depth: number): Node | null => {
    if (n.name === "board") return n;
    if (depth > 6) return null;
    for (const c of n.children) {
      const f = find(c, depth + 1);
      if (f) return f;
    }
    return null;
  };
  return find(root, 0);
};

/** The board card standing on `at` (a child of the board node about the size of a card), or null. */
export const boardCardAt = (layer: Node, at: Pt): Node | null => {
  const board = boardOf(layer);
  if (!board) return null;
  return (
    // Match uses an aim point above the portrait centre. Resolve the actual hero
    // node first so overlays and impact motion follow the card after each redraw.
    board.children.find(n => n.name === "hero-card" && Math.abs(n.position.x - at.x) < 12 && Math.abs(n.position.y - at.y) < 40) ??
    board.children.find((n: Node) => {
      const t = n.getComponent(UITransform);
      return !!t && t.width > 60 && t.width < 200 && Math.abs(n.position.x - at.x) < 6 && Math.abs(n.position.y - at.y) < 6;
    }) ?? null
  );
};

const ghostOf = (layer: Node, hero: string, at: Pt): Mover => {
  const node = new Node("SwapGhost");
  node.layer = layer.layer;
  layer.addChild(node);
  node.setPosition(at.x, at.y);
  image(node, `art/heroes/${hero}/card`, GHOST_W, GHOST_H);
  const op = node.addComponent(UIOpacity);
  op.opacity = 245;
  return { node, ghost: true, op, index: -1, parts: [{ n: node, dx: 0, dy: 0, index: -1 }] };
};

/** Half the size of the box around a slot whose board children move with the card (card, name above, HP bar below). */
const SLOT_HALF = { w: 90, h: 150 };

const moverOf = (layer: Node, hero: string, at: Pt): Mover => {
  const card = boardCardAt(layer, at);
  if (!card?.parent) return ghostOf(layer, hero, at);
  const parts = card.parent.children
    .filter((n) => {
      const t = n.getComponent(UITransform);
      return (!t || (t.width < 2 * SLOT_HALF.w + 20 && t.height < 2 * SLOT_HALF.h + 20)) && Math.abs(n.position.x - at.x) < SLOT_HALF.w && Math.abs(n.position.y - at.y) < SLOT_HALF.h;
    })
    .map((n) => ({ n, dx: n.position.x - at.x, dy: n.position.y - at.y, index: n.getSiblingIndex() }));
  return { node: card, ghost: false, index: card.getSiblingIndex(), parts };
};

const place = (m: Mover, at: Pt, s = 1): void => {
  for (const p of m.parts) {
    if (!p.n.isValid) continue;
    p.n.setPosition(at.x + p.dx * s, at.y + p.dy * s);
    p.n.setScale(s, s, 1);
  }
};

/** Draws a real card (and its pieces) above every other board child, in their own order. */
const raise = (m: Mover): void => {
  if (m.ghost) return;
  [...m.parts].sort((a, b) => a.index - b.index).forEach((p) => p.n.isValid && p.n.parent && p.n.setSiblingIndex(p.n.parent.children.length - 1));
};

/** Ends a move: the real card stays on its new slot (normal size, draw order restored); a ghost fades and is destroyed. */
const settle = async (layer: Node, ms: Mover[]): Promise<void> => {
  ms.forEach((m) => {
    if (m.ghost) return;
    m.parts.forEach((p) => p.n.isValid && p.n.setScale(1, 1, 1));
    [...m.parts].sort((a, b) => a.index - b.index).forEach((p) => p.n.isValid && p.n.setSiblingIndex(p.index));
  });
  const ghosts = ms.filter((m) => m.ghost);
  if (!ghosts.length) return;
  await over(layer, 0.18, (t) => ghosts.forEach((g) => g.op && (g.op.opacity = Math.round(245 * (1 - t)))));
  ghosts.forEach((g) => g.node.isValid && g.node.destroy());
};

/** A soft dark ground shadow under a lifted card, drawn in the card's own parent just below it. */
const groundShadow = (m: Mover, layer: Node): { draw: (at: Pt, lift: number) => void; done: () => void } => {
  const parent = m.ghost ? layer : m.node.parent ?? layer;
  const node = new Node("LiftShadow");
  node.layer = parent.layer;
  parent.addChild(node);
  node.addComponent(UITransform);
  const g = node.addComponent(Graphics);
  node.setSiblingIndex(Math.max(0, Math.min(...m.parts.map((p) => (p.n.isValid ? p.n.getSiblingIndex() : 1e9)))));
  return {
    draw: (at, lift) => {
      g.clear();
      const w = 150 - 50 * lift;
      for (const [k, a] of [[1.25, 0.12], [1, 0.2], [0.75, 0.22]] as const) {
        g.fillColor = col(0x000000, a * (1 - 0.45 * lift));
        g.ellipse(at.x, at.y - 92, (w * k) / 2, (26 * k) / 2);
        g.fill();
      }
    },
    done: () => node.isValid && node.destroy(),
  };
};

/** A landing at a card's foot: light dust thrown sideways in the palette, a small white flash. */
const land = (layer: Node, at: Pt, p: Palette, strength: number): void => {
  void burst(layer, at, 1, { color: [p.core], kind: "glow", life: [0.12, 0.12], size: [40, 140 * strength], alpha: 0.7 });
  void burst(layer, at, Math.round(22 * strength), { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.35, 0.7], size: [8, 2], alpha: 0.85, speed: [60, 260], angle: [0, Math.PI], drag: 1.8, gravity: -80, spread: 40 });
};

/** A short jolt of a real card as it lands (not for ghosts). */
const landJolt = (layer: Node, m: Mover, at: Pt, amp: number): Promise<void> =>
  m.ghost ? Promise.resolve() : over(layer, 0.16, (t) => place(m, { x: at.x, y: at.y - Math.sin(t * Math.PI) * amp * (1 - t) }));

/** The LIFT: the mover rises off `from`, flies on an arc to `to` and lands. */
const liftTo = async (layer: Node, m: Mover, from: Pt, to: Pt, p: Palette, opts: MoveOpts): Promise<void> => {
  raise(m);
  const shadow = groundShadow(m, layer);
  const dir = angleOf(from, to);
  await over(layer, LIFT_SECS, (t) => {
    // rise fast, travel, drop: the lift leads the travel a little
    const lift = Math.sin(Math.min(1, t * 1.15) * Math.PI);
    const ground = mix(from, to, ease.inOut(t));
    const at = { x: ground.x, y: ground.y + lift * APEX };
    place(m, at, 1 + (LIFT_SCALE - 1) * lift);
    shadow.draw(ground, lift);
    if (lift > 0.25) emit(layer, at, { color: [p.core, p.accent], kind: "blade", life: [0.12, 0.2], size: [56, 7], alpha: 0.45 * lift, rotation: dir, stretch: 2.2 });
    opts.trail?.(at, t, lift);
  });
  shadow.done();
  place(m, to);
  land(layer, { x: to.x, y: to.y - 80 }, p, 1);
  await landJolt(layer, m, to, 8);
};

/** The SLIDE: the other card glides flat from `from` to `to`, a streak at its foot. */
const slideTo = async (layer: Node, m: Mover, from: Pt, to: Pt, p: Palette): Promise<void> => {
  const dir = angleOf(from, to);
  await over(layer, SLIDE_SECS, (t) => {
    const q = mix(from, to, ease.inOut(t));
    place(m, q);
    emit(layer, { x: q.x, y: q.y - 92 }, { color: [p.accent, p.main], kind: "blade", life: [0.14, 0.26], size: [64, 8], alpha: 0.5, rotation: dir, stretch: 2.6 });
  });
  place(m, to);
  land(layer, { x: to.x, y: to.y - 80 }, p, 0.4);
};

/**
 * `a` (the hero that moves) LIFTS and flies onto `b`'s slot; `b` SLIDES flat across to `a`'s slot (it starts a beat later, as
 * if pushed). Resolves once both have landed.
 */
export const swapUnits = async (layer: Node, a: SwapSide, b: SwapSide, p: Palette, opts: MoveOpts = {}): Promise<void> => {
  const ma = moverOf(layer, a.hero, a.pos);
  const mb = moverOf(layer, b.hero, b.pos);
  const lifting = liftTo(layer, ma, a.pos, b.pos, p, opts);
  await wait(layer, 0.1);
  await Promise.all([lifting, slideTo(layer, mb, b.pos, a.pos, p)]);
  await settle(layer, [ma, mb]);
};

/** A single hero moving to an empty slot (a dash, a pull): its card lifts and flies there. */
export const moveUnit = async (layer: Node, hero: string, from: Pt, to: Pt, p: Palette, opts: MoveOpts = {}): Promise<void> => {
  const m = moverOf(layer, hero, from);
  await liftTo(layer, m, from, to, p, opts);
  await settle(layer, [m]);
};

/** A hero's own overlay on its moves (Ravessa: shadow wisps peeling off her lifted card), made fresh for each move. */
export type TrailMaker = (layer: Node, p: Palette) => NonNullable<MoveOpts["trail"]>;

const TRAILS = new Map<string, TrailMaker>();

/** Registers the overlay a hero's moves carry (a hero VFX file or variant calls it when installed). */
export const registerMoveTrail = (hero: string, make: TrailMaker): void => {
  TRAILS.set(hero, make);
};

/** The overlay of a hero's move, or undefined (the shared lift alone). */
export const trailOf = (hero: string, layer: Node, p: Palette): MoveOpts["trail"] => TRAILS.get(hero)?.(layer, p);
