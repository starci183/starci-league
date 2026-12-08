// The shared motifs of docs/VFX.md: the same picture for the same rule on every hero, so a player reads the board at a
// glance. A Quick answer always opens with the chain flash ring; a reflected / redirected hit always bends back; a status
// always shows the same mark. Hero files call these, they never redraw their own version.
import type { Node } from "cc";
import { burst, emit, flash, motes, over, ring, shift, sparks, wait } from "./helpers";
import { bolt, canvas, col, impact } from "./kit";
import { angleOf, rand, type Pt } from "./particles";
import { arcPt, DOWN, polar, TAU, UP } from "./shape";
import type { Palette } from "./types";

/** The colours of the chain (Quick) motif: the same gold on every hero, so a Quick is recognisable before its own effect. */
export const CHAIN_GOLD = 0xffd75a;
export const CHAIN_WHITE = 0xfffbe8;

/**
 * THE Quick answer: a gold double ring snaps closed on the caster with four short ticks, then flashes in the hero's hue.
 * 0.25 s; await it, then play the Quick skill's own effect.
 */
export const quickRing = async (layer: Node, at: Pt, p: Palette): Promise<void> => {
  const c = canvas(layer);
  await over(layer, 0.2, (t) => {
    const r = 95 - 45 * t * t;
    c.g.clear();
    for (const [w, hex, a] of [
      [10, CHAIN_GOLD, 0.25],
      [4, CHAIN_GOLD, 0.85],
      [1.6, CHAIN_WHITE, 1],
    ] as const) {
      c.g.lineWidth = w;
      c.g.strokeColor = col(hex, a * Math.min(1, t * 4));
      c.g.circle(at.x, at.y, r);
      c.g.stroke();
      c.g.circle(at.x, at.y, r * 0.78);
      c.g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + TAU / 8 + t * 0.6;
      const p0 = polar(at, a, r + 8);
      const p1 = polar(at, a, r + 22);
      c.g.lineWidth = 3;
      c.g.strokeColor = col(CHAIN_WHITE, 0.9);
      c.g.moveTo(p0.x, p0.y);
      c.g.lineTo(p1.x, p1.y);
      c.g.stroke();
    }
  });
  c.done();
  flash(layer, at, [CHAIN_WHITE], 30, 120, 0.16, 1);
  ring(layer, at, [p.main], 60, 150, 0.22, 0.7);
};

/**
 * THE reflect / redirect: the original hit has landed on `at`; it bends there (a bright chevron facing back) and flies
 * back along a curve to `back` in the reflecting hero's palette. Resolves on contact with `back` (call onBeat then).
 */
export const reflectBack = async (layer: Node, at: Pt, back: Pt, p: Palette, k = 1): Promise<void> => {
  const dir = angleOf(at, back);
  // the chevron: two short strokes meeting at the bend, pointing back toward the attacker
  for (const side of [-1, 1]) {
    const tip = polar(at, dir, 26);
    const tail = polar(at, dir + side * 2.4, 30);
    emit(layer, { x: (tip.x + tail.x) / 2, y: (tip.y + tail.y) / 2 }, { color: [p.core, CHAIN_WHITE], kind: "blade", life: [0.3, 0.3], size: [34, 30], alpha: 1, rotation: angleOf(tail, tip), stretch: 1.6 });
  }
  ring(layer, at, [p.accent], 30, 110, 0.24, 0.9);
  await wait(layer, 0.08);
  const mid = arcPt(at, back, 60, 0.5);
  await bolt(layer, at, mid, p, 0.12, 11 * k);
  await bolt(layer, mid, back, p, 0.16, 11 * k);
  impact(layer, back, p, k, at);
};

/**
 * THE negated / dodged link (Clasp E, Ravessa E, Kaszhra R): the link's caster gets a grey ring that cracks open and falls
 * apart, so the player sees that card did nothing. Played by the caller in place of the negated link's own effect.
 */
