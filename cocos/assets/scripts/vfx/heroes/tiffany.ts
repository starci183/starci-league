// VFX of Tiffany, the Pop Star (the 22nd hero, a support mage): clean anime light in the style of Lirien (docs/VFX.md), teal
// light and silver ribbons, musical notes and hearts drawn as flat cel shapes (dark outline, body, bright rim, near-white glint).
// She holds no weapon in the VFX: only sound made visible. Each shape forms, holds, releases and settles into glints and dust.
//
// Palette: art/tiffany/final shows turquoise + silver-white (not the pink/violet/gold that palettes.ts still lists), so this
// file draws with its own TEAL palette taken from the art (see the report). ctx.palette is not used.
//
// Icons: basic = a tiny beamed pair of eighth notes flicked at one enemy (no big ribbon, unlike Q);
// P (Fan Love, p-fan-love) = a glowing heart blooms above her, then hearts and notes flow to the weakest ally (the heal hop);
// Q (Encore Note, q-encore-note) = one big eighth note with a swooshing ribbon, hits the target and BOUNCES once to a second
//   enemy (smaller note, 2 damage hops), Fan Love hearts fly to the weakest ally after each hit;
// E (Healing Ballad, e-healing-ballad) = a wavy sound ribbon to EVERY enemy (one per damage hop), each lands as sound crescents,
//   a star and little notes, hearts to the weakest ally interleaved as the engine orders them;
// R (Grand Concert, r-grand-concert) = a great beamed note blooms over her, then stage spotlights drop on EVERY enemy one by one
//   (bigger and brighter than the rest of her kit), notes burst up from each landing.
// Heals (kind "heal") never use the damage impact: hearts and notes fly along a lob to the ally and land as a soft glow with
// rising hearts, glints and dust.
//
// Timings (seconds, speed 1, promise; the dust tail runs on): basic ~0.5, P ~0.45, Q ~0.9, E ~1.0 for 5 enemies, R ~1.7 for
// 5 enemies. onBeat(i) is called once per hop of ctx.hops, on the frame it lands, in engine order.
import type { Graphics } from "cc";
import { angleOf, arc, burst, clamp, dist, ease, emit, flash, lob, mix, over, polar, rand, sparks, star, TAU, UP, wait, type Path } from "../helpers";
import { canvas, charge, col, dust, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { polyline, taper } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

type Layer = VfxCtx["layer"];

/** Her colours, from the art (turquoise light, silver-white, deep teal shade). */
const TEAL: Palette = { core: 0xf0fffd, main: 0x2fd8c8, deep: 0x0a3b44, accent: 0xc6d6e8, dust: [0x9ff5ea, 0xffffff, 0xc6d6e8] };
const P = TEAL;

/** The hops to play: the engine's, else one damage hop per target. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops?.length ? ctx.hops : (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

const ramp = (v: number, a: number, b: number): number => clamp((v - a) / (b - a), 0, 1);

// ---- flat shapes -------------------------------------------------------------------------------------------------------

const fillPoly = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 3) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.close();
  g.fill();
};

/** A 4-point twinkle at `c`. */
const glint4 = (g: Graphics, c: Pt, r: number, rot: number, color: number, alpha: number): void => {
  if (r < 0.5 || alpha <= 0.01) return;
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) pts.push(polar(c, rot + (i * TAU) / 8, i % 2 === 0 ? r : r * 0.14));
  fillPoly(g, pts, color, alpha);
};

/** Local shape coordinates (units of `s`, y up) to the screen, turned by `rot` around `c`. */
const at = (c: Pt, l: Pt, rot: number, s: number): Pt => {
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  return { x: c.x + (l.x * cs - l.y * sn) * s, y: c.y + (l.x * sn + l.y * cs) * s };
};

const TILT = -0.45;
/** The slanted oval head of a note, centred on local `h`, `k` times its size. */
const headPoly = (c: Pt, h: Pt, s: number, rot: number, k: number): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14;
    const lx = 0.55 * k * Math.cos(a);
    const ly = 0.38 * k * Math.sin(a);
    pts.push(at(c, { x: h.x + lx * Math.cos(TILT) - ly * Math.sin(TILT), y: h.y + lx * Math.sin(TILT) + ly * Math.cos(TILT) }, rot, s));
  }
  return pts;
};

