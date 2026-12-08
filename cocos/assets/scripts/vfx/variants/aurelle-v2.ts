// Aurelle v2, current kit and sealed art/aurelle/final (docs/VFX.md 13, 13.1, 15).
// Basic: card's white/gold light, a thin dart. P: p-lumen-study's open amber book drinks a gold mote.
// Q: q-light-bind's bronze spear wrapped in a broad gold ribbon, briefly at the target; shared Root owns the lasting CC.
// E: e-lucent-orb's cream/gold sun sphere, launched from the caster; optional team-mana metadata controls its size.
// R: r-sunbeam's huge upper-left diagonal light beam slams the target center. Fixed-cost R, no obsolete spend scaling.
// Painted objects keep their colors; all trails, cores, rims, flashes, directional bursts and motion are code.
// No movement in this kit: shared swap.ts keeps ownership of lift/slide. One beat per supplied hop, in order.
import { UITransform } from "cc";
import { angleOf, clamp, dist, ease, mix, over, polar, shift, TAU, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { taper } from "../shape";
import { boardCardAt } from "../swap";
import { dissolver } from "../fx/dissolve";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions, defineStackReactions } from "../reactions";
import type { Hop, Pt, VfxCtx, VfxMeta } from "../types";
import { drop, glint4, piece, pose, preload, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import "../scenarios/aurelle";

const ROOT = "vfx/aurelle-v2";
const ASPECT = { book: 118 / 256, bind: 353 / 256, orb: 253 / 256 };
type ObjectName = keyof typeof ASPECT;
type Light = { body: ReturnType<typeof canvas>; glow: ReturnType<typeof canvas> };

/** Explicit aspect also holds before asynchronous preload has finished. Bodies are never tinted or additive. */
const object = (ctx: VfxCtx, name: ObjectName, width: number): Piece => piece(ctx.layer, `${ROOT}/${name}`, width, false, width * ASPECT[name]);
const light = (ctx: VfxCtx): Light => ({ body: canvas(ctx.layer, false), glow: canvas(ctx.layer) });
const clear = (l: Light): void => { l.body.g.clear(); l.glow.g.clear(); };
const done = (l: Light): void => { l.body.done(); l.glow.done(); };
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

/** Same path, three layers: dark normal rim, saturated gold body, narrow near-white core. */
const ray = (l: Light, ctx: VfxCtx, pts: Pt[], width: number, alpha = 1): void => {
  const p = ctx.palette;
  taper(l.body.g, pts, width * 0.65, width, col(p.deep, alpha * 0.9));
  // the gold body is light too (additive), only the rim is normal blend
  taper(l.glow.g, pts, width * 0.46, width * 0.76, col(p.main, alpha * 0.85));
  taper(l.glow.g, pts, width * 0.3, width * 0.5, col(p.accent, alpha * 0.65));
  taper(l.glow.g, pts, Math.max(0.8, width * 0.08), Math.max(1.2, width * 0.13), col(p.core, alpha));
};

const dissolve = (ctx: VfxCtx, p: Piece, at: Pt, secs = 0.24, scale = 1): void => {
  const d = dissolver(p.sprite, p.op, { edge: ctx.palette.accent, width: 0.07, scale: 6 });
  void over(ctx.layer, secs, (t) => {
    pose(p, at, 0, scale * (1 - 0.1 * t), 1 - t);
    d.set(ease.in(t));
  }).then(() => drop(p));
};

/** Charge is three converging threads, never an expanding geometric ring. */
const charge = async (ctx: VfxCtx, at: Pt, secs: number, size = 48): Promise<void> => {
  const l = light(ctx);
  await over(ctx.layer, secs, (t) => {
    clear(l);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + 0.4;
      const head = polar(at, a, size * (1 - ease.in(t)));
      ray(l, ctx, [polar(head, a, 18 * (1 - t)), head], 4, Math.sin(t * Math.PI));
    }
    glint4(l.glow.g, at, 6 + 15 * t, 0, ctx.palette.core, t * 0.8);
  });
  done(l);
};

