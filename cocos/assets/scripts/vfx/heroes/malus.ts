// VFX of malus, the Orchard Warden (docs/heroes/malus.md). Clean anime cel look: bark-brown body, leaf-green light, pink blossom
// rim, red ONLY on the apple. Icons used (art/malus/final): p-harvest (an apple ripening), q-rootgrasp (roots coiling up around
// the foe), e-blossom-ward (a blossom closing around an ally), r-orchard-guardian (a small tree in bloom).
//
// basic_malus   a small leaf-light bolt to the opposite foe (magic, ranged), leaves and petals trail, light impact.
// malus_p       Harvest: an apple swells on Malus's shoulder (pop, glint) and floats up. No hit, only the moment.
// malus_q       Rootgrasp: a vine runs along the ground from Malus, roots coil up around the foe and squeeze (one hit).
// malus_e       Blossom Ward: petals fly to the targeted ally and a blossom closes around it (shield: a closing ring, no impact).
// malus_r       Orchard Guardian: Malus gathers, a tree grows by his slot (trunk, canopy, then blossoms), then holds and fades.
// malus_guardian  (extra) the tree lashes a branch at the foe opposite Malus at turn start: one hit per hop.
// malus_apple     (extra) Trao Tao: a red apple lobs to the ally, heal motes rise and a soft aura (heal, no impact).
import type { Graphics } from "cc";
import { registerSkillVfx, basicKey, skillKey } from "../registry";
import { aura, bolt, canvas, charge, col, groundWave, impact, orb } from "../kit";
import { angleOf, dist, ease, emit, flash, fly, lob, mix, motes, over, polar, ring, rise, settle, TAU, tint, UP, wait } from "../helpers";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { arcPt, seeded, taper } from "../shape";

/** The one colour outside the palette: the apple itself (docs/VFX.md, palette note of Malus). */
const APPLE = { dark: 0x9c1d1d, body: 0xdc3b2f, light: 0xff8f7a };

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The hits of this play: the engine hops, else one per target, else one on the caster (self skills). */
const hopsOf = (ctx: VfxCtx, kind: Hop["kind"] = "damage"): Hop[] =>
  ctx.hops?.length ? ctx.hops : (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind }));

/** A pointed leaf from `at` along `ang`, `len` long and `w` wide (cel: one flat fill). */
const leaf = (g: Graphics, at: Pt, ang: number, len: number, w: number, c: ReturnType<typeof col>): void => {
  const n = 6;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const hw = (w / 2) * Math.sin(Math.PI * t) ** 0.8;
    const m = polar(at, ang, len * t);
    left.push(polar(m, ang + UP, hw));
    right.push(polar(m, ang - UP, hw));
  }
  g.fillColor = c;
  g.moveTo(left[0].x, left[0].y);
  for (const p of left) g.lineTo(p.x, p.y);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i].x, right[i].y);
  g.close();
  g.fill();
};

/** A cel apple at `at`, radius `r`: dark rim, red body, a pale glint, a brown stem and one green leaf. */
const apple = (g: Graphics, at: Pt, r: number, p: Palette, alpha = 1): void => {
  if (r < 1) return;
  g.fillColor = col(APPLE.dark, alpha);
  g.circle(at.x, at.y, r);
  g.fill();
  g.fillColor = col(APPLE.body, alpha);
  g.circle(at.x - r * 0.06, at.y + r * 0.06, r * 0.88);
  g.fill();
  g.fillColor = col(APPLE.light, alpha);
  g.circle(at.x - r * 0.34, at.y + r * 0.34, r * 0.3);
  g.fill();
  g.fillColor = col(p.core, alpha);
  g.circle(at.x - r * 0.4, at.y + r * 0.42, r * 0.12);
  g.fill();
  taper(g, [{ x: at.x, y: at.y + r * 0.8 }, { x: at.x + r * 0.08, y: at.y + r * 1.3 }], r * 0.2, r * 0.14, col(p.deep, alpha));
  leaf(g, { x: at.x + r * 0.08, y: at.y + r * 1.15 }, 0.5, r * 0.8, r * 0.38, col(p.main, alpha));
};

/** A soft glow of the palette's `accent` as a petal-pink variant of the palette (blossom light). */
const blossomPalette = (p: Palette): Palette => ({ ...p, main: p.accent, deep: tint(p.accent, p.deep, 0.35), accent: p.core });

