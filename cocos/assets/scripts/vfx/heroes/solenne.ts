// VFX of Solenne, the Dawn Shield: rose-orange dawn light, a rising sun with straight rays (art/solenne/final/*).
// Icons used: basic = a sunlit slash (card sword, drawn as a trace), P p-dawnplate (rays flaring off the breastplate sun),
// Q q-sunrise-bash (a sun disc slamming in, rays bursting at the blow), E e-dawn-riposte (a thrust of light with a star flare
// at its tip, one target: the one answered), R r-daybreak (a column of dawn light with petals of light opening at its foot).
// Kit: Q hits the opposite enemy (1 beat), E strikes the enemy it answers (1 beat) and thickens her armor (a closing ring),
// R hits every enemy (1 beat each, the opposite one hit bigger). Stun marks are drawn by the caller, not here.
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { bolt, canvas, col, impact, orb, softBeam, TAU } from "../kit";
import { angleOf, dist, ease, flash, meleeSlash, mix, motes, over, polar, ring, seg, settle, sparks, star, UP, wait, withNeighbours, emit, laneOf } from "../helpers";
import type { Hop, Pt, VfxCtx } from "../types";

void withNeighbours;

/** The hits of this play: the engine hops, else one damage hop per target (the caster alone when there is none). */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** Straight rays of dawn light flaring from `at`: n thin blades with a pale core, growing then fading (the sun of her shield). */
const sunRays = (ctx: VfxCtx, at: Pt, n: number, len: number, life: number, rot = 0, k = 1): void => {
  const p = ctx.palette;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    const long = i % 2 === 0 ? 1 : 0.62;
    emit(ctx.layer, polar(at, a, len * 0.55 * long), { color: [p.main], kind: "blade", life: [life, life], size: [len * 0.5 * long, 9 * k], alpha: 0.75, rotation: a, stretch: 1.4 });
    emit(ctx.layer, polar(at, a, len * 0.55 * long), { color: [p.core], kind: "blade", life: [life * 0.8, life * 0.8], size: [len * 0.36 * long, 3.5 * k], alpha: 1, rotation: a, stretch: 1.4 });
  }
};

/** The sun disc (soft, no hardware): layered orb with short spokes, drawn into a canvas each frame. */
const sunDisc = (g: ReturnType<typeof canvas>["g"], ctx: VfxCtx, at: Pt, r: number, spin: number, alpha = 1): void => {
  const p = ctx.palette;
  orb(g, at, p, r * 1.5, alpha);
  g.lineWidth = Math.max(1.5, r * 0.1);
  for (let i = 0; i < 8; i++) {
    const a = spin + (i / 8) * TAU;
    g.strokeColor = col(i % 2 ? p.accent : p.core, 0.85 * alpha);
    g.moveTo(at.x + Math.cos(a) * r * 0.45, at.y + Math.sin(a) * r * 0.45);
    g.lineTo(at.x + Math.cos(a) * r * 1.1, at.y + Math.sin(a) * r * 1.1);
    g.stroke();
  }
  g.lineWidth = 2;
  g.strokeColor = col(p.accent, 0.9 * alpha);
  g.circle(at.x, at.y, r * 0.95);
  g.stroke();
};

/** Armor thickening on a slot: a ring of accent light closing onto the card, a rim flash, a few motes settling (shield look). */
const guardRing = (ctx: VfxCtx, at: Pt): void => {
  const p = ctx.palette;
  ring(ctx.layer, at, [p.accent], 240, 110, 0.3, 0.9);
  ring(ctx.layer, at, [p.core], 170, 90, 0.26, 0.6);
  flash(ctx.layer, at, [p.main], 150, 110, 0.32, 0.35);
  motes(ctx.layer, at, 8, [p.core, p.accent], [30, 90], { angle: [0, TAU], life: [0.3, 0.5], size: [6, 1] });
};

