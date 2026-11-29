// VFX of seluna, the Starhealer (docs/heroes/seluna.md). Clean anime light: pale violet stars with a near-white core, gold sparkle.
// Icons: Q = art/seluna/final/q-falling-star.png (an eight-point star with a violet comet tail), E = e-life-exchange.png (two hands,
// a ribbon of gold petals passing between them), R = r-constellation-wish.png (a big star over a sky of smaller stars, a wide
// pillar of light), P = p-starlight-grace.png (a faceted eight-point star with a ring of light around it). No staff is drawn.
//
// basic_seluna: a small star bolt from her to the enemy facing her, one hit, ~0.35 s (thin, not the comet of Q).
// seluna_p: Holy Light moment. A twinkle star and rising gold motes over Seluna; when the engine reports a bonus hit (hops with
//   damage) a small star falls on that target and it is that beat. Light, no flash on her.
// seluna_q: Falling Star. A comet star drops from above onto the one enemy (damage beat), then a gold wisp flies from the target
//   back to Seluna (her self heal: heal visuals only, no impact).
// seluna_e: Life Exchange (Quick; the caller draws the chain ring). A ribbon of petals and small stars flows from Seluna to the
//   ally being targeted (the HP she pays), then a soft heal blooms on the ally. One beat.
// seluna_r: Constellation Wish. A big star appears above her allies, thin star lines reach down to each ally, then a wide pillar of
//   light falls on every ally in engine order, each a heal beat (soft bloom and rising motes, no impact).
import { aura, canvas, charge, col, impact, orb, polar, seeded, softBeam, TAU, UP } from "../kit";
import { angleOf, burst, dist, ease, emit, flash, mainOf, mix, over, rand, rise, settle, shift, star, wait } from "../helpers";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Gfx = ReturnType<typeof canvas>["g"];

/** A filled eight-point star (long points up/down/left/right, short on the diagonals) of outer radius r turned by rot. */
const starPoly = (g: Gfx, at: Pt, r: number, rot: number, c: ReturnType<typeof col>, inner = 0.42): void => {
  g.fillColor = c;
  for (let i = 0; i < 16; i++) {
    const rr = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.62 : r * inner;
    const p = polar(at, rot + (i * TAU) / 16, rr);
    if (i === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  }
  g.close();
  g.fill();
};

/** The cel body of a star: deep, main, core layers, a thin accent rim. Drawn on a normal-blend canvas. */
const starBody = (g: Gfx, at: Pt, r: number, rot: number, p: Palette, a = 1): void => {
  starPoly(g, at, r, rot, col(p.deep, 0.95 * a));
  starPoly(g, at, r * 0.86, rot, col(p.main, a));
  starPoly(g, at, r * 0.5, rot, col(p.core, a), 0.45);
  g.lineWidth = 1.5;
  g.strokeColor = col(p.accent, 0.9 * a);
  for (let i = 0; i < 16; i += 4) {
    const t = polar(at, rot + (i * TAU) / 16, r * 0.98);
    g.moveTo(at.x, at.y);
    g.lineTo(t.x, t.y);
  }
  g.stroke();
};

const hopsOf = (ctx: VfxCtx, kind: Hop["kind"], defaults: Pt[]): Hop[] =>
  ctx.hops ?? defaults.map((to) => ({ from: ctx.from, to, kind }));

/** A star dropping from the upper right onto `at` with a comet tail; resolves on contact (call impact right after). */
const fallStar = async (ctx: VfxCtx, at: Pt, secs: number, size: number): Promise<void> => {
  const p = ctx.palette;
  const start = { x: at.x + 130, y: at.y + 300 };
  const glow = canvas(ctx.layer);
  const solid = canvas(ctx.layer, false);
  await over(ctx.layer, secs, (t) => {
    const u = t * t;
    const head = mix(start, at, u);
    const tail = mix(start, at, Math.max(0, u - 0.4));
    glow.g.clear();
    solid.g.clear();
    softBeam(glow.g, tail, head, p, size * 1.4, 0.75);
    orb(glow.g, head, p, size * 1.7, 0.8);
    starBody(solid.g, head, size, t * 5, p);
    emit(ctx.layer, head, { color: [p.accent, p.main], kind: "dot", life: [0.2, 0.4], size: [6, 1], alpha: 0.9, speed: [10, 60], angle: [0, TAU], drag: 2 });
  });
  glow.done();
  solid.done();
};

/** A gold wisp carrying a small star, a -> b along a bowed curve; resolves on arrival. */
const wisp = async (ctx: VfxCtx, a: Pt, b: Pt, secs: number, bend: number): Promise<void> => {
  const p = ctx.palette;
  const d = angleOf(a, b);
  const at = (u: number): Pt => {
    const m = mix(a, b, u);
    const o = bend * 4 * u * (1 - u);
    return { x: m.x - Math.sin(d) * o, y: m.y + Math.cos(d) * o };
  };
  const glow = canvas(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    const u = ease.inOut(t);
    const head = at(u);
    glow.g.clear();
    softBeam(glow.g, at(Math.max(0, u - 0.25)), head, p, 14, 0.6);
    orb(glow.g, head, p, 16);
    emit(ctx.layer, head, { color: [p.accent, p.core], kind: "dot", life: [0.2, 0.4], size: [6, 1], alpha: 0.9, speed: [10, 50], angle: [0, TAU], drag: 2 });
  });
  glow.done();
};