/** One blossom: `n` cel petals around `at`, radius `r`, opening `open` 0..1, pink with a pale core and a green rim. */
const blossom = (g: Graphics, at: Pt, r: number, open: number, rot: number, p: Palette, alpha = 1, n = 5): void => {
  if (open <= 0.02) return;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    leaf(g, polar(at, a, r * 0.1), a, r * open, r * 0.62 * open, col(tint(p.accent, p.deep, 0.35), alpha));
    leaf(g, polar(at, a, r * 0.12), a, r * 0.86 * open, r * 0.46 * open, col(p.accent, alpha));
  }
  g.fillColor = col(p.core, alpha);
  g.circle(at.x, at.y, r * 0.2 * open);
  g.fill();
};

/** A vine from a to b bowing sideways: bark body, green back, thin core, `u` 0..1 how far it has grown. */
const vine = (g: Graphics, a: Pt, b: Pt, bend: number, u: number, w: number, p: Palette, alpha = 1): void => {
  if (u <= 0.01) return;
  const pts: Pt[] = [];
  const n = Math.max(2, Math.round(14 * u));
  for (let i = 0; i <= n; i++) pts.push(arcPt(a, b, bend, (i / n) * u));
  taper(g, pts, w, w * 0.35, col(p.deep, alpha));
  taper(g, pts.map((q) => ({ x: q.x, y: q.y + w * 0.1 })), w * 0.6, w * 0.2, col(p.main, alpha));
  taper(g, pts.map((q) => ({ x: q.x - w * 0.06, y: q.y + w * 0.18 })), w * 0.2, w * 0.06, col(p.core, alpha * 0.9));
};

/** Petals and leaves drifting out of `at` (pink and green), fall-and-spin. */
const petals = (layer: VfxCtx["layer"], at: Pt, n: number, p: Palette, speed: [number, number] = [50, 170], angle: [number, number] = [0, TAU]): void => {
  for (let i = 0; i < n; i++)
    emit(layer, at, { color: i % 2 ? [p.accent, p.core] : [p.main, p.dust?.[2] ?? p.main], kind: "blade", additive: false, life: [0.4, 0.8], size: [16, 8], alpha: 0.95, speed, angle, drag: 1.6, spin: [-8, 8], gravity: -90, stretch: 1.3 });
};

/** The tree of the Guardian: bark trunk, three-lump canopy (shade, body, highlight), blossoms; `u` growth, `bloom` 0..1. */
const tree = (body: Graphics, glow: Graphics, base: Pt, u: number, bloom: number, p: Palette, alpha = 1): void => {
  const trunkH = 118 * ease.out(clamp01(u / 0.55));
  const trunk: Pt[] = [];
  for (let i = 0; i <= 6; i++) trunk.push({ x: base.x + Math.sin(i * 0.9) * 4, y: base.y + (trunkH * i) / 6 });
  taper(body, trunk, 24, 12, col(p.deep, alpha));
  taper(body, trunk.map((q) => ({ x: q.x - 3, y: q.y })), 9, 4, col(tint(p.deep, p.main, 0.28), alpha));
  const cu = ease.out(clamp01((u - 0.3) / 0.7));
  if (cu <= 0.02) return;
  const top = { x: base.x, y: base.y + trunkH + 6 };
  const lumps: [number, number, number][] = [[-30, -4, 34], [30, -2, 32], [0, 26, 38], [-4, -10, 36]];
  orb(glow, { x: top.x, y: top.y + 14 }, p, 78 * cu, 0.28 * alpha);
  for (const [dx, dy, r] of lumps) {
    body.fillColor = col(tint(p.main, p.deep, 0.55), alpha);
    body.circle(top.x + dx * cu, top.y + dy * cu, r * cu);
    body.fill();
  }
  for (const [dx, dy, r] of lumps) {
    body.fillColor = col(p.main, alpha);
    body.circle(top.x + (dx - 3) * cu, top.y + (dy + 4) * cu, r * 0.86 * cu);
    body.fill();
  }
  for (const [dx, dy, r] of lumps) {
    body.fillColor = col(tint(p.main, p.core, 0.45), alpha * 0.9);
    body.circle(top.x + (dx - 9) * cu, top.y + (dy + 11) * cu, r * 0.36 * cu);
    body.fill();
  }
  const spots: [number, number][] = [[-38, 6], [-14, 40], [26, 30], [40, 2], [4, 6], [-22, -8]];
  spots.forEach(([dx, dy], i) => {
    const b = clamp01(bloom * 1.6 - i * 0.12);
    blossom(body, { x: top.x + dx, y: top.y + dy }, 11, b, i, p, alpha, 5);
  });
};