/** The flag of a single eighth note, in local coordinates from the top of the stem down. */
const FLAG: Pt[] = [
  { x: 0.5, y: 2.5 },
  { x: 0.85, y: 2.3 },
  { x: 1.15, y: 1.9 },
  { x: 1.22, y: 1.4 },
  { x: 1.0, y: 0.95 },
];

/**
 * A cel note at `c`, size `s` (head width ~1.1 s, whole height ~3 s): `body` (normal blend) holds dark outline, main fill,
 * a bright lens and a rim; `glow` (additive) holds the soft halo and a thin near-white stem line. `pair` = beamed pair.
 */
const noteGlyph = (body: Graphics, glow: Graphics, c: Pt, s: number, rot: number, a: number, pair = false): void => {
  if (s < 0.6 || a <= 0.01) return;
  const heads: Pt[] = pair ? [{ x: 0, y: 0 }, { x: 1.9, y: 0.35 }] : [{ x: 0, y: 0 }];
  const stem = (h: Pt, dx = 0): [Pt, Pt] => [at(c, { x: h.x + 0.5 + dx, y: h.y + 0.1 }, rot, s), at(c, { x: h.x + 0.5 + dx, y: h.y + 2.5 }, rot, s)];
  for (const [k, color, al] of [[1.3, P.deep, 0.9], [1, P.main, 1]] as const) {
    for (const h of heads) {
      fillPoly(body, headPoly(c, h, s, rot, k), color, al * a);
      polyline(body, stem(h), 0.24 * s * k, col(color, al * a));
    }
    if (pair) taper(body, [at(c, { x: 0.5, y: 2.5 }, rot, s), at(c, { x: 2.4, y: 2.85 }, rot, s)], 0.46 * s * k, 0.46 * s * k, col(color, al * a));
    else taper(body, FLAG.map((l) => at(c, l, rot, s)), 0.4 * s * k, 0.1 * s * k, col(color, al * a));
  }
  for (const h of heads) {
    const [b, t] = stem(h, 0.1);
    polyline(body, [b, t], 1, col(P.accent, 0.85 * a));
    fillPoly(body, headPoly(c, { x: h.x - 0.12, y: h.y + 0.1 }, s, rot, 0.34), P.core, 0.9 * a);
    const hc = at(c, h, rot, s);
    for (const [r, al] of [[2.1, 0.07], [1.4, 0.16]] as const) {
      glow.fillColor = col(P.main, al * a);
      glow.circle(hc.x, hc.y, r * s);
      glow.fill();
    }
    const [sb, st] = stem(h);
    polyline(glow, [sb, st], 0.5 * s, col(P.main, 0.2 * a));
    polyline(glow, [sb, st], 1.2, col(P.core, 0.9 * a));
  }
};

/** Points of a heart centred on `c`, half width ~`s`. */
const heartPts = (c: Pt, s: number, rot = 0, n = 28): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i * TAU) / n;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push(at(c, { x: x / 16, y: y / 16 + 0.15 }, rot, s));
  }
  return pts;
};

/** A cel heart: dark outline, main body, lighter inner heart, a bright lens, a thin rim on the left lobe; soft halo. */
const heartGlyph = (body: Graphics, glow: Graphics, c: Pt, s: number, rot: number, a: number): void => {
  if (s < 0.6 || a <= 0.01) return;
  fillPoly(body, heartPts(c, s * 1.24, rot), P.deep, 0.9 * a);
  fillPoly(body, heartPts(c, s, rot), P.main, a);
  fillPoly(body, heartPts(at(c, { x: 0, y: 0.04 }, rot, s), s * 0.55, rot), P.core, 0.4 * a);
  const rim = heartPts(c, s * 0.92, rot, 28).slice(18, 27);
  polyline(body, rim, 1, col(P.accent, 0.9 * a));
  const lens: Pt[] = [];
  for (let i = 0; i < 8; i++) lens.push(at(c, { x: -0.45 + 0.24 * Math.cos((i * TAU) / 8), y: 0.45 + 0.1 * Math.sin((i * TAU) / 8) }, rot, s));
  fillPoly(body, lens, P.core, 0.95 * a);
  for (const [r, al] of [[1.9, 0.07], [1.3, 0.16], [0.5, 0.35]] as const) {
    glow.fillColor = col(r < 1 ? P.core : P.main, al * a);
    glow.circle(c.x, c.y, r * s);
    glow.fill();
  }
};

