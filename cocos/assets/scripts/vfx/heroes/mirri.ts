// VFX of mirri, the Looking-Glass Witch (docs/VFX.md, docs/heroes/mirri.md). Violet glass: soft cel ovals and rings with a
// near-white core. Mirri has paws and a hand mirror, no weapon: the effects are marks left by her palm, claws and mirror.
//
// basic_mirri  (icon: q-hex-palm) a small violet orb flicks from her paw, a pawprint star glints where it lands.
// mirri_p      (icon: passive-mirror) Afterimage. Mirror oval blinks open on Mirri and a glass shard flies back out at the
//              released target (hop 0 = the extra hit). With no hop it only shows the Mirror storing: motes pulled in.
// mirri_q      (icon: q-hex-palm) Hex Palm: a hex ring (the ring around the palm) travels to the foe and closes on it. One poke
//              per hop, any enemy.
// mirri_e      (icon: e-mirror-feast) Mirror Feast: three trailing violet claw streaks slash the opposite foe, then the violet
//              wisps stream back and the heal hop swells softly on Mirri (rising motes, no flash).
// mirri_r      (icon: r-copycat) Copycat, intro only: Mirri's mirror opens on the opposite foe, its reflection streams across to
//              her in three ribbons and a ring closes on her. The copied skill is then played by the caller under the owner's
//              key, so this effect calls no onBeat (playSkill reports any beat left).
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { bolt, canvas, charge, col, impact, orb, softBeam, TAU, UP } from "../kit";
import { bent, clamp, dist, ease, emit, flash, lerp, mainOf, motes, oppositeOf, over, polar, ring, sparks, star, targetsOf, wait } from "../helpers";
import { angleOf, mix } from "../particles";
import { polyline } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Layer = VfxCtx["layer"];

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? targetsOf(ctx).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A ring of light (core thread, accent body, main haze) that grows or closes from r0 to r1 with two orbiting wisps. */
const sigil = (layer: Layer, at: Pt, p: Palette, r0: number, r1: number, secs: number): Promise<void> => {
  const c = canvas(layer);
  return over(layer, secs, (t) => {
    const r = lerp(r0, r1, ease.out(t));
    const fade = 1 - t * t * 0.7;
    c.g.clear();
    for (const [w, k, a] of [
      [9, p.main, 0.2],
      [4, p.accent, 0.75],
      [1.6, p.core, 1],
    ] as const) {
      c.g.lineWidth = w;
      c.g.strokeColor = col(k, a * fade);
      c.g.circle(at.x, at.y, r);
      c.g.stroke();
    }
    for (let j = 0; j < 2; j++) {
      const a0 = t * 5 + j * Math.PI;
      const pts: Pt[] = [];
      for (let n = 0; n <= 8; n++) pts.push(polar(at, a0 + n * 0.1, r * 1.12));
      polyline(c.g, pts, 2, col(p.core, 0.8 * fade));
    }
  }).then(() => c.done());
};

/** The hand mirror's oval: dark glass, a swirl inside, a thin bright rim. Opens, holds, fades over `secs`. */
const mirrorOval = (layer: Layer, at: Pt, p: Palette, k: number, secs: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return over(layer, secs, (t) => {
    const s = ease.out(Math.min(1, t / 0.45));
    const fade = t < 0.7 ? 1 : (1 - t) / 0.3;
    const rx = 30 * k * s;
    const ry = 44 * k * s;
    body.g.clear();
    light.g.clear();
    body.g.fillColor = col(p.deep, 0.85 * fade);
    body.g.ellipse(at.x, at.y, rx, ry);
    body.g.fill();
    body.g.fillColor = col(p.main, 0.35 * fade);
    body.g.ellipse(at.x, at.y, rx * 0.78, ry * 0.78);
    body.g.fill();
    for (let j = 0; j < 2; j++) {
      const pts: Pt[] = [];
      for (let n = 0; n <= 18; n++) {
        const u = n / 18;
        const a = t * 4 + u * 3.2 + j * Math.PI;
        pts.push({ x: at.x + Math.cos(a) * u * rx * 0.75, y: at.y + Math.sin(a) * u * ry * 0.75 });
      }
      polyline(light.g, pts, 2, col(p.accent, 0.7 * fade));
    }
    for (const [w, c, a] of [
      [8, p.main, 0.22],
      [3.5, p.accent, 0.85],
      [1.5, p.core, 1],
    ] as const) {
      light.g.lineWidth = w;
      light.g.strokeColor = col(c, a * fade);
      light.g.ellipse(at.x, at.y, rx, ry);
      light.g.stroke();
    }
    light.g.fillColor = col(p.core, 0.25 * fade);
    light.g.ellipse(at.x - rx * 0.3, at.y + ry * 0.35, rx * 0.18, ry * 0.3);
    light.g.fill();
  }).then(() => {
    body.done();
    light.done();
  });
};

