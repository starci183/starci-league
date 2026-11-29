// Ravessa, the Emerald Blade: twin-dagger assassin. Emerald and silver, clean anime cel light (docs/VFX.md). Only traces and the
// things her spells make are drawn (thrown Dagger cards, lotus petals); never her kunai held in hand.
//
// basic_ravessa   (card art: sitting pose, big kunai) a quick cross cut on the facing enemy, nothing flies: melee, ~0.3 s.
// ravessa_p       (icon p-fallen-blades: blades falling) one Dagger drops spinning from above into her slot and stays as a glint.
// ravessa_q       (icon q-blade-toss) one thrown Dagger in a spinning arc to ANY enemy, one hit; then a new Dagger drops in.
// ravessa_e       (icon e-shadow-step) the swap is drawn by the caller; here: a mist of shadow, a streak to the new facing enemy,
//                 an X cut, one hit. No target (empty lane) = only the mist. Quick answer needs no extra shape.
// ravessa_r       (icon r-emerald-lotus) a lotus of petals blooms around her, then a spinning petal flies to each chosen enemy in
//                 engine order (up to 3), one hit each; the one facing her gets a bigger bloom (it takes 150%).
// ravessa_dagger  the Dagger card (hidden skill): the same thrown Dagger as Q, one hit, nothing gained.
import type { Graphics, Node } from "cc";
import { emit, burst, flash, meleeSlash, motes, over, ring, settle, slashLine, sparks, wait, angleOf, dist, ease, mix, rand, polar, TAU, UP } from "../helpers";
import { canvas, charge, col, impact, orb, softBeam } from "../kit";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { arcPt } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

/** The hops the engine reported, or one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A small cel kunai-shaped trace (tip forward) at `at`, pointing at `ang`: dark body, main face, near-white core line. */
const blade = (body: Graphics, light: Graphics, at: Pt, ang: number, len: number, wid: number, p: Palette, alpha = 1): void => {
  const d = { x: Math.cos(ang), y: Math.sin(ang) };
  const n = { x: -d.y, y: d.x };
  const quad = (g: Graphics, s: number, c: number, a: number): void => {
    g.fillColor = col(c, a * alpha);
    g.moveTo(at.x + d.x * len * s, at.y + d.y * len * s);
    g.lineTo(at.x - d.x * len * 0.1 * s + n.x * wid * s, at.y - d.y * len * 0.1 * s + n.y * wid * s);
    g.lineTo(at.x - d.x * len * 0.7 * s, at.y - d.y * len * 0.7 * s);
    g.lineTo(at.x - d.x * len * 0.1 * s - n.x * wid * s, at.y - d.y * len * 0.1 * s - n.y * wid * s);
    g.close();
    g.fill();
  };
  quad(body, 1.12, p.deep, 0.95);
  quad(body, 0.92, p.main, 1);
  quad(light, 0.55, p.core, 0.9);
};

/** A Dagger flying a -> b in `secs`: a spinning blade, a soft tail, motes. Resolves on contact. */
const throwBlade = async (layer: Node, a: Pt, b: Pt, p: Palette, secs: number, size: number, bend: number, spin = 2): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  await over(layer, secs, (t) => {
    const u = ease.inOut(t);
    const head = arcPt(a, b, bend, u);
    const tail = arcPt(a, b, bend, Math.max(0, u - 0.3));
    body.g.clear();
    light.g.clear();
    softBeam(light.g, tail, head, p, size * 0.6, 0.6);
    blade(body.g, light.g, head, angleOf(a, b) + u * TAU * spin, size * 1.6, size * 0.55, p);
    emit(layer, head, { color: [p.accent, p.main], kind: "dot", life: [0.15, 0.3], size: [4, 1], alpha: 0.9, speed: [10, 50], angle: [0, TAU], drag: 2 });
  });
  body.done();
  light.done();
};

/** A new Dagger drops into the slot of `at` from above: a spinning blade, a ring closing around it, a glint left behind. */
const dropBlade = async (layer: Node, at: Pt, p: Palette, secs: number): Promise<void> => {
  const top = { x: at.x + 26, y: at.y + 150 };
  const rest = { x: at.x + 8, y: at.y + 6 };
  const body = canvas(layer, false);
  const light = canvas(layer);
  await over(layer, secs, (t) => {
    const u = ease.out(t);
    const head = mix(top, rest, u);
    body.g.clear();
    light.g.clear();
    softBeam(light.g, mix(top, rest, Math.max(0, u - 0.35)), head, p, 14, 0.5);
    blade(body.g, light.g, head, -UP + Math.sin(t * 5) * 0.5 + (1 - u) * 3, 28, 8, p, 1 - Math.max(0, t - 0.8) * 5);
  });
  body.done();
  light.done();
  ring(layer, at, [p.accent], 130, 34, 0.24, 0.8);
  flash(layer, rest, [p.core], 20, 70, 0.16, 0.9);
  motes(layer, rest, 6, [p.core, p.accent, p.main], [40, 120], { angle: [UP - 0.8, UP + 0.8], life: [0.25, 0.45], size: [6, 1] });
};