// ---- drifting notes, hearts and glints -----------------------------------------------------------------------------------

interface Floater {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  rot: number;
  spin: number;
  delay: number;
  life: number;
  sway: number;
  ph: number;
  kind: "note" | "pair" | "heart" | "glint";
}

const mkFloaters = (c: Pt, n: number, kinds: Floater["kind"][], o: { s: [number, number]; up: [number, number]; side: number; spread: number; life: [number, number]; delay?: number }): Floater[] => {
  const out: Floater[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: c.x + rand(-o.spread, o.spread),
      y: c.y + rand(-o.spread * 0.4, o.spread * 0.4),
      vx: rand(-o.side, o.side),
      vy: rand(o.up[0], o.up[1]),
      s: rand(o.s[0], o.s[1]),
      rot: rand(-0.5, 0.5),
      spin: rand(-1.2, 1.2),
      delay: (o.delay ?? 0.12) * (i / Math.max(1, n)) + rand(0, 0.04),
      life: rand(o.life[0], o.life[1]),
      sway: rand(5, 14),
      ph: rand(0, TAU),
      kind: kinds[i % kinds.length],
    });
  }
  return out;
};

/** Plays floaters in the background on a body + glow canvas pair. */
const floaters = (layer: Layer, items: Floater[]): void => {
  const total = Math.max(...items.map((f) => f.delay + f.life)) + 0.02;
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  void over(layer, total, (t) => {
    body.g.clear();
    glow.g.clear();
    for (const f of items) {
      const age = t * total - f.delay;
      if (age < 0 || age > f.life) continue;
      const u = age / f.life;
      const a = Math.min(clamp(u / 0.15, 0, 1), clamp((1 - u) / 0.4, 0, 1));
      const pos = { x: f.x + f.vx * age + Math.sin(age * 6 + f.ph) * f.sway * u, y: f.y + f.vy * age };
      const s = f.s * (0.55 + 0.45 * ease.out(Math.min(1, u * 3)));
      if (f.kind === "heart") heartGlyph(body.g, glow.g, pos, s, f.rot * 0.5, a);
      else if (f.kind === "glint") glint4(glow.g, pos, s * 1.6 * (0.6 + 0.4 * Math.sin(age * 22 + f.ph) ** 2), f.rot + age * f.spin, P.core, a);
      else noteGlyph(body.g, glow.g, pos, s, f.rot + age * f.spin * 0.3, a, f.kind === "pair");
    }
  }).then(() => {
    body.done();
    glow.done();
  });
};

// ---- sound ribbons ---------------------------------------------------------------------------------------------------------

/** A wavy line a -> b between parameters u0..u1, the wave swelling in the middle. */
const ribbonPts = (a: Pt, b: Pt, amp: number, phase: number, u0: number, u1: number, n = 22): Pt[] => {
  const d = angleOf(a, b);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    const m = mix(a, b, u);
    const w = Math.sin(u * TAU * 1.5 + phase) * amp * Math.sin(u * Math.PI) ** 0.6;
    pts.push({ x: m.x - Math.sin(d) * w, y: m.y + Math.cos(d) * w });
  }
  return pts;
};

/** A ribbon along `pts` (tail first): dark under-shade, soft main body, near-white core, a thin silver rim. */
const drawRibbon = (body: Graphics, glow: Graphics, pts: Pt[], w: number, alpha: number): void => {
  if (alpha <= 0.01 || pts.length < 2) return;
  taper(body, pts, 1, w * 1.1, col(P.deep, 0.35 * alpha));
  taper(glow, pts, 1, w * 2.4, col(P.main, 0.16 * alpha));
  taper(glow, pts, 1, w * 1.2, col(P.main, 0.55 * alpha));
  taper(glow, pts, 0.6, w * 0.4, col(P.core, alpha));
  polyline(glow, pts, 1, col(P.accent, 0.7 * alpha));
};

// ---- the pieces every skill reuses -----------------------------------------------------------------------------------------