// ---- basic attack: a small leaf-light bolt, thin ----
registerSkillVfx(basicKey("malus"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    flash(ctx.layer, h.from, [p.main], 20, 60, 0.12, 0.7);
    const bend = h.from.x < h.to.x ? 0.08 : -0.08;
    void fly(ctx.layer, (t) => mix(h.from, h.to, t), 0.26, (pt, _t, dir) => {
      emit(ctx.layer, pt, { color: [p.dust?.[2] ?? p.main, p.accent], kind: "blade", additive: false, life: [0.2, 0.34], size: [14, 5], alpha: 0.95, speed: [10, 50], angle: [dir + Math.PI - 0.8, dir + Math.PI + 0.8], spin: [-10, 10], drag: 2, stretch: 1.3 });
    }, ease.out);
    await bolt(ctx.layer, h.from, h.to, p, 0.26, 7, bend);
    impact(ctx.layer, h.to, p, 0.65, h.from);
    petals(ctx.layer, h.to, 4, p, [60, 180], [angleOf(h.to, h.from) - 1.2, angleOf(h.to, h.from) + 1.2]);
    ctx.onBeat?.(i);
  }
  await settle(ctx.layer, 0.2);
}, "Đánh thường");

// ---- P: Harvest, an apple ripens on his shoulder ----
registerSkillVfx(skillKey("malus", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = { x: ctx.from.x + 58, y: ctx.from.y + 72 };
  const body = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  void gatherLeaves(ctx, at);
  await over(ctx.layer, 0.34, (t) => {
    body.g.clear();
    glow.g.clear();
    const grow = ease.out(clamp01(t / 0.75));
    const pop = t > 0.75 ? 1 + Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.18 : 1;
    orb(glow.g, at, p, 40 * grow, 0.55);
    apple(body.g, at, 15 * grow * pop, p);
  });
  flash(ctx.layer, at, [p.core], 20, 80, 0.16, 0.9);
  motes(ctx.layer, at, 7, [p.core, p.accent, p.main], [40, 120], { life: [0.3, 0.5], size: [7, 1] });
  ctx.onBeat?.(0);
  await over(ctx.layer, 0.2, (t) => {
    body.g.clear();
    glow.g.clear();
    const up = { x: at.x, y: at.y + 24 * ease.out(t) };
    orb(glow.g, up, p, 36, 0.4 * (1 - t));
    apple(body.g, up, 15 * (1 - t * 0.5), p, 1 - t);
  });
  body.done();
  glow.done();
}, "Nội tại (táo chín)");

/** Specks of green light drawn in to the point where the apple ripens. */
const gatherLeaves = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const p = ctx.palette;
  await over(ctx.layer, 0.26, () => {
    const a = Math.random() * TAU;
    const q = polar(at, a, 46);
    emit(ctx.layer, q, { color: [p.accent, p.core, p.main], kind: "dot", life: [0.14, 0.18], size: [6, 2], alpha: 1, speed: [260, 300], angle: [a + Math.PI, a + Math.PI] });
  });
};