export const negated = async (layer: Node, at: Pt): Promise<void> => {
  const c = canvas(layer, false);
  await over(layer, 0.35, (t) => {
    c.g.clear();
    const a = 1 - t;
    c.g.lineWidth = 4;
    c.g.strokeColor = col(0xc8ccd8, 0.9 * a);
    for (let i = 0; i < 4; i++) {
      const a0 = (i * TAU) / 4 + 0.2 + t * 0.4 * (i % 2 ? 1 : -1);
      const r = 70 + 30 * t;
      c.g.moveTo(at.x + Math.cos(a0) * r, at.y + Math.sin(a0) * r);
      c.g.arc(at.x, at.y, r, a0, a0 + TAU / 4 - 0.5, true);
      c.g.stroke();
    }
  });
  c.done();
  motes(layer, at, 10, [0xc8ccd8, 0x8a90a0], [40, 120], { additive: false, gravity: -200 });
};

/** The status marks: one picture per status id, played once over the head when the status lands (persistent icons are the board's job). */
export type StatusMark = "stun" | "silence" | "shred" | "blind" | "lit" | "isolated" | "stealth" | "charm" | "grievous" | "frostmark";

/** Point above a slot's portrait, where marks play. */
const head = (at: Pt): Pt => shift(at, 0, 78);

/**
 * The APPLY moment of a status mark (owner 2026-12-05 "choáng ... vfx choáng là hiệu ứng chung"): a state change gets its VFX before
 * its icon. Marks listed here open with a short apply flash of STATUS_APPLY seconds; match-fx waits that long before the status (its
 * board look and icon) is put on the unit. Shared by every hero.
 */
export const STATUS_APPLY = 0.25;
export const hasApply = (id: string): boolean => id === "stun";