/** A damage hit: near-white flash, a 4-point star, sound crescents open toward the caster, sparks thrown back, notes and dust. */
const hit = (layer: Layer, to: Pt, from: Pt, k = 1): void => {
  const back = Math.hypot(to.x - from.x, to.y - from.y) > 4 ? angleOf(to, from) : UP;
  flash(layer, to, [P.core], 50 * k, 150 * k, 0.18, 1);
  flash(layer, to, [P.main], 100 * k, 220 * k, 0.32, 0.6);
  star(layer, to, 34 * k, [P.core, P.accent], 0.26, 0.35, 0, 0.95);
  star(layer, to, 20 * k, [P.accent, P.core], 0.22, 0.35 + Math.PI / 4, 0, 0.8);
  for (let i = 0; i < 3; i++) arc(layer, to, (14 + i * 15) * k, back - 0.95, back + 0.95, 4.5 * k, [P.core, P.accent], 0.12 + i * 0.06, 0.95 - i * 0.2);
  sparks(layer, to, Math.round(10 * k), [P.core, P.accent, P.main], [200, 480], { angle: [back - 1.2, back + 1.2] });
  void dust(layer, to, P, Math.round(10 * k), 18);
  floaters(layer, mkFloaters({ x: to.x, y: to.y + 10 }, Math.round(2 + k), ["note", "glint", "pair"], { s: [4.5 * k, 7 * k], up: [50, 110], side: 40, spread: 14, life: [0.5, 0.8], delay: 0.08 }));
};

/** Soft landing of a heal on `to`: a glow (no flash, no thrown sparks), hearts and glints rising, dust going up. */
const healLand = (layer: Layer, to: Pt): void => {
  flash(layer, to, [P.main], 60, 130, 0.42, 0.5);
  flash(layer, to, [P.core], 30, 70, 0.22, 0.6);
  void dust(layer, to, P, 8, 24);
  floaters(layer, mkFloaters({ x: to.x, y: to.y - 20 }, 4, ["heart", "glint", "heart", "note"], { s: [5, 8], up: [55, 100], side: 22, spread: 22, life: [0.55, 0.85], delay: 0.1 }));
};

/** Fan Love on the heal hop: hearts and notes fly along a lob to the ally, then land softly. Resolves on arrival. */
const healHop = async (layer: Layer, h: Hop, secs: number): Promise<void> => {
  if (dist(h.from, h.to) > 24) {
    const path: Path = lob(h.from, h.to, 46);
    const body = canvas(layer, false);
    const glow = canvas(layer, true);
    await over(layer, secs, (t) => {
      body.g.clear();
      glow.g.clear();
      for (let k = 0; k < 3; k++) {
        const u = clamp((t - k * 0.14) / 0.72, 0, 1);
        if (u <= 0) continue;
        const p = path(ease.inOut(u));
        if (k === 1) noteGlyph(body.g, glow.g, p, 4.5, 0.2 + u * 2, 1);
        else heartGlyph(body.g, glow.g, p, k === 0 ? 10 : 7, Math.sin(u * 9) * 0.25, 1);
        emit(layer, p, { color: [P.accent, P.main], kind: "dot", life: [0.2, 0.4], size: [5, 1], alpha: 0.9, speed: [8, 40], angle: [0, TAU], drag: 2 });
      }
    });
    body.done();
    glow.done();
  } else await wait(layer, secs * 0.5);
  healLand(layer, h.to);
};

/** A note forming at `c` (grows with a quiver while motes are pulled in); resolves when it is whole. */
const formNote = async (layer: Layer, c: Pt, s: number, secs: number, pair: boolean): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  flash(layer, c, [P.deep], s * 5, s * 9, secs + 0.1, 0.5);
  await over(layer, secs, (t) => {
    body.g.clear();
    glow.g.clear();
    const k = ease.out(t);
    noteGlyph(body.g, glow.g, { x: c.x + Math.sin(t * 40) * (1 - t) * 2, y: c.y }, s * (0.25 + 0.75 * k), -0.12 + (1 - k) * 0.6, Math.min(1, t * 4), pair);
    const a = rand(0, TAU);
    const r = s * rand(3.5, 5);
    emit(layer, polar(c, a, r), { color: [P.accent, P.core, P.main], kind: "dot", life: [0.14, 0.18], size: [6, 2], alpha: 1, speed: [r * 6, r * 7], angle: [a + Math.PI, a + Math.PI] });
  });
  body.done();
  glow.done();
  flash(layer, c, [P.core], s * 3, s * 6, 0.12, 0.9);
};