// ---- Q: Rootgrasp ----
registerSkillVfx(skillKey("malus", "q"), async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const foot = { x: h.to.x, y: h.to.y - 50 };
    const start = { x: h.from.x, y: h.from.y - 30 };
    void charge(ctx.layer, h.from, p, 0.14, 46);
    await wait(ctx.layer, 0.14);
    // 1. a vine runs along the ground to the foe's feet
    const run = canvas(ctx.layer, false);
    await over(ctx.layer, 0.2, (t) => {
      run.g.clear();
      vine(run.g, start, foot, 26, ease.out(t), 9, p);
    });
    // 2. roots coil up around the foe, then squeeze
    const rnd = seeded(h.to.x * 3 + h.to.y + i);
    const roots = [0, 1, 2, 3].map((k) => ({ a: (k / 4) * TAU + rnd() * 0.5, h: 96 + rnd() * 34, turn: 1.5 + rnd() * 0.5 }));
    const body = canvas(ctx.layer, false);
    const glow = canvas(ctx.layer);
    const drawRoots = (u: number, squeeze: number, alpha: number): void => {
      body.g.clear();
      glow.g.clear();
      for (const r of roots) {
        const pts: Pt[] = [];
        const n = 14;
        for (let s = 0; s <= n; s++) {
          const t = (s / n) * u;
          const rad = (58 - 22 * squeeze) * (1 - 0.35 * t);
          const ang = r.a + t * r.turn;
          pts.push({ x: foot.x + Math.cos(ang) * rad, y: foot.y + Math.sin(ang) * rad * 0.34 + r.h * t });
        }
        taper(body.g, pts, 13, 4, col(p.deep, alpha));
        taper(body.g, pts.map((q) => ({ x: q.x, y: q.y + 1.5 })), 8, 2.5, col(p.main, alpha));
        taper(body.g, pts.map((q) => ({ x: q.x - 1, y: q.y + 3 })), 2.6, 1, col(p.core, alpha * 0.9));
        const tip = pts[pts.length - 1];
        leaf(body.g, tip, r.a + UP, 13, 7, col(p.dust?.[2] ?? p.main, alpha));
      }
      orb(glow.g, { x: foot.x, y: foot.y + 50 }, p, 70, 0.35 * alpha * (0.4 + squeeze));
    };
    run.done();
    await over(ctx.layer, 0.26, (t) => drawRoots(ease.out(t), 0, 1));
    // contact: the squeeze is the hit
    impact(ctx.layer, h.to, p, 0.9, h.from);
    petals(ctx.layer, h.to, 5, p, [60, 200]);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.28, (t) => drawRoots(1, ease.out(clamp01(t * 1.6)), 1 - ease.in(t))).then(() => {
      body.done();
      glow.done();
    });
    if (i < hops.length - 1) await wait(ctx.layer, 0.05);
  }
  await settle(ctx.layer, 0.3);
}, "Rễ Trói (Q)");

// ---- E: Blossom Ward, a blossom closes around the targeted ally ----
registerSkillVfx(skillKey("malus", "e"), async (ctx) => {
  const p = ctx.palette;
  const pink = blossomPalette(p);
  const hops = hopsOf(ctx, "shield");
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const ally = h.to;
    if (dist(h.from, ally) > 20) {
      void charge(ctx.layer, h.from, pink, 0.1, 40);
      await bolt(ctx.layer, h.from, ally, pink, 0.22, 6, 0.1);
    }
    const body = canvas(ctx.layer, false);
    const glow = canvas(ctx.layer);
    const petalsN = 6;
    const shell = (u: number, alpha: number): void => {
      body.g.clear();
      glow.g.clear();
      orb(glow.g, ally, pink, 96 * (0.6 + 0.4 * u), 0.3 * alpha);
      for (let k = 0; k < petalsN; k++) {
        const a = (k / petalsN) * TAU + 0.3;
        const rad = 86 - 34 * u;
        const base = polar(ally, a, rad, 1);
        const tipA = a + Math.PI;
        // petals swing in from the rim and close toward the ally (tips point at the ally)
        leaf(body.g, base, tipA, 44 * (0.6 + 0.4 * u), 30, col(pink.deep, alpha));
        leaf(body.g, polar(base, tipA, 3), tipA, 40 * (0.6 + 0.4 * u), 22, col(pink.main, alpha));
        leaf(body.g, polar(base, tipA, 6), tipA, 26 * (0.6 + 0.4 * u), 8, col(pink.accent, alpha * 0.9));
      }
    };
    ring(ctx.layer, ally, [p.accent], 220, 90, 0.3, 0.8);
    await over(ctx.layer, 0.28, (t) => shell(ease.out(t), clamp01(t * 3)));
    flash(ctx.layer, ally, [p.core], 40, 120, 0.2, 0.55);
    petals(ctx.layer, ally, 6, p, [20, 90]);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.3, (t) => shell(1, 1 - ease.in(t))).then(() => {
      body.done();
      glow.done();
    });
  }
  await settle(ctx.layer, 0.3);
}, "Khiên hoa (E)");