/** Local card push restores only its captured visual position; never changes game state. */
const jolt = (ctx: VfxCtx, at: Pt, dir: number, strength: number): void => {
  const card = boardCardAt(ctx.layer, at);
  if (!card) return;
  const base = { x: card.position.x, y: card.position.y, z: card.position.z };
  void over(ctx.layer, 0.2, (t) => {
    if (!card.isValid) return;
    const push = Math.sin(t * 25) * 7 * strength * (1 - t) ** 2;
    card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push, base.z);
  }).then(() => { if (card.isValid) card.setPosition(base.x, base.y, base.z); });
};

/** Every damage impact is centered on `at`; broad rays fly on along the incoming hit direction. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, strength: number): void => {
  const dir = angleOf(from, at);
  const card = boardCardAt(ctx.layer, at);
  const tr = card?.getComponent(UITransform);
  const w = tr?.width ?? 130;
  const h = tr?.height ?? 130;
  const flash = canvas(ctx.layer);
  void over(ctx.layer, 0.16, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(ctx.palette.core, 0.86 * (1 - t) ** 2);
    flash.g.roundRect(at.x - w / 2, at.y - h / 2, w, h, 10);
    flash.g.fill();
  }).then(() => flash.done());
  jolt(ctx, at, dir, strength);
  const l = light(ctx);
  void over(ctx.layer, 0.28, (t) => {
    clear(l);
    const fade = (1 - t) ** 2;
    // The impact is the biggest, brightest frame (VFX.md 13): seven gold rays thrown well past the card along the hit,
    // three short ones kicked back, and a big four-point star of light on the card centre.
    for (let i = 0; i < 7; i++) {
      const a = dir + (i - 3) * 0.3;
      const reach = (80 + (i % 2 ? 30 : 70) - Math.abs(i - 3) * 8) * strength * ease.out(Math.min(1, t * 1.6));
      ray(l, ctx, [polar(at, a, reach * 0.2), polar(at, a, reach)], (16 - (i % 2) * 5) * strength * (1 - t), fade);
    }
    for (let i = 0; i < 3; i++) {
      const a = dir + Math.PI + (i - 1) * 0.6;
      const reach = 55 * strength * ease.out(Math.min(1, t * 2));
      ray(l, ctx, [polar(at, a, reach * 0.25), polar(at, a, reach)], 9 * strength * (1 - t), fade);
    }
    // A cross centres the brightest point, independent of any sprite crop.
    const star = 1 - 0.6 * t;
    glint4(l.body.g, at, 92 * strength * star, dir, ctx.palette.deep, fade);
    glint4(l.glow.g, at, 80 * strength * star, dir, ctx.palette.main, fade);
    glint4(l.glow.g, at, 58 * strength * star, dir, ctx.palette.core, fade);
  }).then(() => done(l));
};

/** Defensive non-damage hop handling: warm rising light or inward seams, without damage flash/shake. */
const support = async (ctx: VfxCtx, h: Hop, i: number): Promise<boolean> => {
  if (h.kind === "damage") return false;
  const l = light(ctx);
  await over(ctx.layer, 0.18, (t) => {
    clear(l);
    for (const side of [-1, 1]) {
      const x = h.kind === "heal" ? side * 22 : side * (70 - 18 * ease.out(t));
      const at = shift(h.to, x, h.kind === "heal" ? -25 + 50 * t : 0);
      ray(l, ctx, [shift(at, 0, -20), shift(at, 0, 20)], 4, Math.sin(t * Math.PI));
    }
  });
  done(l);
  ctx.onBeat?.(i);
  return true;
};

