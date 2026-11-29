// VFX of Mordrek, the Gravedigger (docs/heroes/mordrek.md, docs/VFX.md). Icons seen: art/mordrek/final/{p-grave-toll,q-shovel-strike,e-bury,r-last-rites}.png.
// He only ever hits the foe facing him, and every hit burns cards off the top of the foe's deck: the cards drop in from the top
// edge of the board, catch ghost-green fire, and the soul that comes off them flies into his lamp. We draw the trace of the
// shovel (a bright stroke, a ring in the dirt), never the shovel itself, and never a sword.
//   basic_mordrek: P icon (the lamp taking a soul): one short chop on the foe, 1 card burned, a wisp home to the lamp.
//   mordrek_p:     P icon: no foe is hit, the lamp swells, a soul wisp spirals in and a pale ring settles (Grave Toll gains Souls).
//   mordrek_q:     Q icon (Shovel Strike): a heavy overhead stroke, dirt ring, the burned cards (meta.count, 3 default) and a soft
//                  green heal on him (Q heals per Soul).
//   mordrek_e:     E icon (Bury): the shovel driven into the ground, a ghost-green plume rising from the earth, cards burned, then
//                  the Shield (a ring that closes in) on Mordrek. Quick: the caller draws the chain ring, we do not.
//   mordrek_r:     R icon (Last Rites): the cards burn FIRST (5 default, they feed the lamp), then one huge wide crescent chop and a
//                  column of soul light on the foe (the true damage per Soul). Biggest and brightest of the set.
//   mordrek_burn:  the burn that rides every hit, alone (meta.count cards from the top edge to the foe's graveyard, souls to the lamp).
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { charge, impact } from "../kit";
import { canvas, col } from "../shape";
import {
  angleOf, burst, column, dist, DOWN, emit, flash, mix, motes, oppositeOf, over, polar, rand, ring, rise, settle, shift, slashArc, slashLine, smoke, star, tint,
  UP, wait, cardShape, vortex,
} from "../helpers";
import type { Hop, Pt, VfxCtx } from "../types";

const CARD_TOP = 330; // the top edge of the board: where the foe's deck is
const PAPER = 0x8a7a6a; // a card's dirt-brown body (the dust earth tone of the palette)
const lampOf = (ctx: VfxCtx): Pt => shift(ctx.from, -40, 8);

/** The hops of this play: the engine's, else one damage hop on the foe in front (he only hits the opposite slot). */
const hopsOf = (ctx: VfxCtx): Hop[] => {
  if (ctx.hops && ctx.hops.length) return ctx.hops;
  const tos = ctx.to.length ? ctx.to : [oppositeOf(ctx)];
  return tos.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
};

/** A soul wisp leaving `from` and flying into `to` (the lamp): a soft head and a few motes along the way. */
const wisp = (ctx: VfxCtx, from: Pt, to: Pt, secs: number, size = 22): Promise<void> => {
  const p = ctx.palette;
  const c = canvas(ctx.layer);
  const side = rand(-0.25, 0.25) * dist(from, to);
  const d = angleOf(from, to);
  return over(ctx.layer, secs, (t) => {
    const u = t * t;
    const m = mix(from, to, u);
    const b = Math.sin(u * Math.PI) * side;
    const head = { x: m.x - Math.sin(d) * b, y: m.y + Math.cos(d) * b };
    c.g.clear();
    c.g.fillColor = col(p.main, 0.35);
    c.g.circle(head.x, head.y, size * 0.9);
    c.g.fill();
    c.g.fillColor = col(p.accent, 0.8);
    c.g.circle(head.x, head.y, size * 0.5);
    c.g.fill();
    c.g.fillColor = col(p.core, 1);
    c.g.circle(head.x, head.y, size * 0.25);
    c.g.fill();
    emit(ctx.layer, head, { color: [p.accent, p.main], kind: "dot", life: [0.15, 0.3], size: [5, 1], alpha: 0.9, speed: [10, 50], angle: [0, 6.28], drag: 2 });
  }).then(() => {
    c.done();
    flash(ctx.layer, to, [p.core], 20, 60, 0.14, 0.8);
  });
};

/**
 * Cards burned off the foe's deck: `n` cards fall from the top edge toward `at`, catch ghost-green fire, burn out, and each
 * one's soul flies home to the lamp. Runs in the background; the returned promise ends when the last card has gone.
 */