/** Heal look: a soft bloom and gold motes rising. No flash, no sparks thrown back. */
const healBloom = (ctx: VfxCtx, at: Pt, k = 1): void => {
  aura(ctx.layer, at, ctx.palette, k);
  void rise(ctx.layer, shift(at, 0, -20), 60 * k, 0.45, 30, [ctx.palette.core, ctx.palette.accent, ctx.palette.main]);
};

// ---- basic ----
registerSkillVfx(basicKey("seluna"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx, "damage", [mainOf(ctx)]);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    emit(ctx.layer, h.from, { color: [p.main], kind: "glow", life: [0.12, 0.12], size: [40, 80], alpha: 0.6 });
    const glow = canvas(ctx.layer);
    const solid = canvas(ctx.layer, false);
    await over(ctx.layer, 0.2, (t) => {
      const u = ease.inOut(t);
      const head = mix(h.from, h.to, u);
      const tail = mix(h.from, h.to, Math.max(0, u - 0.3));
      glow.g.clear();
      solid.g.clear();
      softBeam(glow.g, tail, head, p, 12, 0.6);
      orb(glow.g, head, p, 14, 0.8);
      starBody(solid.g, head, 9, t * 8, p);
    });
    glow.done();
    solid.done();
    impact(ctx.layer, h.to, p, 0.7, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- P ----
registerSkillVfx(skillKey("seluna", "p"), async (ctx) => {
  const p = ctx.palette;
  const top = shift(ctx.from, 0, 30);
  star(ctx.layer, top, 44, [p.core, p.accent], 0.4, 0.2);
  flash(ctx.layer, top, [p.main], 40, 120, 0.4, 0.35);
  void rise(ctx.layer, shift(ctx.from, 0, -20), 70, 0.4, 28, [p.core, p.accent, p.main]);
  const hops = (ctx.hops ?? []).filter((h) => h.kind === "damage");
  if (!hops.length) {
    await wait(ctx.layer, 0.35);
    return;
  }
  await wait(ctx.layer, 0.12);
  for (let i = 0; i < hops.length; i++) {
    await fallStar(ctx, hops[i].to, 0.2, 9);
    impact(ctx.layer, hops[i].to, p, 0.6, hops[i].from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- Q ----
registerSkillVfx(skillKey("seluna", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx, "damage", ctx.to.length ? [ctx.to[0]] : []);
  void charge(ctx.layer, ctx.from, p, 0.15, 36);
  await wait(ctx.layer, 0.15);
  let healed = false;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "damage") {
      await fallStar(ctx, h.to, 0.3, 17);
      impact(ctx.layer, h.to, p, 1, h.from);
      star(ctx.layer, h.to, 50, [p.core, p.accent], 0.3, 0.3);
      ctx.onBeat?.(i);
      continue;
    }
    healed = true;
    const src = hops.find((x) => x.kind === "damage")?.to ?? h.from;
    if (dist(src, h.to) > 20) await wisp(ctx, src, h.to, 0.25, 40);
    healBloom(ctx, h.to, 0.8);
    ctx.onBeat?.(i);
  }
  if (!healed && hops.length) {
    // The engine did not list her self heal as a hop: show it without a beat.
    await wisp(ctx, hops[0].to, ctx.from, 0.25, 40);
    healBloom(ctx, ctx.from, 0.8);
  }
  await settle(ctx.layer, 0.2);
});

// ---- E ----
registerSkillVfx(skillKey("seluna", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx, "heal", ctx.to.length ? [ctx.to[0]] : []);
  const ally = hops[0]?.to ?? mainOf(ctx);
  const rnd = seeded(ally.x * 3 + ally.y);
  void charge(ctx.layer, ctx.from, p, 0.12, 34);
  await wait(ctx.layer, 0.12);
  // The ribbon: two bowed strands of petals and tiny stars flow from her to the ally; the HP she pays.
  const glow = canvas(ctx.layer);
  const petals = Array.from({ length: 12 }, () => ({ lane: rnd() * 2 - 1, off: rnd(), spin: rnd() * TAU }));
  const d = angleOf(ctx.from, ally);
  const at = (u: number, lane: number): Pt => {
    const m = mix(ctx.from, ally, u);
    const o = (60 + lane * 30) * Math.sin(u * Math.PI) * Math.sin(u * 5 + lane);
    return { x: m.x - Math.sin(d) * o, y: m.y + Math.cos(d) * o };
  };
  await over(ctx.layer, 0.35, (t) => {
    glow.g.clear();
    const head = ease.inOut(t);
    for (const lane of [-0.8, 0.8]) {
      let prev = at(0, lane);
      for (let k = 1; k <= 14; k++) {
        const u = (k / 14) * head;
        const q = at(u, lane);
        const w = 7 * Math.sin((k / 14) * Math.PI) + 1.5;
        softBeam(glow.g, prev, q, p, w * 1.8, 0.55);
        prev = q;
      }
    }
    for (const pt of petals) {
      const u = Math.min(head, ((t * 1.6 + pt.off) % 1) * head);
      const q = at(u, pt.lane);
      orb(glow.g, q, p, 7, 0.9);
    }
  });
  glow.done();
  healBloom(ctx, ally, 1);
  star(ctx.layer, shift(ally, 0, 30), 34, [p.core, p.accent], 0.3, 0.2);
  ctx.onBeat?.(0);
  await settle(ctx.layer, 0.2);
});

// ---- R ----
registerSkillVfx(skillKey("seluna", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx, "heal", ctx.to.length ? ctx.to : [ctx.from]);
  const n = hops.length;
  const cx = hops.reduce((s, h) => s + h.to.x, 0) / Math.max(1, n);
  const sky = { x: cx, y: Math.min(330, Math.max(...hops.map((h) => h.to.y)) + 300) };
  await charge(ctx.layer, ctx.from, p, 0.25, 70);

  const grow = 0.25;
  const step = 0.14;
  const total = grow + n * step + 0.3;
  const glow = canvas(ctx.layer);
  const solid = canvas(ctx.layer, false);
  let prog = 0;
  const lit: { at: Pt; t0: number }[] = [];
  const secs = (u: number): number => u * total;
  void over(ctx.layer, total, (t) => {
    prog = t;
    glow.g.clear();
    solid.g.clear();
    const s = secs(t);
    const born = Math.min(1, s / grow);
    const fade = Math.min(1, (total - s) / 0.3);
    const size = 46 * k * ease.inOut(born) * fade;
    // star lines from the sky star down to each ally (a constellation), growing in
    for (const h of hops) {
      const head = mix(sky, shift(h.to, 0, 70), born);
      softBeam(glow.g, sky, head, p, 8, 0.7 * fade);
      orb(glow.g, shift(h.to, 0, 70), p, 14 * born * fade, 0.8);
    }
    // pillars of light on allies already healed
    for (const l of lit) {
      const age = Math.min(1, (s - l.t0 * total) / 0.4);
      if (age < 0) continue;
      const a = (1 - age) * fade;
      const top = shift(l.at, 0, 260);
      softBeam(glow.g, top, l.at, p, 58 * (1 - 0.3 * age), 0.85 * a);
    }
    orb(glow.g, sky, p, size * 2.4, fade);
    starBody(solid.g, sky, size, 0.15 * Math.sin(t * 6), p, fade);
  }).then(() => {
    glow.done();
    solid.done();
  });
  await wait(ctx.layer, grow);
  flash(ctx.layer, sky, [p.core], 60, 220, 0.25, 0.7);
  for (let i = 0; i < n; i++) {
    const h = hops[i];
    lit.push({ at: h.to, t0: prog });
    healBloom(ctx, h.to, 1.2);
    void burst(ctx.layer, shift(h.to, 0, 80), 6, { color: [p.accent, p.core], kind: "dot", life: [0.4, 0.7], size: [7, 2], alpha: 1, speed: [30, 120], angle: [UP - 0.8, UP + 0.8], drag: 1.2, gravity: -60, spread: 30 });
    ctx.onBeat?.(i);
    await wait(ctx.layer, step);
  }
  await wait(ctx.layer, 0.2 + rand(0, 0));
});
