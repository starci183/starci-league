// VFX of Noctua, the Moth Lantern (docs/VFX.md, docs/heroes/noctua.md). Palette: warm lantern gold, silver-lilac wings.
// Icons read: art/noctua/final/{p-owl-eyes,q-needle-thrust,e-lantern-lure,r-moth-swarm}-256.png.
//   basic_noctua  needle fencer's quick stab on the opposite card (melee: lands on the target, nothing flies), one beat per hop.
//   noctua_p      Owl Eyes (p-owl-eyes icon): a gold eye with a slit pupil opens on Noctua between two silver wing sweeps, then
//                 closes; the moment an enemy basic hit goes wide. Light, self only, no beat (nothing is hit).
//   noctua_q      Needle Thrust (q-needle-thrust icon): a thin golden needle streak lunges from Noctua along the real hop, wound
//                 by two gold ribbons (the icon's swirl), then the standard impact on the target.
//   noctua_e      Lantern Lure (e-lantern-lure icon): the cel lantern is lobbed from Noctua, hangs above the target and pours a
//                 soft cone of light on it. No damage shape (E deals none), just a light ring; the beat is the lantern landing.
//   noctua_r      Moth Swarm (r-moth-swarm icon): a gold vortex gathers on Noctua, then a flock of silver-lilac moths (made by the
//                 spell, so drawn) curls out to EVERY hop target in engine order, three moths each, and dusts it with pale
//                 powder (Blind). Biggest and brightest of the kit (ctx.power); one beat per moth group arriving.
import type { Graphics, Node } from "cc";
import { charge, impact, orb, softBeam } from "../kit";
import { angleOf, bent, burst, clamp, dist, ease, emit, flash, meleeStab, mix, over, polar, ring, settle, TAU, UP, vortex } from "../helpers";
import { canvas, col, polyline } from "../shape";
import type { Pt } from "../particles";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import type { Hop, Palette, VfxCtx } from "../types";

/** The hits of this play in engine order: ctx.hops when present, else one per target (the caster itself when none). */
const hopsOf = (ctx: VfxCtx): Hop[] =>
  ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

type Local = [number, number];