const burnCards = (ctx: VfxCtx, at: Pt, n: number, fall = 0.22): Promise<void> => {
  const p = ctx.palette;
  const shown = Math.max(1, Math.min(6, Math.round(n)));
  const lamp = lampOf(ctx);
  const jobs: Promise<void>[] = [];
  for (let i = 0; i < shown; i++) {
    const spreadX = (i - (shown - 1) / 2) * 26;
    const start = { x: at.x + spreadX * 1.4, y: CARD_TOP };
    const land = { x: at.x + spreadX, y: at.y + 62 };
    const spin = rand(-0.6, 0.6);
    const run = async (): Promise<void> => {
      await wait(ctx.layer, i * 0.05);
      await over(ctx.layer, fall, (t) => {
        const q = mix(start, land, t * t);
        cardShape(ctx.layer, q, 0.2 + spin * t, 22, [PAPER], 0.05, 1, [p.accent]);
      });
      // ignites: the card turns ghost-green and burns away
      const burnT = 0.22;
      void over(ctx.layer, burnT, (t) => {
        const q = shift(land, 0, 10 * t);
        cardShape(ctx.layer, q, 0.2 + spin, 22 * (1 - 0.35 * t), [tint(PAPER, p.main, Math.min(1, t * 2))], 0.05, 1 - t * t, [t < 0.5 ? p.accent : p.core]);
        emit(ctx.layer, shift(q, rand(-8, 8), 6), { color: [p.core, p.accent, p.main], kind: "glow", life: [0.18, 0.3], size: [22, 6], alpha: 0.8, speed: [30, 90], angle: [UP - 0.5, UP + 0.5], gravity: 120 });
      });
      flash(ctx.layer, land, [p.main], 20, 70, 0.22, 0.7);
      motes(ctx.layer, land, 5, [p.accent, p.core, p.main], [40, 140], { gravity: 80, life: [0.25, 0.5] });
      await wait(ctx.layer, burnT * 0.7);
      await wisp(ctx, land, lamp, 0.26, 18);
    };
    jobs.push(run());
  }
  return Promise.all(jobs).then(() => undefined);
};

/** The shovel chop on `at`: a bright stroke coming down, a ring and brown earth at the feet, then the standard impact. */
const chop = async (ctx: VfxCtx, hop: Hop, k: number, wide = false): Promise<void> => {
  const p = ctx.palette;
  const at = hop.to;
  const cols = [p.main, p.accent];
  if (wide) {
    // a huge crescent over the foe, then the dirt ring
    await slashArc(ctx.layer, shift(at, 0, -20), 86 * k * 0.7, UP + 1.15, -2.3, 22, cols, 0.1, 0.3, p.core);
  } else {
    await slashLine(ctx.layer, shift(at, 6, 8), DOWN + 0.4, 96 * Math.sqrt(k), 12 * k, cols, 0.08, 0.22, p.core);
  }
  const foot = shift(at, 0, -26);
  ring(ctx.layer, foot, [p.accent], 16, 100 * k, 0.28, 0.65);
  ring(ctx.layer, foot, p.dust ?? [PAPER], 16, 120 * k, 0.34, 0.45, false);
  smoke(ctx.layer, foot, 3, [PAPER], 20, 40, { alpha: 0.35 });
  motes(ctx.layer, foot, 6, [PAPER], [80, 200], { additive: false, angle: [0.2, Math.PI - 0.2], gravity: -300, life: [0.3, 0.45] });
  impact(ctx.layer, at, p, k, hop.from);
};

/** A soft green heal on `at` (no flash, nothing thrown): souls rising and a pale glow. */
const heal = (ctx: VfxCtx, at: Pt, k = 1): void => {
  const p = ctx.palette;
  flash(ctx.layer, at, [p.main], 70 * k, 130 * k, 0.45, 0.4);
  void rise(ctx.layer, shift(at, 0, -30), 70 * k, 0.4, 36, [p.core, p.accent, p.main]);
};

/** A shield on `at`: one ring of the accent closing in around the card. */
const shield = (ctx: VfxCtx, at: Pt): void => {
  ring(ctx.layer, at, [ctx.palette.accent], 250, 100, 0.3, 0.9);
  flash(ctx.layer, at, [ctx.palette.main], 150, 110, 0.3, 0.3);
};

/**
 * The common play: for every engine hop in order, charge (first only), then land it and call onBeat on that frame. The burn
 * (meta.count cards, else `cards`) starts after the first damage hop and runs in the background.
 */
const play = async (ctx: VfxCtx, o: { cards: number; k: number; wide?: boolean; pre?: () => Promise<void> | void; after?: (hop: Hop) => void }): Promise<void> => {
  const hops = hopsOf(ctx);
  const cards = ctx.meta?.count ?? o.cards;
  let burned = false;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      if (i === 0 && o.pre) await o.pre();
      await chop(ctx, h, o.k, o.wide);
      ctx.onBeat?.(i);
      o.after?.(h);
      if (!burned) {
        burned = true;
        void burnCards(ctx, h.to, cards);
      }
    } else if (h.kind === "heal") {
      heal(ctx, h.to, ctx.power);
      ctx.onBeat?.(i);
    } else {
      shield(ctx, h.to);
      ctx.onBeat?.(i);
    }
  }
  await settle(ctx.layer, 0.4);
};