/** A heal or shield hop: soft rising motes and a gentle glow, or a ring closing on the card. No flash, no thrown sparks. */
const soften = (layer: Layer, h: Hop, p: Palette): void => {
  if (h.kind === "shield") {
    ring(layer, h.to, [p.accent], 150, 60, 0.35, 0.9);
    flash(layer, h.to, [p.main], 70, 130, 0.35, 0.4);
    return;
  }
  flash(layer, h.to, [p.main], 60, 140, 0.45, 0.4);
  motes(layer, h.to, 12, [p.core, p.accent, p.main], [40, 120], { angle: [UP - 0.5, UP + 0.5], spread: 50, gravity: 90, life: [0.4, 0.7] });
};

// ---- basic ----
registerSkillVfx(basicKey("mirri"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      soften(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    if (dist(h.from, h.to) > 20) await bolt(ctx.layer, h.from, h.to, p, 0.2, 7);
    flash(ctx.layer, h.to, [p.core], 30, 90, 0.14);
    star(ctx.layer, h.to, 22, [p.core, p.accent], 0.16, 0.4);
    sparks(ctx.layer, h.to, 5, [p.core, p.accent, p.main], [140, 320], { angle: [angleOf(h.to, h.from) - 1, angleOf(h.to, h.from) + 1], size: [14, 4] });
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.1);
}, "Đánh thường");

// ---- P: Afterimage ----
registerSkillVfx(skillKey("mirri", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = { x: ctx.from.x, y: ctx.from.y + 20 };
  const hits = ctx.hops?.filter((h) => h.kind === "damage") ?? [];
  if (!hits.length) {
    void mirrorOval(ctx.layer, at, p, 0.8, 0.5);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      emit(ctx.layer, polar(at, a, 90), { color: [p.core, p.accent], kind: "dot", life: [0.3, 0.3], size: [7, 2], alpha: 1, speed: [300, 300], angle: [a + Math.PI, a + Math.PI] });
    }
    await wait(ctx.layer, 0.4);
    return;
  }
  const hop = hits[0];
  const idx = ctx.hops?.indexOf(hop) ?? 0;
  void mirrorOval(ctx.layer, at, p, 0.8, 0.4);
  await wait(ctx.layer, 0.2);
  flash(ctx.layer, at, [p.core], 40, 110, 0.14);
  await bolt(ctx.layer, at, hop.to, p, 0.22, 9, 0.12);
  impact(ctx.layer, hop.to, p, 0.9, at);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.3;
    emit(ctx.layer, hop.to, { color: [p.core, p.accent], kind: "blade", life: [0.3, 0.3], size: [20, 4], alpha: 1, rotation: a, speed: [40, 90], angle: [a, a], align: true, stretch: 2 });
  }
  ctx.onBeat?.(idx);
  for (let i = 0; i < (ctx.hops?.length ?? 0); i++) if (i !== idx) ctx.onBeat?.(i);
}, "Nội tại");

// ---- Q: Hex Palm ----
registerSkillVfx(skillKey("mirri", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.15, 40);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      soften(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    // the ring of the palm flies over, spinning with its head orb
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.22, (t) => {
      const u = ease.inOut(t);
      const head = mix(h.from, h.to, u);
      const tail = mix(h.from, h.to, Math.max(0, u - 0.25));
      c.g.clear();
      softBeam(c.g, tail, head, p, 18, 0.5);
      orb(c.g, head, p, 12);
      for (const [w, k, a] of [
        [4, p.accent, 0.8],
        [1.6, p.core, 1],
      ] as const) {
        c.g.lineWidth = w;
        c.g.strokeColor = col(k, a);
        c.g.circle(head.x, head.y, 22);
        c.g.stroke();
      }
    });
    c.done();
    void sigil(ctx.layer, h.to, p, 80, 16, 0.2);
    await wait(ctx.layer, 0.1);
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.12);
}, "Hex Palm (Q)");