/** A note flying along `path` with a swooshing ribbon behind it; resolves on contact. */
const noteFlight = async (layer: Layer, path: Path, secs: number, s: number, pair: boolean, ribbon: number): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  const trail: Pt[] = [];
  await over(layer, secs, (t) => {
    const u = ease.inOut(t);
    const p = path(u);
    trail.push(p);
    if (trail.length > 16) trail.shift();
    body.g.clear();
    glow.g.clear();
    drawRibbon(body.g, glow.g, trail, ribbon, 0.9);
    noteGlyph(body.g, glow.g, p, s, Math.sin(t * 7) * 0.25 - 0.1, 1, pair);
    emit(layer, p, { color: [P.accent, P.main, P.core], kind: "dot", life: [0.2, 0.4], size: [5, 1], alpha: 0.9, speed: [10, 60], angle: [0, TAU], drag: 2 });
  });
  body.done();
  glow.done();
};

/** The note skills (basic and Q): a note forms by her, flies to the target; a bounce hop leaves the previous target in an arc. */
const noteSkill = async (ctx: VfxCtx, cfg: { s: number; pair: boolean; form: number; fly: number; k: number; ribbon: number; bounceK: number }): Promise<void> => {
  const hops = hopsOf(ctx);
  let first = true;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") {
      await healHop(ctx.layer, h, 0.12);
      ctx.onBeat?.(i);
      continue;
    }
    if (first) {
      const aim = angleOf(h.from, h.to);
      const start = polar(h.from, aim, 46);
      await formNote(ctx.layer, start, cfg.s, cfg.form, cfg.pair);
      await noteFlight(ctx.layer, lob(start, h.to, 16), cfg.fly, cfg.s, cfg.pair, cfg.ribbon);
      hit(ctx.layer, h.to, h.from, cfg.k);
    } else {
      await noteFlight(ctx.layer, lob(h.from, h.to, 70), cfg.fly, cfg.s * 0.75, cfg.pair, cfg.ribbon * 0.8);
      hit(ctx.layer, h.to, h.from, cfg.bounceK);
    }
    first = false;
    ctx.onBeat?.(i);
  }
};

// ---- the skills ------------------------------------------------------------------------------------------------------------

/** Basic: a small beamed pair of notes flicked at the enemy; one beat per hop (the Fan Love heal follows as a heal hop). */
const basic = (ctx: VfxCtx): Promise<void> => noteSkill(ctx, { s: 5.5, pair: true, form: 0.09, fly: 0.2, k: 0.6, ribbon: 4, bounceK: 0.5 });

/** Q Encore Note: one big note, a ribbon swoosh, and a second smaller flight for the bounce hop. */
const encore = (ctx: VfxCtx): Promise<void> => noteSkill(ctx, { s: 12, pair: false, form: 0.18, fly: 0.24, k: 1, ribbon: 8, bounceK: 0.75 });

/** P Fan Love: a heart blooms above her, then hearts and notes flow to each ally the engine healed. */
const fanLove = async (ctx: VfxCtx): Promise<void> => {
  const hops = ctx.hops?.length ? ctx.hops : (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "heal" as const }));
  const src = { x: ctx.from.x, y: ctx.from.y + 95 };
  const body = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer, true);
  flash(ctx.layer, src, [P.main], 40, 130, 0.4, 0.5);
  await over(ctx.layer, 0.2, (t) => {
    body.g.clear();
    glow.g.clear();
    const k = ease.out(t);
    heartGlyph(body.g, glow.g, src, 15 * (0.2 + 0.8 * k) * (1 + 0.1 * Math.sin(t * 14)), 0, Math.min(1, t * 4));
    const a = rand(0, TAU);
    emit(ctx.layer, polar(src, a, 48), { color: [P.accent, P.core], kind: "dot", life: [0.14, 0.16], size: [6, 2], alpha: 1, speed: [300, 330], angle: [a + Math.PI, a + Math.PI] });
  });
  body.done();
  glow.done();
  star(ctx.layer, src, 22, [P.core, P.accent], 0.22, 0.2, 0, 0.9);
  for (let i = 0; i < hops.length; i++) {
    await healHop(ctx.layer, { ...hops[i], from: src }, 0.2);
    ctx.onBeat?.(i);
  }
};