// basic_solenne: one short sunlit slash on the target (her sword leaves a trace), ~0.3 s, 1 beat per hop.
registerSkillVfx(basicKey("solenne"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await meleeSlash(ctx.layer, h.to, angleOf(h.from, h.to), [p.main, p.accent], 1, p.core);
    impact(ctx.layer, h.to, p, 0.6, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// solenne_p: Dawnplate. Her breastplate sun flares: rays burst around the card, a thin rim ring settles, light motes rise. No beat.
registerSkillVfx(skillKey("solenne", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  flash(ctx.layer, at, [p.deep], 120, 220, 0.4, 0.4);
  sunRays(ctx, at, 10, 120, 0.4, 0.2, 0.7);
  ring(ctx.layer, at, [p.accent], 80, 200, 0.4, 0.8);
  flash(ctx.layer, at, [p.core], 40, 120, 0.18, 0.9);
  motes(ctx.layer, at, 10, [p.core, p.accent, p.main], [40, 120], { angle: [UP - 0.8, UP + 0.8], life: [0.4, 0.55], size: [7, 1] });
  await wait(ctx.layer, 0.45);
});

// solenne_q: Sunrise Bash. A sun disc rushes to the opposite enemy and slams: rays burst, a ring, sparks thrown back. 1 beat.
registerSkillVfx(skillKey("solenne", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  // anticipation: motes pulled into the caster, a swelling dawn haze
  flash(ctx.layer, ctx.from, [p.deep], 100, 200, 0.2, 0.45);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    emit(ctx.layer, polar(ctx.from, a, 100), { color: [p.accent, p.core], kind: "dot", life: [0.15, 0.15], size: [7, 2], alpha: 1, speed: [660, 660], angle: [a + Math.PI, a + Math.PI] });
  }
  await wait(ctx.layer, 0.15);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const body = canvas(ctx.layer);
    const trail = canvas(ctx.layer);
    const far = dist(h.from, h.to) > 20;
    const dir = angleOf(h.from, h.to);
    await over(ctx.layer, far ? 0.24 : 0.06, (t) => {
      const u = far ? ease.in(t) : 1;
      const at = mix(h.from, h.to, u);
      body.g.clear();
      trail.g.clear();
      softBeam(trail.g, mix(h.from, h.to, Math.max(0, u - 0.3)), at, p, 24, 0.6);
      sunDisc(body.g, ctx, at, 26 + 8 * u, t * 7);
    });
    body.done();
    trail.done();
    // the blow: a rays burst on the target, ring, sparks thrown back
    flash(ctx.layer, h.to, [p.core], 60, 190, 0.18, 1);
    sunRays(ctx, h.to, 12, 150, 0.3, dir, 1);
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

// solenne_e: Dawn Riposte (Quick: the caller already drew the chain ring). A thrust of light flies from her to the enemy it
// answers and ends in a star flare, 1 beat per hit; then her armor thickens: a ring closes onto her card.
registerSkillVfx(skillKey("solenne", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const selfShield = hops.some((h) => h.kind === "shield");
  const enemies = hops.filter((h) => h.kind === "damage" && dist(h.to, ctx.from) > 20);
  // anticipation: a short pull of light on her side
  flash(ctx.layer, ctx.from, [p.accent], 80, 150, 0.14, 0.6);
  await wait(ctx.layer, 0.08);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "shield") {
      guardRing(ctx, h.to);
      ctx.onBeat?.(i);
      continue;
    }
    if (h.kind === "heal") {
      motes(ctx.layer, h.to, 10, [p.core, p.accent], [60, 140], { angle: [UP - 0.4, UP + 0.4], life: [0.4, 0.6], size: [7, 1] });
      ctx.onBeat?.(i);
      continue;
    }
    // thrust: a thin bright line streaks to the target (not a sword, only its trace), star flare at the tip
    const dir = angleOf(h.from, h.to);
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.14, (t) => {
      const u = ease.out(t);
      c.g.clear();
      softBeam(c.g, mix(h.from, h.to, Math.max(0, u - 0.6)), mix(h.from, h.to, u), p, 22 * (1 - t * 0.4));
    });
    c.done();
    seg(ctx.layer, polar(h.to, dir + Math.PI, 70), h.to, 4, [p.core, p.accent], 0.18, 0.95);
    star(ctx.layer, h.to, 62, [p.core, p.accent], 0.26, dir, 4);
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  void enemies;
  // her own armor: the ring closes (when the engine reported a shield hop it already did)
  if (!selfShield) guardRing(ctx, ctx.from);
  await settle(ctx.layer, 0.3);
});

// solenne_r: Daybreak. Dawn gathers on her card, then a column of light falls on every enemy, one beat each in engine
// order, opening a flower of light petals at its foot; the opposite enemy (the one stunned long) gets the biggest one.
registerSkillVfx(skillKey("solenne", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const hops = hopsOf(ctx);
  const lane = laneOf(ctx, ctx.from);
  // anticipation (<= 0.3 s): a sunrise swelling on her card
  flash(ctx.layer, ctx.from, [p.deep], 120, 260, 0.3, 0.5);
  sunRays(ctx, ctx.from, 12, 140, 0.3, 0.1, 1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    emit(ctx.layer, polar(ctx.from, a, 130), { color: [p.accent, p.core], kind: "dot", life: [0.22, 0.22], size: [8, 2], alpha: 1, speed: [590, 590], angle: [a + Math.PI, a + Math.PI] });
  }
  await wait(ctx.layer, 0.28);
  flash(ctx.layer, ctx.from, [p.core], 70, 190, 0.14, 1);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const main = laneOf(ctx, h.to) === lane;
    const w = (main ? 62 : 44) * (k / 1.6) * 1.0;
    const top = { x: h.to.x, y: h.to.y + 330 };
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.14, (t) => {
      const u = ease.out(t);
      c.g.clear();
      softBeam(c.g, top, mix(top, h.to, u), p, w);
    });
    // the column holds a beat as the petals open
    flash(ctx.layer, h.to, [p.core], 70, 230, 0.2, 1);
    ring(ctx.layer, h.to, [p.accent], 40, main ? 250 : 190, 0.34, 0.9);
    for (let j = 0; j < (main ? 9 : 6); j++) {
      const a = UP + (j - (main ? 4 : 2.5)) * 0.28;
      emit(ctx.layer, polar(h.to, a, 26), { color: [p.core, p.accent, p.main], kind: "blade", life: [0.34, 0.46], size: [(main ? 70 : 52) * (0.7 + (j % 2) * 0.3), 14], alpha: 0.95, rotation: a, speed: [80, 190], angle: [a, a], drag: 2.2, stretch: 1.4 });
    }
    sunRays(ctx, h.to, main ? 12 : 8, main ? 160 : 120, 0.3, 0.3 * i, 1);
    impact(ctx.layer, h.to, p, main ? 1.4 : 1, top);
    ctx.onBeat?.(i);
    c.done();
  }
  void bolt;
  void sparks;
  await settle(ctx.layer, 0.3);
});