/** Gold dart or ribbon. Endpoint is exactly the engine hop's target, including redirected/copied skills. */
const flight = async (ctx: VfxCtx, from: Pt, to: Pt, secs: number, width: number, ribbon = false): Promise<void> => {
  const l = light(ctx);
  const dir = angleOf(from, to);
  await over(ctx.layer, secs, (t) => {
    clear(l);
    const u = ease.in(t);
    const pts = Array.from({ length: 9 }, (_, i) => {
      const k = Math.max(0, u - 0.3 + i * 0.3 / 8);
      const at = mix(from, to, k);
      return ribbon ? polar(at, dir + Math.PI / 2, Math.sin((u - k) * 22) * 13) : at;
    });
    ray(l, ctx, pts, width);
    glint4(l.glow.g, mix(from, to, u), 9, dir, ctx.palette.core, 1);
  });
  done(l);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    await charge(ctx, h.from, 0.1, 30);
    await flight(ctx, h.from, h.to, 0.22, 5);
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 0.6);
  }
  await wait(ctx.layer, 0.1);
};

/** Lumen Study is an AP gain, never a heal or an attack. `from` is Aurelle for the passive/no-hop entry. */
const study = async (ctx: VfxCtx): Promise<void> => {
  const recipients = ctx.hops !== undefined ? ctx.hops.map((h) => h.to) : [ctx.from];
  for (const [i, at] of recipients.entries()) {
    const book = object(ctx, "book", 124);
    const l = light(ctx);
    await over(ctx.layer, 0.12, (t) => pose(book, at, 0, 0.7 + 0.3 * ease.out(t), t));
    const source = ctx.hops?.[i]?.from;
    const start = source && dist(source, at) > 12 ? source : shift(at, -55, 65);
    await over(ctx.layer, 0.22, (t) => {
      clear(l);
      const u = ease.in(t);
      const head = mix(start, at, u);
      ray(l, ctx, [mix(start, at, Math.max(0, u - 0.18)), head], 5);
      glint4(l.glow.g, head, 8, 0, ctx.palette.core, 1);
    });
    done(l);
    ctx.onBeat?.(i);
    const glint = canvas(ctx.layer);
    void over(ctx.layer, 0.18, (t) => {
      glint.g.clear();
      glint4(glint.g, at, 54 * (1 - 0.5 * t), 0, ctx.palette.core, 1 - t);
    }).then(() => glint.done());
    dissolve(ctx, book, at, 0.2);
  }
  await wait(ctx.layer, 0.1);
};

const lightBind = async (ctx: VfxCtx): Promise<void> => {
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    await charge(ctx, h.from, ctx.meta?.answer ? 0.1 : 0.16);
    await flight(ctx, h.from, h.to, 0.24, 22, true);
    // This is the icon's one-shot binding illustration, not a second persistent Root look.
    const bind = object(ctx, "bind", 104);
    await over(ctx.layer, 0.1, (t) => pose(bind, h.to, 0, 1.12 - 0.12 * ease.out(t), t));
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 1);
    dissolve(ctx, bind, h.to, 0.24);
  }
  await wait(ctx.layer, 0.12);
};

/** Optional caller metadata; never infer M from damage/AP or read live match state. `spend` is a preview fallback for E only. */
type ManaMeta = VfxMeta & { manaSpentThisTurn?: number; teamManaSpentThisTurn?: number };
export const aurelleOrbScale = (meta?: ManaMeta): number => {
  const mana = meta?.manaSpentThisTurn ?? meta?.teamManaSpentThisTurn ?? meta?.spend;
  return typeof mana === "number" && Number.isFinite(mana) ? 1 + 0.65 * clamp((mana - 25) / 120, 0, 1) : 1;
};

const lucentOrb = async (ctx: VfxCtx): Promise<void> => {
  const scale = aurelleOrbScale(ctx.meta);
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    const orb = object(ctx, "orb", 60 * scale);
    const l = light(ctx);
    await over(ctx.layer, 0.18, (t) => {
      clear(l);
      pose(orb, h.from, 0, 0.35 + 0.65 * ease.out(t), t);
      for (let j = 0; j < 3; j++) {
        const a = j * TAU / 3;
        const start = polar(h.from, a, 65 * (1 - t));
        ray(l, ctx, [start, mix(start, h.from, 0.4)], 4, Math.sin(t * Math.PI));
      }
    });
    const dir = angleOf(h.from, h.to);
    await over(ctx.layer, 0.28, (t) => {
      clear(l);
      const u = ease.in(t);
      const at = mix(h.from, h.to, u);
      pose(orb, at, 0, 1, 1);
      ray(l, ctx, [mix(h.from, h.to, Math.max(0, u - 0.22)), at], 10 * scale);
      glint4(l.glow.g, at, 13 * scale, dir, ctx.palette.core, 0.7);
    });
    done(l);
    ctx.onBeat?.(i);
    hit(ctx, h.to, h.from, 0.9 + (scale - 1) * 0.5);
    dissolve(ctx, orb, h.to, 0.22);
  }
  await wait(ctx.layer, 0.12);
};