/** A cross cut (two crossed streaks) over a target with a white flash where they meet. */
const crossCut = async (layer: Node, at: Pt, dir: number, p: Palette, len = 74): Promise<void> => {
  const cols = [p.main, p.accent];
  void slashLine(layer, at, dir + 0.75, len, 9, cols, 0.07, 0.24, p.core);
  await wait(layer, 0.06);
  await slashLine(layer, at, dir - 0.75 + Math.PI, len, 9, cols, 0.07, 0.24, p.core);
  flash(layer, at, [p.core], 24, 90, 0.14, 0.9);
};

/** One thrown Dagger to a target: tiny gather at the caster, the throw, impact, the beat. */
const daggerHit = async (ctx: VfxCtx, i: number, h: Hop, secs: number): Promise<void> => {
  const p = ctx.palette;
  const flip = i % 2 === 0 ? 1 : -1;
  await throwBlade(ctx.layer, h.from, h.to, p, secs, 12 * Math.min(1.2, ctx.power), 0.12 * flip);
  impact(ctx.layer, h.to, p, 0.9, h.from);
  ctx.onBeat?.(i);
};

registerSkillVfx(basicKey("ravessa"), async (ctx) => {
  const p = ctx.palette;
  const hs = hopsOf(ctx);
  for (let i = 0; i < hs.length; i++) {
    const h = hs[i];
    const dir = angleOf(h.from, h.to);
    sparks(ctx.layer, polar(h.to, dir + Math.PI, 60), 3, [p.accent, p.main], [80, 180], { angle: [dir - 0.3, dir + 0.3], life: [0.1, 0.18], size: [18, 4] });
    await meleeSlash(ctx.layer, h.to, dir, [p.main, p.accent], 2, p.core);
    flash(ctx.layer, h.to, [p.main], 24, 80, 0.16, 0.7);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.25);
});

registerSkillVfx(skillKey("ravessa", "p"), async (ctx) => {
  await dropBlade(ctx.layer, ctx.from, ctx.palette, 0.3);
  await settle(ctx.layer, 0.2);
}, "Nội tại (Dao rơi)");

registerSkillVfx(skillKey("ravessa", "q"), async (ctx) => {
  const p = ctx.palette;
  const hs = hopsOf(ctx);
  void charge(ctx.layer, ctx.from, p, 0.12, 36);
  await wait(ctx.layer, 0.12);
  for (let i = 0; i < hs.length; i++) await daggerHit(ctx, i, hs[i], 0.26);
  // the Dagger she gains from Q drops into her slot in the background (only when she is the caster)
  if (ctx.meta?.owner === undefined || ctx.meta.owner === "ravessa") void dropBlade(ctx.layer, ctx.from, p, 0.26);
  await settle(ctx.layer, 0.2);
});