/** Runs ribbons from `a` to each of `ends` (wavy, staggered); each ends with a small note at its head. Resolves when all landed. */
const ribbons = async (layer: Layer, a: Pt, ends: Pt[], secs: number, stag: number): Promise<void> => {
  const body = canvas(layer, false);
  const glow = canvas(layer, true);
  const total = secs + stag * ends.length;
  await over(layer, total, (t) => {
    body.g.clear();
    glow.g.clear();
    ends.forEach((b, j) => {
      const e = (t * total - j * stag) / secs;
      if (e <= 0) return;
      const u1 = clamp(e, 0, 1);
      const u0 = clamp(e - 0.55, 0, 1);
      const fade = 1 - ramp(e, 0.85, 1.15);
      const pts = ribbonPts(a, b, 18 + (j % 3) * 4, j * 1.3 + e * 4, u0, u1);
      drawRibbon(body.g, glow.g, pts, 7, fade);
      if (e < 1) noteGlyph(body.g, glow.g, pts[pts.length - 1], 5, Math.sin(e * 9 + j) * 0.3, fade, j % 2 === 0);
    });
  });
  body.done();
  glow.done();
};

/** E Healing Ballad: a breath, one wavy sound ribbon per enemy, then each lands in engine order (hearts between for the heals). */
const ballad = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const foes = hops.filter((h) => h.kind !== "heal").map((h) => h.to);
  await charge(ctx.layer, ctx.from, P, 0.12, 50);
  await ribbons(ctx.layer, polar(ctx.from, UP, 30), foes, 0.26, 0.03);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await healHop(ctx.layer, h, 0.09);
    else {
      hit(ctx.layer, h.to, h.from, 1);
      await wait(ctx.layer, 0.03);
    }
    ctx.onBeat?.(i);
  }
};

/** A slanted stage spotlight dropping on `to`: grows downward, lands, then fades behind. Resolves on landing. */
const spotlight = (layer: Layer, to: Pt, side: number, k: number): Promise<void> =>
  new Promise<void>((resolve) => {
    const c = canvas(layer, true);
    const top = { x: to.x + side * 90, y: to.y + 320 };
    const grow = 0.12;
    const hold = 0.3;
    let landed = false;
    void over(layer, grow + hold, (t) => {
      const T = t * (grow + hold);
      const u = ease.out(ramp(T, 0, grow));
      c.g.clear();
      const fade = 1 - ramp(T, grow, grow + hold);
      softBeam(c.g, top, mix(top, to, u), P, 46 * k, fade);
      glint4(c.g, mix(top, to, u), 16 * k * fade, T * 6, P.core, fade);
      if (!landed && T >= grow) {
        landed = true;
        resolve();
      }
    }).then(() => {
      c.done();
      if (!landed) resolve();
    });
  });

/** R Grand Concert: a great beamed note blooms over her, then a spotlight lands on every enemy in turn. Biggest of her kit. */
const concert = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const k = ctx.power;
  const top = { x: ctx.from.x, y: ctx.from.y + 110 };
  await formNote(ctx.layer, top, 20, 0.3, true);
  flash(ctx.layer, top, [P.core], 120, 260, 0.2, 1);
  floaters(ctx.layer, mkFloaters(top, 8, ["note", "pair", "glint", "heart"], { s: [7, 11], up: [40, 100], side: 120, spread: 30, life: [0.7, 1], delay: 0.2 }));
  let j = 0;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") await healHop(ctx.layer, h, 0.12);
    else {
      await spotlight(ctx.layer, h.to, j % 2 ? 1 : -1, k * 0.8);
      hit(ctx.layer, h.to, h.from, k);
      floaters(ctx.layer, mkFloaters({ x: h.to.x, y: h.to.y + 20 }, 5, ["pair", "note", "glint"], { s: [8, 12], up: [70, 140], side: 55, spread: 20, life: [0.6, 0.95], delay: 0.08 }));
      j++;
    }
    ctx.onBeat?.(i);
  }
  void burst(ctx.layer, ctx.rows.foe[2] ?? ctx.from, 14, { color: P.dust ?? [P.accent], kind: "dot", life: [0.5, 1], size: [7, 1], alpha: 0.9, speed: [20, 110], angle: [UP - 1.2, UP + 1.2], drag: 1.2, spread: 160 });
};

registerSkillVfx(basicKey("tiffany"), basic);
registerSkillVfx(skillKey("tiffany", "p"), fanLove);
registerSkillVfx(skillKey("tiffany", "q"), encore);
registerSkillVfx(skillKey("tiffany", "e"), ballad);
registerSkillVfx(skillKey("tiffany", "r"), concert);