/** Fills a polygon given in the local frame (u forward, v to the left) of a moth at `at` heading `dir`, scale `s`. */
const fillLocal = (g: Graphics, at: Pt, dir: number, s: number, pts: Local[], c: ReturnType<typeof col>): void => {
  const cs = Math.cos(dir);
  const sn = Math.sin(dir);
  g.fillColor = c;
  pts.forEach(([u, v], i) => {
    const x = at.x + (cs * u - sn * v) * s;
    const y = at.y + (sn * u + cs * v) * s;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.close();
  g.fill();
};

/**
 * A moth of the spell: 2 upper + 2 lower wings (cel: deep rim, silver-lilac body, gold patch), a thin body; `flap` in radians.
 * `body` is a normal-blend Graphics, `glow` an additive one.
 */
const moth = (body: Graphics, glow: Graphics, at: Pt, dir: number, s: number, flap: number, p: Palette, a: number): void => {
  const w = 0.3 + 0.7 * Math.abs(Math.cos(flap));
  for (const k of [1, -1]) {
    const up: Local[] = [[0.1, 0.1 * k], [0.62, 1.1 * k * w], [-0.2, 0.85 * k * w], [-0.1, 0.1 * k]];
    const lo: Local[] = [[-0.05, 0.1 * k], [-0.35, 0.95 * k * w], [-0.78, 0.55 * k * w], [-0.4, 0.1 * k]];
    for (const wing of [up, lo]) {
      fillLocal(body, at, dir, s, wing, col(p.deep, 0.85 * a));
      fillLocal(body, at, dir, s * 0.8, wing, col(p.accent, 0.95 * a));
    }
    fillLocal(body, at, dir, s, [[0.3, 0.25 * k * w], [0.45, 0.55 * k * w], [0.2, 0.75 * k * w], [0.1, 0.45 * k * w]], col(p.main, 0.95 * a));
  }
  fillLocal(body, at, dir, s, [[0.5, 0.05], [0.4, -0.05], [-0.6, -0.04], [-0.6, 0.04]], col(p.deep, a));
  orb(glow, at, p, s * 1.4, 0.55 * a);
};

/** The lantern of the lure: cel cap and base (deep), silver frame, lit window (main, core), a ring on top. `lit` scales the glow. */
const lantern = (body: Graphics, glow: Graphics, at: Pt, s: number, p: Palette, a: number, lit: number): void => {
  const poly = (pts: Pt[], c: ReturnType<typeof col>): void => {
    body.fillColor = c;
    pts.forEach((q, i) => (i === 0 ? body.moveTo(q.x, q.y) : body.lineTo(q.x, q.y)));
    body.close();
    body.fill();
  };
  const P = (x: number, y: number): Pt => ({ x: at.x + x * s, y: at.y + y * s });
  body.lineWidth = Math.max(1, s * 0.12);
  body.strokeColor = col(p.accent, a);
  body.circle(at.x, at.y + 1.6 * s, s * 0.32);
  body.stroke();
  poly([P(0, 1.3), P(0.62, 0.7), P(-0.62, 0.7)], col(p.deep, a));
  poly([P(-0.62, 0.7), P(0.62, 0.7), P(0.55, -0.55), P(-0.55, -0.55)], col(p.accent, 0.95 * a));
  poly([P(-0.38, 0.52), P(0.38, 0.52), P(0.34, -0.4), P(-0.34, -0.4)], col(p.main, a));
  poly([P(-0.14, 0.3), P(0.14, 0.3), P(0.12, -0.2), P(-0.12, -0.2)], col(p.core, a));
  poly([P(-0.55, -0.55), P(0.55, -0.55), P(0, -1.05)], col(p.deep, a));
  orb(glow, P(0, 0), p, s * 2.6 * lit, 0.8 * a);
};

// ---- basic ----
registerSkillVfx(basicKey("noctua"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await meleeStab(ctx.layer, h.to, angleOf(h.from, h.to), [p.main, p.accent, p.deep], p.core);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.1);
});

// ---- P: Owl Eyes ----
registerSkillVfx(skillKey("noctua", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = { x: ctx.from.x, y: ctx.from.y + 8 };
  const c = canvas(ctx.layer);
  const R = 62;
  const secs = 0.4;
  void burst(ctx.layer, at, 8, { color: [p.accent, p.core], kind: "blade", life: [0.2, 0.34], size: [26, 6], alpha: 0.9, speed: [200, 420], angle: [Math.PI - 0.5, Math.PI + 0.5], drag: 2.2, align: true, stretch: 2.6 });
  void burst(ctx.layer, at, 8, { color: [p.accent, p.core], kind: "blade", life: [0.2, 0.34], size: [26, 6], alpha: 0.9, speed: [200, 420], angle: [-0.5, 0.5], drag: 2.2, align: true, stretch: 2.6 });
  await over(ctx.layer, secs, (t) => {
    const open = Math.sin(clamp(t * 1.15, 0, 1) * Math.PI);
    const fade = 1 - ease.in(t);
    const h = R * 0.5 * open;
    const up: Pt[] = [];
    const lo: Pt[] = [];
    for (let i = 0; i <= 16; i++) {
      const x = (i / 16) * 2 - 1;
      const y = h * (1 - x * x);
      up.push({ x: at.x + x * R, y: at.y + y });
      lo.push({ x: at.x + x * R, y: at.y - y });
    }
    c.g.clear();
    for (const [w, k, al] of [[7, p.main, 0.25], [3.4, p.accent, 0.8], [1.6, p.core, 1]] as const) {
      polyline(c.g, up, w, col(k, al * fade));
      polyline(c.g, lo, w, col(k, al * fade));
    }
    orb(c.g, at, p, 18 * Math.max(0.2, open), fade);
    // the slit pupil
    polyline(c.g, [{ x: at.x, y: at.y - h * 0.9 }, { x: at.x, y: at.y + h * 0.9 }], 3 * open + 1, col(p.deep, 0.9 * fade));
  });
  c.done();
  ring(ctx.layer, at, [p.accent], 40, 150, 0.25, 0.5);
  await settle(ctx.layer, 0.2);
});

// ---- Q: Needle Thrust ----
registerSkillVfx(skillKey("noctua", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.12, 42);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const d = angleOf(h.from, h.to);
    const len = dist(h.from, h.to);
    const c = canvas(ctx.layer);
    await over(ctx.layer, 0.2, (t) => {
      const u = ease.in(t);
      const head = mix(h.from, h.to, u);
      const tail = mix(h.from, h.to, Math.max(0, u - 0.45));
      c.g.clear();
      softBeam(c.g, tail, head, p, 18, 0.9);
      // two gold ribbons wound around the needle (the icon's swirl)
      for (const k of [1, -1]) {
        const pts: Pt[] = [];
        for (let j = 0; j <= 14; j++) {
          const f = j / 14;
          const m = mix(tail, head, f);
          const off = Math.sin(f * 7 + t * 9) * 12 * f * k;
          pts.push(polar(m, d + UP, off));
        }
        polyline(c.g, pts, 3, col(p.main, 0.55));
        polyline(c.g, pts, 1.2, col(p.core, 0.9));
      }
      if (len > 0) orb(c.g, head, p, 10, 0.9);
    });
    c.done();
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
});