registerSkillVfx(skillKey("ravessa", "e"), async (ctx) => {
  const p = ctx.palette;
  const hs = hopsOf(ctx);
  // a mist of shadow where she stood: cel smoke (normal blend), deep and main
  void burst(ctx.layer, ctx.from, 8, { color: [p.deep, p.main], kind: "glow", additive: false, life: [0.3, 0.5], size: [50, 90], alpha: 0.5, speed: [20, 90], drag: 2, spread: 24 });
  flash(ctx.layer, ctx.from, [p.main], 40, 130, 0.22, 0.6);
  await wait(ctx.layer, 0.1);
  for (let i = 0; i < hs.length; i++) {
    const h = hs[i];
    const dir = angleOf(h.from, h.to);
    if (dist(h.from, h.to) > 30) {
      const body = canvas(ctx.layer);
      await over(ctx.layer, 0.12, (t) => {
        const u = ease.out(t);
        body.g.clear();
        softBeam(body.g, mix(h.from, h.to, Math.max(0, u - 0.4)), mix(h.from, h.to, u), p, 16, 0.8);
      });
      body.done();
    }
    await crossCut(ctx.layer, h.to, dir, p);
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

/** A lotus petal: a curved leaf-shaped crescent with a near-white edge, tail trailing behind its head. */
const petalFly = async (layer: Node, a: Pt, b: Pt, p: Palette, secs: number, size: number, bend: number): Promise<void> => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  await over(layer, secs, (t) => {
    const u = ease.inOut(t);
    body.g.clear();
    light.g.clear();
    const pts: Pt[] = [];
    for (let k = 0; k <= 8; k++) pts.push(arcPt(a, b, bend, Math.max(0, u - 0.32) + ((u - Math.max(0, u - 0.32)) * k) / 8));
    // body: widest in the middle of the crescent, sharp at both ends
    const n = pts.length;
    const left: Pt[] = [];
    const right: Pt[] = [];
    pts.forEach((q, k) => {
      const nx = pts[Math.min(n - 1, k + 1)];
      const pv = pts[Math.max(0, k - 1)];
      const d = Math.atan2(nx.y - pv.y, nx.x - pv.x);
      const w = Math.sin((k / (n - 1)) * Math.PI) ** 0.8 * size;
      left.push({ x: q.x - Math.sin(d) * w, y: q.y + Math.cos(d) * w });
      right.push({ x: q.x + Math.sin(d) * w, y: q.y - Math.cos(d) * w });
    });
    body.g.fillColor = col(p.deep, 0.9);
    body.g.moveTo(left[0].x, left[0].y);
    for (const q of left) body.g.lineTo(q.x, q.y);
    for (let k = n - 1; k >= 0; k--) body.g.lineTo(right[k].x, right[k].y);
    body.g.close();
    body.g.fill();
    body.g.fillColor = col(p.main, 1);
    body.g.moveTo(left[0].x, left[0].y);
    for (let k = 0; k < n; k++) body.g.lineTo(mix(left[k], pts[k], 0.3).x, mix(left[k], pts[k], 0.3).y);
    for (let k = n - 1; k >= 0; k--) body.g.lineTo(mix(right[k], pts[k], 0.3).x, mix(right[k], pts[k], 0.3).y);
    body.g.close();
    body.g.fill();
    light.g.lineWidth = 2;
    light.g.strokeColor = col(p.core, 0.95);
    light.g.moveTo(pts[0].x, pts[0].y);
    for (const q of pts) light.g.lineTo(q.x, q.y);
    light.g.stroke();
    orb(light.g, pts[n - 1], p, size * 1.4, 0.8);
  });
  body.done();
  light.done();
};

/** Petals of the lotus around `at`: `n` cel petals (blades) opening outward in a ring, then fading. */
const lotus = (layer: Node, at: Pt, p: Palette, n: number, r: number, life: number, spinOff = 0): void => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + spinOff;
    for (const [c, s, al] of [[p.deep, 1.15, 0.9], [p.main, 0.95, 1], [p.core, 0.5, 0.9]] as const)
      emit(layer, polar(at, a, r * 0.5), { color: [c], kind: "blade", additive: c === p.core, life: [life, life], size: [r * s, r * 0.42 * s], alpha: al, rotation: a, stretch: 1.5, speed: [r * 0.9, r * 1.1], angle: [a, a], drag: 3 });
  }
};

registerSkillVfx(skillKey("ravessa", "r"), async (ctx) => {
  const p = ctx.palette;
  const hs = hopsOf(ctx);
  // bloom: petals open around her while light gathers (<= 0.3 s)
  flash(ctx.layer, ctx.from, [p.deep], 90, 200, 0.4, 0.5, false);
  void charge(ctx.layer, ctx.from, p, 0.22, 62);
  lotus(ctx.layer, ctx.from, p, 6, 66, 0.3, 0.2);
  ring(ctx.layer, ctx.from, [p.accent], 40, 190, 0.3, 0.8);
  await wait(ctx.layer, 0.26);
  for (let i = 0; i < hs.length; i++) {
    const h = hs[i];
    // the enemy directly across from her (same x) gets the biggest bloom: it takes 150%
    const across = Math.abs(h.to.x - ctx.from.x) < 40;
    const k = across ? ctx.power : ctx.power * 0.78;
    await petalFly(ctx.layer, ctx.from, h.to, p, 0.2, 13, (i % 2 === 0 ? 1 : -1) * 0.18);
    impact(ctx.layer, h.to, p, k, ctx.from);
    lotus(ctx.layer, h.to, p, across ? 7 : 5, 40 * Math.min(1.4, k), 0.26, rand(0, 1));
    ring(ctx.layer, h.to, [p.core], 30, 150 * k, 0.26, 0.7);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.3);
});

registerSkillVfx("ravessa_dagger", async (ctx) => {
  const hs = hopsOf(ctx);
  for (let i = 0; i < hs.length; i++) await daggerHit(ctx, i, hs[i], 0.24);
  await settle(ctx.layer, 0.2);
}, "Lá Dao");