// ---- basic: one short chop, one card ----
registerSkillVfx(basicKey("mordrek"), async (ctx) => {
  await charge(ctx.layer, lampOf(ctx), ctx.palette, 0.08, 26);
  await play(ctx, { cards: 1, k: 0.8 });
});

// ---- P: Grave Toll, the lamp taking a soul (no foe hit here: the burn rides the hits) ----
registerSkillVfx(skillKey("mordrek", "p"), async (ctx) => {
  const p = ctx.palette;
  const lamp = lampOf(ctx);
  flash(ctx.layer, lamp, [p.deep], 70, 130, 0.5, 0.5, false);
  void vortex(ctx.layer, lamp, 70, 0.24, 60, [p.accent, p.core, p.main]);
  await wait(ctx.layer, 0.22);
  flash(ctx.layer, lamp, [p.core], 30, 90, 0.18, 0.9);
  ring(ctx.layer, lamp, [p.accent], 24, 110, 0.3, 0.8);
  star(ctx.layer, lamp, 26, [p.core], 0.2);
  void burst(ctx.layer, lamp, 8, { color: [p.core, p.accent, p.main], kind: "dot", life: [0.3, 0.55], size: [7, 2], alpha: 1, speed: [30, 90], angle: [UP - 0.6, UP + 0.6], gravity: 40 });
  ctx.onBeat?.(0);
  await settle(ctx.layer, 0.4);
});

// ---- Q: Shovel Strike ----
registerSkillVfx(skillKey("mordrek", "q"), async (ctx) => {
  await play(ctx, {
    cards: 3,
    k: 1,
    pre: () => charge(ctx.layer, lampOf(ctx), ctx.palette, 0.18, 34),
    after: () => heal(ctx, ctx.from, 0.7),
  });
});

// ---- E: Bury ----
registerSkillVfx(skillKey("mordrek", "e"), async (ctx) => {
  const p = ctx.palette;
  await play(ctx, {
    cards: 4,
    k: 1.1,
    pre: () => charge(ctx.layer, lampOf(ctx), p, 0.14, 34),
    after: (h) => {
      // the shovel is in the ground: a ghost-green plume out of the earth, then his shield closes in
      void rise(ctx.layer, shift(h.to, 0, -34), 60, 0.35, 50, [p.core, p.accent, p.main], { speed: [90, 220] });
      flash(ctx.layer, shift(h.to, 0, -20), [p.main], 60, 140, 0.3, 0.5);
      shield(ctx, ctx.from);
    },
  });
});

// ---- R: Last Rites, the cards burn first, then the big chop and a column of soul light ----
registerSkillVfx(skillKey("mordrek", "r"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const first = hops.find((h) => h.kind === "damage") ?? hops[0];
  const cards = ctx.meta?.count ?? 5;
  const lamp = lampOf(ctx);
  // anticipation: the lamp swells while the cards fall and burn (the burn comes before the blow)
  flash(ctx.layer, lamp, [p.deep], 90, 190, 0.55, 0.55, false);
  void vortex(ctx.layer, lamp, 90, 0.3, 70, [p.accent, p.core, p.main]);
  void burnCards(ctx, first.to, cards, 0.2);
  await wait(ctx.layer, 0.34);
  flash(ctx.layer, lamp, [p.core], 50, 190, 0.2, 0.95);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      if (h.kind === "heal") heal(ctx, h.to, ctx.power);
      else shield(ctx, h.to);
      ctx.onBeat?.(i);
      continue;
    }
    void column(ctx.layer, h.to, [p.core, p.accent, p.main], 190, 50, 0.16);
    await chop(ctx, h, ctx.power, true);
    ring(ctx.layer, shift(h.to, 0, -20), [p.core], 30, 240, 0.34, 0.8);
    flash(ctx.layer, h.to, [p.core], 90, 240, 0.22, 0.9);
    star(ctx.layer, h.to, 56, [p.core, p.accent], 0.22);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.5);
});

// ---- the burn alone (meta.count cards) ----
registerSkillVfx(
  "mordrek_burn",
  async (ctx) => {
    const at = hopsOf(ctx)[0].to;
    await burnCards(ctx, at, ctx.meta?.count ?? 1);
    ctx.onBeat?.(0);
  },
  "Đốt bài",
);