// ---- E: Lantern Lure ----
registerSkillVfx(skillKey("noctua", "e"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  await charge(ctx.layer, ctx.from, p, 0.12, 40);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const rest = { x: h.to.x, y: h.to.y + 78 };
    const path = bent(h.from, rest, 40);
    const body = canvas(ctx.layer, false);
    const glow = canvas(ctx.layer);
    await over(ctx.layer, 0.3, (t) => {
      const u = ease.out(t);
      const at = path(u);
      body.g.clear();
      glow.g.clear();
      lantern(body.g, glow.g, at, 11, p, 1, 0.8 + 0.4 * t);
      if (Math.random() < 0.5) emit(ctx.layer, at, { color: [p.main, p.core], kind: "dot", life: [0.2, 0.4], size: [5, 1], alpha: 0.9, speed: [10, 50], angle: [0, TAU], drag: 2 });
    });
    ctx.onBeat?.(i);
    // hang over the target, swing a little, pour a soft cone of light on it, then fade (background, <= 0.3 s linger)
    const last = i === hops.length - 1;
    const hang = over(ctx.layer, 0.3, (t) => {
      const fade = 1 - ease.in(t);
      const sway = Math.sin(t * 9) * 5 * (1 - t);
      const at = { x: rest.x + sway, y: rest.y };
      body.g.clear();
      glow.g.clear();
      lantern(body.g, glow.g, at, 11, p, fade, 1.1);
      softBeam(glow.g, { x: at.x, y: at.y - 14 }, { x: h.to.x, y: h.to.y + 10 }, p, 30, 0.35 * fade);
    }).then(() => {
      body.done();
      glow.done();
    });
    flash(ctx.layer, h.to, [p.main], 40, 130, 0.3, 0.45);
    ring(ctx.layer, { x: h.to.x, y: h.to.y }, [p.accent], 120, 40, 0.28, 0.7);
    emit(ctx.layer, rest, { color: [p.core], kind: "glow", life: [0.16, 0.16], size: [40, 110], alpha: 0.9 });
    if (last) await hang;
    else void hang;
  }
});

// ---- R: Moth Swarm ----
registerSkillVfx(skillKey("noctua", "r"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  const k = ctx.power;
  void vortex(ctx.layer, ctx.from, 90, 0.25, 70, [p.core, p.main, p.accent]);
  await charge(ctx.layer, ctx.from, p, 0.25, 62 * k);
  const FLY = 0.5;
  const STEP = 0.12;
  const LINGER = 0.28;
  const total = (hops.length - 1) * STEP + FLY + LINGER;
  const body = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  const fired: boolean[] = hops.map(() => false);
  const size = 11 * k;
  await over(ctx.layer, total, (t) => {
    const e = t * total;
    body.g.clear();
    glow.g.clear();
    hops.forEach((h, i) => {
      const local = e - i * STEP;
      if (local < 0) return;
      for (let m = 0; m < 3; m++) {
        const lm = local - m * 0.04;
        if (lm < 0) continue;
        const bow = (m - 1) * 70 + (m === 1 ? 24 : 0);
        const path = bent(h.from, h.to, bow);
        let at: Pt;
        let dir: number;
        let a = 1;
        if (lm < FLY) {
          const u = ease.out(lm / FLY);
          at = path(u);
          dir = angleOf(path(Math.max(0, u - 0.03)), path(Math.min(1, u + 0.03)));
        } else {
          // circling the target while it is dusted, then gone
          const f = (lm - FLY) / LINGER;
          const ang = m * 2.1 + f * 5;
          at = polar(h.to, ang, 34 + 10 * m);
          dir = ang + UP;
          a = 1 - ease.in(clamp(f, 0, 1));
        }
        moth(body.g, glow.g, at, dir, size, lm * 26 + m * 2, p, a);
        if (lm < FLY && Math.random() < 0.35) emit(ctx.layer, at, { color: [p.accent, p.main, p.core], kind: "dot", life: [0.25, 0.45], size: [5, 1], alpha: 0.9, speed: [10, 50], angle: [0, TAU], drag: 2 });
      }
      if (!fired[i] && local >= FLY) {
        fired[i] = true;
        // pale dust settles on the target
        flash(ctx.layer, h.to, [p.core], 50, 150, 0.2, 0.7);
        flash(ctx.layer, h.to, [p.main], 80, 190, 0.34, 0.45);
        ring(ctx.layer, h.to, [p.accent], 40, 170, 0.3, 0.8);
        void burst(ctx.layer, polar(h.to, UP, 40), 22, { color: [p.accent, p.core, p.main], kind: "dot", life: [0.5, 0.9], size: [7, 2], alpha: 0.9, speed: [30, 130], angle: [0, TAU], drag: 1.4, gravity: -60 });
        ctx.onBeat?.(i);
      }
    });
  });
  body.done();
  glow.done();
});