// ---- R: Orchard Guardian, a tree grows by Malus ----
registerSkillVfx(skillKey("malus", "r"), async (ctx) => {
  const p = ctx.palette;
  const k = ctx.power;
  const base = { x: ctx.from.x + 86, y: ctx.from.y - 84 };
  await charge(ctx.layer, ctx.from, p, 0.26, 70);
  // a seed of light runs along the ground to the planting spot
  await bolt(ctx.layer, { x: ctx.from.x, y: ctx.from.y - 80 }, base, p, 0.16, 7, 0.1);
  groundWave(ctx.layer, base, p, 120, 0.5, 0.4);
  flash(ctx.layer, base, [p.core], 30, 120, 0.2, 0.8);
  const body = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  let sprinkled = false;
  await over(ctx.layer, 0.6, (t) => {
    body.g.clear();
    glow.g.clear();
    const u = ease.out(t);
    tree(body.g, glow.g, base, u, clamp01((t - 0.65) / 0.35), p);
    if (t > 0.65 && !sprinkled) {
      sprinkled = true;
      const top = { x: base.x, y: base.y + 130 };
      flash(ctx.layer, top, [p.accent, p.core], 60 * k, 160 * k, 0.3, 0.7);
      petals(ctx.layer, top, 12, p, [40, 180]);
    }
  });
  ctx.onBeat?.(0);
  await over(ctx.layer, 0.3, (t) => {
    body.g.clear();
    glow.g.clear();
    tree(body.g, glow.g, base, 1, 1, p);
    if (Math.random() < 0.25) emit(ctx.layer, { x: base.x + (Math.random() - 0.5) * 70, y: base.y + 130 }, { color: [p.accent, p.core], kind: "blade", additive: false, life: [0.5, 0.7], size: [14, 7], alpha: 0.9, speed: [10, 40], gravity: -120, spin: [-6, 6], stretch: 1.3 });
  });
  await over(ctx.layer, 0.25, (t) => {
    body.g.clear();
    glow.g.clear();
    tree(body.g, glow.g, base, 1, 1, p, 1 - ease.in(t));
  });
  petals(ctx.layer, { x: base.x, y: base.y + 120 }, 10, p, [30, 120]);
  body.done();
  glow.done();
}, "Trồng cây (R)");

// ---- extra: the tree lashes a branch at the foe opposite Malus ----
registerSkillVfx("malus_guardian", async (ctx) => {
  const p = ctx.palette;
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const root = { x: h.from.x + 40, y: h.from.y - 20 };
    const body = canvas(ctx.layer, false);
    await over(ctx.layer, 0.24, (t) => {
      body.g.clear();
      const u = ease.out(t);
      vine(body.g, root, h.to, -40, u, 14, p);
      const tip = arcPt(root, h.to, -40, u);
      leaf(body.g, tip, angleOf(root, h.to) + 0.5, 16, 8, col(p.main, 1));
    });
    impact(ctx.layer, h.to, p, 0.9, h.from);
    petals(ctx.layer, h.to, 6, p, [60, 200]);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.2, (t) => {
      body.g.clear();
      vine(body.g, root, h.to, -40, 1, 14 * (1 - t), p, 1 - t);
    }).then(() => body.done());
  }
  await settle(ctx.layer, 0.3);
}, "Cây Hộ Vệ đánh");

// ---- extra: Trao Tao, the apple lobs to an ally ----
registerSkillVfx("malus_apple", async (ctx) => {
  const p = ctx.palette;
  const h = hopsOf(ctx, "heal")[0];
  const start = { x: h.from.x + 40, y: h.from.y + 20 };
  const body = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  let spin = 0;
  await fly(ctx.layer, lob(start, h.to, 90), 0.4, (pt, t) => {
    body.g.clear();
    glow.g.clear();
    spin += 0.2;
    orb(glow.g, pt, p, 26, 0.5);
    apple(body.g, pt, 14 * (1 - 0.25 * Math.max(0, t - 0.8) / 0.2), p);
    emit(ctx.layer, pt, { color: [p.core, p.accent, APPLE.light], kind: "dot", life: [0.2, 0.35], size: [6, 1], alpha: 0.9, speed: [5, 30], angle: [0, TAU] });
  }, ease.out);
  body.done();
  glow.done();
  // heal: rising motes and a soft aura, no flash, no sparks flung back
  aura(ctx.layer, h.to, p, 0.8);
  void rise(ctx.layer, { x: h.to.x, y: h.to.y - 40 }, 70, 0.25, 40, [p.core, p.accent, p.main]);
  petals(ctx.layer, h.to, 4, p, [20, 80], [UP - 0.8, UP + 0.8]);
  ctx.onBeat?.(0);
  await settle(ctx.layer, 0.3);
}, "Trao Táo");