const drawSunbeam = (l: Light, ctx: VfxCtx, top: Pt, end: Pt, width: number, alpha: number): void => {
  const p = ctx.palette;
  // A beam of LIGHT, not a slab: thin dark rim (normal blend) for contrast with the board, then everything else additive:
  // a wide soft halo, the gold body, and a broad white-hot core (icon R: white centre, gold edges).
  taper(l.body.g, [top, end], width * 0.62, width * 1.02, col(p.deep, alpha * 0.55));
  taper(l.glow.g, [top, end], width * 1.05, width * 1.6, col(p.main, alpha * 0.22));
  taper(l.glow.g, [top, end], width * 0.6, width * 0.98, col(p.main, alpha * 0.75));
  taper(l.glow.g, [top, end], width * 0.42, width * 0.7, col(p.accent, alpha * 0.6));
  taper(l.glow.g, [top, end], width * 0.18, width * 0.34, col(p.core, alpha));
  for (const offset of [-0.32, 0.29]) {
    const a = angleOf(top, end) + Math.PI / 2;
    softBeam(l.glow.g, polar(top, a, width * offset), polar(end, a, width * offset * 0.5), ctx.palette, 7, alpha * 0.6);
  }
};

const sunbeam = async (ctx: VfxCtx): Promise<void> => {
  const weight = 1.2 + 0.25 * clamp(ctx.power - 1, 0, 1);
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (await support(ctx, h, i)) continue;
    await charge(ctx, h.from, 0.26, 65);
    const top = shift(h.to, -200, 300);
    await flight(ctx, h.from, top, 0.14, 6);
    const l = light(ctx);
    await over(ctx.layer, 0.16, (t) => {
      clear(l);
      drawSunbeam(l, ctx, top, mix(top, h.to, ease.in(t)), 88 * weight * (0.45 + t * 0.55), 1);
    });
    ctx.onBeat?.(i);
    hit(ctx, h.to, top, weight);
    // Fast tail is background; the queue releases within 0.12 s of the final beat.
    void over(ctx.layer, 0.24, (t) => {
      clear(l);
      drawSunbeam(l, ctx, top, h.to, 100 * weight * (1 - t * 0.85), (1 - t) ** 2);
    }).then(() => done(l));
  }
  await wait(ctx.layer, 0.12);
};

defineVariant("aurelle-v2", "aurelle", "Ánh sáng học viện · icon niêm phong, Q trói, E tích mana, R tia chéo", () => {
  preload(Object.keys(ASPECT).map((name) => `${ROOT}/${name}`));
  registerSkillVfx(basicKey("aurelle"), basic, "Đánh thường · tia sáng");
  registerSkillVfx(skillKey("aurelle", "p"), study, "Nội tại · Lumen Study");
  registerSkillVfx(skillKey("aurelle", "q"), lightBind, "Q · Light Bind");
  registerSkillVfx(skillKey("aurelle", "e"), lucentOrb, "E · Lucent Orb");
  registerSkillVfx(skillKey("aurelle", "r"), sunbeam, "R · Sunbeam");
  // The current engine mutates AP on manaSpent without emitting a hit/status. Ready for that caller's reaction dispatch.
  registerSkillVfx("aurelle_study", study, "Học ánh sáng · mana đồng đội");
  defineReactions({ "aurelle.passive": "aurelle_study" });
  // Lumen AP gained from team mana: no hit, the match screen plays it when the stack grows (screens/match-fx.ts).
  defineStackReactions({ "aurelle.lumen": "aurelle_study" });
});