// ---- E: Mirror Feast ----
registerSkillVfx(skillKey("mirri", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.12, 40);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") {
      soften(ctx.layer, h, p);
      ctx.onBeat?.(i);
      continue;
    }
    const dir = angleOf(h.from, h.to);
    const lean = dir + 0.5;
    // three claw streaks, laid side by side across the blow, the middle one longest
    await Promise.all(
      [-1, 0, 1].map((k) => {
        const origin = polar(h.to, dir + UP, k * 18);
        return over(ctx.layer, 0.1, (t) => {
          const len = (k === 0 ? 96 : 76) * ease.out(t);
          const a = polar(origin, lean + Math.PI, 46);
          const b = polar(a, lean, len);
          emit(ctx.layer, mix(a, b, 0.5), { color: [p.main, p.accent], kind: "blade", life: [0.2, 0.2], size: [len * 2.4, 12], alpha: 0.9, rotation: lean, stretch: 0.5 });
          emit(ctx.layer, mix(a, b, 0.5), { color: [p.core], kind: "blade", life: [0.14, 0.14], size: [len * 2.2, 4], alpha: 1, rotation: lean, stretch: 0.5 });
        });
      }),
    );
    impact(ctx.layer, h.to, p, 1.1, h.from);
    ctx.onBeat?.(i);
    // the feast: violet wisps pour from the foe back to Mirri (background)
    const back = bent(h.to, h.from, 40);
    void over(ctx.layer, 0.3, (t) => {
      const q = back(ease.in(t));
      emit(ctx.layer, q, { color: [p.core, p.accent, p.main], kind: "dot", life: [0.15, 0.25], size: [8, 2], alpha: 1, speed: [10, 50], angle: [0, TAU], drag: 2 });
    });
    await wait(ctx.layer, 0.12);
  }
  await wait(ctx.layer, 0.1);
}, "Mirror Feast (E)");

// ---- R: Copycat (intro only) ----
registerSkillVfx(skillKey("mirri", "r"), async (ctx) => {
  const p = ctx.palette;
  const foe = ctx.to[0] ?? oppositeOf(ctx) ?? mainOf(ctx);
  const me = ctx.from;
  const k = ctx.power / 1.3;
  await Promise.all([charge(ctx.layer, me, p, 0.2, 45 * k), mirrorOval(ctx.layer, foe, p, 1.3 * k, 0.75)]);
  flash(ctx.layer, foe, [p.core], 50, 150 * k, 0.18);
  // three ribbons of reflection run from the mirror to Mirri
  const paths = [-60, 0, 60].map((h) => bent(foe, me, h));
  const c = canvas(ctx.layer);
  await over(ctx.layer, 0.3, (t) => {
    c.g.clear();
    paths.forEach((path, j) => {
      const u = clamp(t * 1.3 - j * 0.1, 0, 1);
      if (u <= 0) return;
      const head = path(ease.inOut(u));
      const tail = path(ease.inOut(Math.max(0, u - 0.3)));
      const mid = path(ease.inOut(Math.max(0, u - 0.15)));
      softBeam(c.g, tail, mid, p, 10 * k, 0.6);
      softBeam(c.g, mid, head, p, 14 * k, 0.9);
      orb(c.g, head, p, 6 * k);
    });
  });
  c.done();
  ring(ctx.layer, me, [p.accent], 190 * k, 50 * k, 0.28, 0.9);
  flash(ctx.layer, me, [p.core], 50, 150 * k, 0.2);
  void sigil(ctx.layer, me, p, 100 * k, 40 * k, 0.28);
  star(ctx.layer, me, 34 * k, [p.core, p.accent], 0.25, 0.3);
  motes(ctx.layer, me, 12, [p.core, p.accent, p.main], [60, 200], { life: [0.3, 0.5] });
  await wait(ctx.layer, 0.15);
}, "Copycat (R)");
