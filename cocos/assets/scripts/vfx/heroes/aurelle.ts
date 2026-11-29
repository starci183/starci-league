// VFX of aurelle, the Light Scholar: white and gold light, a sun-disc staff head (never drawn, only its light), cel rays.
// Ideas per slot (icons in art/aurelle/final/, kit in docs/heroes/aurelle.md):
// basic_aurelle: one thin gold light dart from her to the target; a staff is not drawn, only the dart.
// aurelle_p (Lumen Study): she learns Light, so a small sun glint blinks over her card and motes rise into it (no hit, no target).
// aurelle_q (Light Bind, Quick): a twisting ribbon of light flies to the one targeting her and winds tight around it (the hit),
//   then the Shield hop closes a gold ring around Aurelle herself. Hops decide which part plays.
// aurelle_e (Lucent Orb): a sun orb gathers over her, flies to the one enemy and bursts in a rayed flash (stun is a status mark, not drawn here).
// aurelle_r (Sunbeam): she lifts a big sun, then a pillar of sunlight falls on the one enemy; its width and glow grow with meta.spend.
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { charge, impact, orb, softBeam } from "../kit";
import { canvas, col, polar, TAU, UP } from "../shape";
import { arcPt } from "../shape";
import { angleOf, dist, ease, emit, flash, mix, motes, over, rand, ring, settle, star, wait } from "../helpers";
import type { Hop, Pt, VfxCtx } from "../types";

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** The shield hop: one gold ring closing around the card, a soft flash, no spark. */
const shieldClose = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const p = ctx.palette;
  ring(ctx.layer, at, [p.accent], 190, 70, 0.22, 0.9);
  ring(ctx.layer, at, [p.core], 150, 60, 0.22, 0.7);
  flash(ctx.layer, at, [p.main], 150, 70, 0.26, 0.4);
  await wait(ctx.layer, 0.16);
};

/** The heal hop (kept for completeness): motes rising and a soft aura, no flash. */
const healRise = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const p = ctx.palette;
  flash(ctx.layer, at, [p.main], 60, 130, 0.4, 0.4);
  motes(ctx.layer, { x: at.x, y: at.y - 40 }, 10, [p.core, p.accent], [50, 130], { angle: [UP - 0.3, UP + 0.3], gravity: 60 });
  await wait(ctx.layer, 0.2);
};

/** A cel sun: soft disc and short pointed rays, rotating; rim of accent. */
const sun = (g: ReturnType<typeof canvas>["g"], at: Pt, ctx: VfxCtx, r: number, rot: number, alpha = 1): void => {
  const p = ctx.palette;
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = rot + (i / rays) * TAU;
    const w = 0.13;
    const tip = polar(at, a, r * 1.9);
    const l = polar(at, a - w, r * 1.05);
    const rr = polar(at, a + w, r * 1.05);
    g.fillColor = col(p.main, 0.5 * alpha);
    g.moveTo(l.x, l.y);
    g.lineTo(tip.x, tip.y);
    g.lineTo(rr.x, rr.y);
    g.close();
    g.fill();
  }
  orb(g, at, p, r * 1.3, alpha);
};

/** A twisting double ribbon a -> b drawn up to progress u (0..1), the cel "light band" of Q. */
const ribbon = (g: ReturnType<typeof canvas>["g"], a: Pt, b: Pt, ctx: VfxCtx, u: number, phase: number): void => {
  const p = ctx.palette;
  const n = 18;
  const d = angleOf(a, b);
  const len = dist(a, b);
  for (let k = 0; k < 2; k++) {
    let prev: Pt | undefined;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * u;
      const m = mix(a, b, t);
      const w = Math.sin(t * Math.PI * 5 + phase + k * Math.PI) * 14 * Math.sin(Math.min(1, t * 1.2) * Math.PI);
      const q = { x: m.x - Math.sin(d) * w, y: m.y + Math.cos(d) * w };
      if (prev) {
        const fade = 0.4 + 0.6 * (i / n);
        for (const [lw, c, al] of [[10, p.main, 0.35], [5, p.accent, 0.8], [2, p.core, 1]] as const) {
          g.lineWidth = lw;
          g.strokeColor = col(c, al * fade);
          g.moveTo(prev.x, prev.y);
          g.lineTo(q.x, q.y);
          g.stroke();
        }
      }
      prev = q;
    }
  }
  void len;
};

/** One dart or orb flying from -> to; `r` = head radius. Resolves on contact. */
const flyLight = async (ctx: VfxCtx, from: Pt, to: Pt, secs: number, r: number, bend = 0): Promise<void> => {
  const c = canvas(ctx.layer);
  const p = ctx.palette;
  await over(ctx.layer, secs, (t) => {
    const u = ease.in(t);
    const head = arcPt(from, to, bend, u);
    const tail = arcPt(from, to, bend, Math.max(0, u - 0.25));
    c.g.clear();
    softBeam(c.g, tail, head, p, r * 1.4, 0.7);
    orb(c.g, head, p, r * 2);
    emit(ctx.layer, head, { color: [p.core, p.accent], kind: "dot", life: [0.15, 0.3], size: [5, 1], alpha: 1, speed: [10, 50], angle: [0, TAU], drag: 2 });
  });
  c.done();
};

