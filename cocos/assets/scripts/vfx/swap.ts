// The shared SWAP / MOVE effect (a swap, a pull): the active hero LEAPS on an arc (its ground shadow shrinking, light
// afterimages behind) and lands on the other slot (soft ring of light, dust); the other hero SLIDES across to the leaper's
// slot (a streak at its feet). Ghost copies of the two card portraits ride on top of the slots, so it reads even while the
// real cards still sit below. Every hero's move uses this, tinted by its palette.
import { Node, UIOpacity } from "cc";
import { image } from "../ui/kit";
import { burst, emit, over, wait } from "./helpers";
import { angleOf, ease, mix, type Pt } from "./particles";
import type { Palette } from "./types";

export interface SwapSide {
  hero: string;
  pos: Pt;
}

const SECS = 0.5;
const APEX = 150;
const GHOST_W = 144;
const GHOST_H = 156;

const ghostOf = (layer: Node, hero: string, at: Pt): { node: Node; op: UIOpacity } => {
  const node = new Node("SwapGhost");
  node.layer = layer.layer;
  layer.addChild(node);
  node.setPosition(at.x, at.y);
  image(node, `art/heroes/${hero}/card`, GHOST_W, GHOST_H);
  const op = node.addComponent(UIOpacity);
  op.opacity = 245;
  return { node, op };
};

/** A landing at `at`: a white flash, a ring of the palette, light dust thrown sideways. */
const land = (layer: Node, at: Pt, p: Palette, strength: number): void => {
  void burst(layer, at, 1, { color: [p.core], kind: "glow", life: [0.14, 0.14], size: [40, 160 * strength], alpha: 0.9 });
  void burst(layer, at, 1, { color: [p.accent], kind: "ring", life: [0.36, 0.36], size: [30, 240 * strength], alpha: 0.85 });
  void burst(layer, at, Math.round(26 * strength), { color: p.dust ?? [p.accent, p.main, 0xffffff], kind: "dot", life: [0.4, 0.8], size: [9, 2], alpha: 0.85, speed: [60, 280], angle: [0, Math.PI], drag: 1.8, gravity: -80, spread: 40 });
};

/**
 * `a` (the active hero) leaps on an arc onto `b`'s slot; `b` slides across to `a`'s slot. Resolves once both have
 * arrived (the landing dust keeps running); the ghosts fade and are destroyed.
 */
export const swapUnits = async (layer: Node, a: SwapSide, b: SwapSide, p: Palette): Promise<void> => {
  const ga = ghostOf(layer, a.hero, a.pos);
  const gb = ghostOf(layer, b.hero, b.pos);
  const dir = angleOf(a.pos, b.pos);
  void burst(layer, { x: b.pos.x, y: b.pos.y - 60 }, 8, { color: p.dust ?? [p.accent], kind: "dot", life: [0.2, 0.4], size: [8, 2], alpha: 0.8, speed: [30, 120], drag: 2, spread: 24 });
  await over(layer, SECS, (t) => {
    const e = ease.inOut(t);
    const lift = Math.sin(t * Math.PI) * APEX;
    const ground = mix(a.pos, b.pos, e);
    ga.node.setPosition(ground.x, ground.y + lift);
    const s = 1 + 0.18 * Math.sin(t * Math.PI);
    ga.node.setScale(s, s, 1);
    // the ground shadow shrinks and fades as the leaper rises
    emit(layer, { x: ground.x, y: ground.y - 80 }, { color: [0x000000], kind: "glow", additive: false, life: [0.05, 0.07], size: [110 - 40 * Math.sin(t * Math.PI), 100], alpha: 0.45 - 0.25 * Math.sin(t * Math.PI) });
    emit(layer, { x: ground.x, y: ground.y + lift }, { color: [p.core, p.accent], kind: "blade", life: [0.14, 0.24], size: [60, 8], alpha: 0.7, rotation: dir, stretch: 2.2 });
    const q = mix(b.pos, a.pos, e);
    gb.node.setPosition(q.x, q.y);
    emit(layer, { x: q.x, y: q.y - 76 }, { color: [p.accent, p.main], kind: "blade", life: [0.16, 0.3], size: [70, 10], alpha: 0.6, rotation: angleOf(b.pos, a.pos), stretch: 2.6 });
  });
  ga.node.setScale(1, 1, 1);
  land(layer, { x: b.pos.x, y: b.pos.y - 70 }, p, 1.1);
  land(layer, { x: a.pos.x, y: a.pos.y - 70 }, p, 0.5);
  await wait(layer, 0.12);
  await over(layer, 0.2, (t) => {
    ga.op.opacity = Math.round(245 * (1 - t));
    gb.op.opacity = Math.round(245 * (1 - t));
  });
  ga.node.destroy();
  gb.node.destroy();
};

/** A single unit moving lane (a pull into an empty slot): it slides with a streak, then lands. */
export const moveUnit = async (layer: Node, hero: string, from: Pt, to: Pt, p: Palette): Promise<void> => {
  const g = ghostOf(layer, hero, from);
  await over(layer, 0.35, (t) => {
    const q = mix(from, to, ease.inOut(t));
    g.node.setPosition(q.x, q.y);
    emit(layer, { x: q.x, y: q.y - 76 }, { color: [p.accent, p.main], kind: "blade", life: [0.16, 0.3], size: [70, 10], alpha: 0.6, rotation: angleOf(from, to), stretch: 2.6 });
  });
  land(layer, { x: to.x, y: to.y - 70 }, p, 0.7);
  await over(layer, 0.18, (t) => {
    g.op.opacity = Math.round(245 * (1 - t));
  });
  g.node.destroy();
};