/** Plays the shared mark of a status on a slot. Unknown ids play a neutral glint. Resolves after `secs`. */
export const statusMark = async (layer: Node, at: Pt, id: string, secs = 0.8): Promise<void> => {
  const top = head(at);
  switch (id) {
    case "stun": // the apply moment (a gold star flash and a ring at the head, stars flung out), then three gold stars circling
      flash(layer, top, [0xfff6d0, 0xffd23a], 30, 110, STATUS_APPLY + 0.1, 1);
      ring(layer, top, [0xffd23a, 0xfff2a0], 24, 120, STATUS_APPLY + 0.1, 0.9);
      sparks(layer, top, 8, [0xfff2a0, 0xffd23a, 0xffffff], [120, 220], { life: [0.2, 0.32] });
      await wait(layer, STATUS_APPLY);
      await over(layer, secs, (t) => {
        for (let i = 0; i < 3; i++) {
          const a = t * TAU * 1.6 + (i * TAU) / 3;
          emit(layer, { x: top.x + Math.cos(a) * 34, y: top.y + Math.sin(a) * 10 }, { color: [0xfff2a0, 0xffd23a], kind: "glow", life: [0.12, 0.16], size: [16, 6], alpha: 0.95 });
        }
      });
      return;
    case "silence": { // a grey-violet ring with a slash through it: no casting
      const c = canvas(layer, false);
      await over(layer, secs, (t) => {
        const a = Math.min(1, t * 5) * (1 - Math.max(0, t - 0.7) / 0.3);
        c.g.clear();
        c.g.lineWidth = 5;
        c.g.strokeColor = col(0xb9a8d8, 0.9 * a);
        c.g.circle(top.x, top.y, 22);
        c.g.stroke();
        c.g.moveTo(top.x - 15, top.y - 15);
        c.g.lineTo(top.x + 15, top.y + 15);
        c.g.stroke();
      });
      c.done();
      return;
    }
    case "shred": // armour flakes peel off and fall: amber slivers dropping from the chest
      sparks(layer, shift(at, 0, 20), 10, [0xffc27a, 0xd88a3a, 0xffffff], [60, 160], { angle: [DOWN - 0.9, DOWN + 0.9], gravity: -500, life: [0.4, 0.7], size: [16, 8], align: false, spin: [-8, 8] });
      ring(layer, shift(at, 0, 20), [0xffa040], 70, 30, 0.3, 0.7);
      await wait(layer, secs);
      return;
    case "blind": // a dark veil wraps the eyes
      void burst(layer, top, 10, { color: [0x1a1424, 0x2a2238], kind: "glow", additive: false, life: [0.5, secs], size: [40, 70], alpha: 0.6, speed: [10, 40], spread: 22, drag: 1.5 });
      await wait(layer, secs);
      return;
    case "lit": // a warm lantern mote settles over the head (Noctua)
      flash(layer, top, [0xffd27a], 20, 60, secs, 0.8);
      motes(layer, top, 8, [0xfff0c0, 0xffc860], [20, 60], { life: [0.5, 0.8], gravity: 40 });
      await wait(layer, secs);
      return;
    case "isolated": { // a cold broken ring closes round the slot: no ally can reach it
      const c = canvas(layer);
      await over(layer, secs, (t) => {
        c.g.clear();
        c.g.lineWidth = 3;
        c.g.strokeColor = col(0xcfe0f0, 0.85 * (1 - t * 0.6));
        const r = 120 - 30 * Math.min(1, t * 3);
        for (let i = 0; i < 6; i++) {
          const a0 = (i * TAU) / 6 + 0.12;
          c.g.moveTo(at.x + Math.cos(a0) * r, at.y + Math.sin(a0) * r);
          c.g.arc(at.x, at.y, r, a0, a0 + TAU / 6 - 0.24, true);
          c.g.stroke();
        }
      });
      c.done();
      return;
    }
    case "stealth": // the slot shimmers and fades: a vertical ripple of the hero's light
      for (let i = 0; i < 3; i++) ring(layer, at, [0xdff7e0], 60 + i * 30, 180, 0.4 + i * 0.1, 0.5);
      void burst(layer, at, 16, { color: [0xeaffea, 0xa6d8a0], kind: "dot", life: [0.4, 0.7], size: [6, 1], alpha: 0.8, speed: [20, 60], angle: [UP - 0.3, UP + 0.3], spread: 60 });
      await wait(layer, secs);
      return;
    case "charm": // pink hearts float up
      for (let i = 0; i < 3; i++) {
        const p = shift(top, rand(-30, 30), rand(-10, 10));
        emit(layer, shift(p, -6, 0), { color: [0xff8ac8], kind: "glow", life: [secs, secs], size: [22, 18], alpha: 0.95, speed: [30, 30], angle: [UP, UP] });
        emit(layer, shift(p, 6, 0), { color: [0xff8ac8], kind: "glow", life: [secs, secs], size: [22, 18], alpha: 0.95, speed: [30, 30], angle: [UP, UP] });
        emit(layer, shift(p, 0, -8), { color: [0xffd0ea], kind: "glow", life: [secs, secs], size: [18, 14], alpha: 0.95, speed: [30, 30], angle: [UP, UP] });
      }
      await wait(layer, secs);
      return;
    case "grievous": // a red cross: healing is cut
      for (const a of [0.8, -0.8]) emit(layer, top, { color: [0xff4a4a], kind: "blade", life: [secs, secs], size: [36, 30], alpha: 0.9, rotation: a, stretch: 1.6 });
      await wait(layer, secs);
      return;
    case "frostmark": // frost crystals gather on the slot (Borvik)
      sparks(layer, at, 10, [0xe0f4ff, 0x9fd0ff], [30, 90], { life: [0.5, 0.8], align: false, spin: [-3, 3] });
      ring(layer, at, [0xbfe6ff], 160, 90, 0.4, 0.7);
      await wait(layer, secs);
      return;
    default: // any other status (a hero's own): a neutral white glint over the head
      flash(layer, top, [0xffffff], 20, 50, 0.3, 0.8);
      await wait(layer, secs);
  }
};