registerSkillVfx(basicKey("aurelle"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await healRise(ctx, h.to);
    else if (h.kind === "shield") await shieldClose(ctx, h.to);
    else {
      flash(ctx.layer, h.from, [p.core], 20, 60, 0.12, 0.8);
      await flyLight(ctx, h.from, h.to, 0.22, 6);
      impact(ctx.layer, h.to, p, 0.7, h.from);
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("aurelle", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = { x: ctx.from.x, y: ctx.from.y + 40 };
  const c = canvas(ctx.layer);
  void over(ctx.layer, 0.5, (t) => {
    c.g.clear();
    const k = Math.sin(t * Math.PI);
    sun(c.g, at, ctx, 14 + 10 * k, t * 1.5, 0.6 * k);
    if (Math.random() < 0.5) emit(ctx.layer, polar(at, rand(0, TAU), rand(50, 80)), { color: [p.core, p.accent], kind: "dot", life: [0.15, 0.2], size: [6, 2], alpha: 1, speed: [250, 300], angle: [0, 0] });
  }).then(() => c.done());
  star(ctx.layer, at, 34, [p.core, p.accent], 0.3);
  motes(ctx.layer, { x: ctx.from.x, y: ctx.from.y - 40 }, 8, [p.core, p.accent], [40, 110], { angle: [UP - 0.4, UP + 0.4], spread: 40, gravity: 40 });
  await wait(ctx.layer, 0.5);
});

registerSkillVfx(skillKey("aurelle", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "shield") await shieldClose(ctx, h.to);
    else if (h.kind === "heal") await healRise(ctx, h.to);
    else {
      const c = canvas(ctx.layer);
      flash(ctx.layer, h.from, [p.accent], 30, 90, 0.14, 0.7);
      await over(ctx.layer, 0.28, (t) => {
        c.g.clear();
        ribbon(c.g, h.from, h.to, ctx, ease.out(t), t * 14);
      });
      // The band winds tight around the target: two ellipses closing in.
      await over(ctx.layer, 0.14, (t) => {
        c.g.clear();
        ribbon(c.g, h.from, h.to, ctx, 1, 14 + t * 6);
        const r = 62 * (1 - t) + 14;
        for (const [lw, cc, al] of [[8, p.main, 0.4], [3, p.core, 1]] as const) {
          c.g.lineWidth = lw;
          c.g.strokeColor = col(cc, al);
          c.g.ellipse(h.to.x, h.to.y, r, r * 0.55);
          c.g.stroke();
        }
      });
      c.done();
      impact(ctx.layer, h.to, p, 0.9, h.from);
      ctx.onBeat?.(i);
      continue;
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("aurelle", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await healRise(ctx, h.to);
    else if (h.kind === "shield") await shieldClose(ctx, h.to);
    else {
      const top = { x: h.from.x, y: h.from.y + 50 };
      await charge(ctx.layer, top, p, 0.18, 36);
      await flyLight(ctx, top, h.to, 0.3, 14);
      // Bursts chói: rayed flash, two rings, the standard impact.
      flash(ctx.layer, h.to, [p.core], 90, 230, 0.16, 1);
      star(ctx.layer, h.to, 80, [p.core, p.accent], 0.3, rand(0, 1));
      ring(ctx.layer, h.to, [p.accent], 30, 230, 0.34, 0.9);
      impact(ctx.layer, h.to, p, 1.1, top);
    }
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.25);
});

registerSkillVfx(skillKey("aurelle", "r"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const spend = ctx.meta?.spend;
  // 0 at the minimum spend (40), 1 at the maximum (120); unknown spend plays the middle.
  const s = spend === undefined ? 0.5 : Math.max(0, Math.min(1, (spend - 40) / 80));
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await healRise(ctx, h.to);
    else if (h.kind === "shield") await shieldClose(ctx, h.to);
    else {
      // A sun lifted over her, then the pillar falls on the target (width and glow grow with the mana spent).
      const hold = { x: h.from.x, y: h.from.y + 60 };
      const cs = canvas(ctx.layer);
      void over(ctx.layer, 0.3, (t) => {
        cs.g.clear();
        sun(cs.g, hold, ctx, 10 + 22 * t, t * 2, 0.4 + 0.6 * t);
      }).then(() => cs.done());
      await charge(ctx.layer, hold, p, 0.28, 60);
      const top = { x: h.to.x + 40, y: h.to.y + 460 };
      const width = 70 + 70 * s;
      const c = canvas(ctx.layer);
      await over(ctx.layer, 0.22, (t) => {
        c.g.clear();
        softBeam(c.g, top, mix(top, h.to, ease.in(t)), p, width * 0.5 * t + 8, 0.9);
      });
      impact(ctx.layer, h.to, p, ctx.power * (0.85 + 0.3 * s), top);
      flash(ctx.layer, h.to, [p.core], 120, 230, 0.2, 1);
      ring(ctx.layer, h.to, [p.accent], 40, 340, 0.4, 0.9);
      star(ctx.layer, h.to, 100 + 60 * s, [p.core, p.accent], 0.4, 0.4);
      ctx.onBeat?.(i);
      // The pillar holds a moment, then thins away, shedding gold motes.
      await over(ctx.layer, 0.38, (t) => {
        c.g.clear();
        const w = width * (1 - ease.in(t)) + 4;
        softBeam(c.g, top, h.to, p, w, 1 - t * 0.6);
        orb(c.g, h.to, p, 50 + 30 * s, 1 - t);
        if (Math.random() < 0.7) emit(ctx.layer, { x: h.to.x + rand(-w / 3, w / 3), y: h.to.y + rand(-20, 60) }, { color: [p.core, p.accent], kind: "dot", life: [0.3, 0.5], size: [7, 2], alpha: 1, speed: [30, 90], angle: [UP - 0.4, UP + 0.4], drag: 1 });
      });
      c.done();
      continue;
    }
    ctx.onBeat?.(i);
  }
});
