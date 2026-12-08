// Zephyra v1, approved shield-only kit (2026-12-02), VFX.md 13–15.
// Icon P: white/jade feather riding wind; basic: one small feather; P: feather relay / Standby gift.
// Icon Q: sweeping jade currents, closing as a broad shield instead of an offensive tornado.
// Icon E: quick inward currents around a gold eye; icon R: white/jade wings opening into a team storm.
// Split: painted feather and wings retain their colours; currents, shields, core, rim, flash and motion are code.
// Optional sprites: tailwind-feather, gale-feather, eye-feather, embrace-wing (the painter's split.md).
// Missing art uses the silhouettes below; light and shield contours remain code in either case.
// Wind, attack speed and R's two-turn duration belong to status icons. No lasting objects, heals or CC.
import type { Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, piece, pose, ramp } from "./malus-common";
import { defineVariant } from "./index";

type Feather = "tailwind-feather" | "gale-feather" | "eye-feather";
type Shape = Feather | "embrace-wing";
type Ward = "tailwind" | "gale" | "eye" | "storm";
const ROOT = "vfx/zephyra-v1";
const artSizes = new Map<Shape, { w: number; h: number }>();

/** A bent feather silhouette pointing right. No weapon or geometric ring. */
const feather = (g: Graphics, width: number, height: number, color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(-width * 0.5, -height * 0.12);
  g.bezierCurveTo(-width * 0.2, height * 0.65, width * 0.25, height * 0.6, width * 0.5, height * 0.12);
  g.bezierCurveTo(width * 0.1, height * 0.05, -width * 0.05, -height * 0.55, -width * 0.5, -height * 0.12);
  g.close();
  g.fill();
};

/** Optional painted object, code dark rim and hot vein. Never tints the painted body. */
const plume = (ctx: VfxCtx, w: number, name: Feather = "tailwind-feather") => {
  const { layer, palette: p } = ctx;
  const body = canvas(layer, false);
  const size = artSizes.get(name);
  // The supplied feathers point diagonally up-right. Normalize their diagonal length and heading to the flight axis.
  const artWidth = size ? w * size.w / Math.hypot(size.w, size.h) : w;
  const artAngle = size ? (name === "tailwind-feather" ? 0.88 : Math.atan2(size.h, size.w)) : 0;
  const art = size ? piece(layer, `${ROOT}/${name}`, artWidth, false, artWidth * size.h / size.w) : null;
  const light = canvas(layer);
  return {
    place: (at: Pt, angle: number, scale: number, alpha: number): void => {
      for (const c of [body, light]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = angle * 180 / Math.PI;
        c.g.node.setScale(scale, scale);
      }
      feather(body.g, w * 1.08, w * 0.32, p.deep, alpha * 0.85);
      if (art) pose(art, at, angle - artAngle, scale, alpha);
      else {
        feather(body.g, w, w * 0.27, p.main, alpha);
        feather(body.g, w * 0.8, w * 0.15, p.core, alpha * 0.8);
      }
      light.g.strokeColor = col(p.core, alpha);
      light.g.lineWidth = 1.1;
      light.g.moveTo(-w * 0.42, -w * 0.03);
      light.g.quadraticCurveTo(0, w * 0.1, w * 0.46, w * 0.03);
      light.g.stroke();
    },
    done: (): void => { body.done(); light.done(); if (art) drop(art); },
  };
};

/** An open wind ribbon: a dark body, jade glow and thin white core. */
const ribbon = (g: Graphics, pts: Pt[], color: number, width: number, alpha: number): void => {
  if (pts.length < 2) return;
  g.strokeColor = col(color, alpha);
  g.lineWidth = width;
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((pt) => g.lineTo(pt.x, pt.y));
  g.stroke();
};

const current = (ctx: VfxCtx, seconds: number, path: (t: number) => Pt, width: number, name: Feather): Promise<void> => {
  const dark = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const p = ctx.palette;
  const f = plume(ctx, width > 5 ? 50 : 34, name);
  return over(ctx.layer, seconds, (t) => {
    dark.g.clear(); light.g.clear();
    const progress = ease.inOut(t);
    const pts = Array.from({ length: 18 }, (_, j) => path(Math.max(0, progress - (17 - j) * 0.012)));
    ribbon(dark.g, pts, p.deep, width + 3, 0.85);
    ribbon(light.g, pts, p.main, width, 0.7);
    ribbon(light.g, pts, p.core, 1.2, 1);
    f.place(path(progress), angleOf(path(Math.max(0, progress - 0.01)), path(Math.min(1, progress + 0.01))), 0.7 + 0.3 * Math.sin(Math.PI * t), 1);
  }).then(() => { dark.done(); light.done(); f.done(); });
};

const travel = (ctx: VfxCtx, from: Pt, to: Pt, seconds: number, width = 5, name: Feather = "tailwind-feather"): Promise<void> => {
  const dir = angleOf(from, to);
  return current(ctx, seconds, (t) => polar(mix(from, to, t), dir + UP, Math.sin(Math.PI * t) * 22), width, name);
};

const charge = (ctx: VfxCtx, at: Pt, seconds: number, size = 1, name: Feather = "tailwind-feather"): Promise<void> => {
  const f = plume(ctx, 62 * size, name);
  return over(ctx.layer, seconds, (t) => f.place(at, -0.5 + t * 0.7, 0.3 + 0.7 * ease.out(t), Math.min(1, t * 4)))
    .then(() => f.done());
};

/** All flashes and motion start at the actual recipient's centre; shields use a gentle seal, not a damage blast. */
const contact = (ctx: VfxCtx, at: Pt, from: Pt, shield: boolean, weight = 1, name: Feather = "tailwind-feather"): void => {
  const { layer, palette: p } = ctx;
  const dir = dist(from, at) > 2 ? angleOf(from, at) : UP;
  const c = canvas(layer);
  void over(layer, 0.15, (t) => {
    c.g.clear();
    c.g.fillColor = col(p.core, (shield ? 0.3 : 0.75) * (1 - t) ** 2);
    c.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    c.g.fill();
  }).then(() => c.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.18, (t) => {
      const move = Math.sin(t * 32) * (shield ? 2 : 5) * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * move, base.y + Math.sin(dir) * move);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  // Few broad wind tongues sweep along the arrival direction, never a radial damage explosion on a shield.
  const fs = [-0.55, 0.15, 0.65].map(() => plume(ctx, 38 * weight, name));
  void over(layer, 0.24, (t) => fs.forEach((f, i) => {
    const angle = dir + (i - 1) * 0.6;
    f.place(polar(at, angle, (shield ? 40 : 65) * ease.out(t)), angle, 0.7 + 0.4 * t, 1 - t);
  })).then(() => fs.forEach((f) => f.done()));
};

/** Closing currents, centred on the card. Q is a wide rising canopy; E a compact crossed wind eye. */
const ward = async (ctx: VfxCtx, h: Hop, beat: number, mode: Ward, seconds: number): Promise<void> => {
  const dark = canvas(ctx.layer, false);
  const light = canvas(ctx.layer);
  const p = ctx.palette;
  const k = mode === "tailwind" ? 0.65 : mode === "storm" ? 1 + 0.2 * Math.max(0, ctx.power - 1) : 1;
  const draw = (formation: number, alpha: number): void => {
    dark.g.clear(); light.g.clear();
    for (let n = 0; n < 3; n++) {
      const pts = Array.from({ length: 27 }, (_, i) => {
        const u = i / 26;
        const a = -Math.PI * 0.85 + u * Math.PI * 1.7;
        const spread = (1.45 - formation * 0.45) * k;
        if (mode === "eye") {
          const angle = a + n * Math.PI * 2 / 3;
          return shift(h.to, Math.cos(angle) * (65 - 27 * u) * spread, Math.sin(angle) * (65 - 27 * u) * spread);
        }
        return shift(h.to, Math.sin(a) * (70 - n * 9) * spread,
          (Math.cos(a) * 58 + (n - 1) * 22) * spread);
      });
      ribbon(dark.g, pts, p.deep, 9 * k, alpha * 0.9);
      ribbon(light.g, pts, p.main, 6 * k, alpha * 0.8);
      ribbon(light.g, pts, n === 1 && mode === "eye" ? p.accent : p.core, 1.2, alpha);
    }
  };
  await over(ctx.layer, seconds, (t) => draw(ease.out(t), Math.min(1, t * 5)));
  contact(ctx, h.to, h.from, true, k, mode === "gale" ? "gale-feather" : mode === "eye" ? "eye-feather" : "tailwind-feather");
  ctx.onBeat?.(beat);
  // No lingering shield object: the board owns its icon and numeric amount.
  void over(ctx.layer, 0.24, (t) => draw(1 + t * 0.2, (1 - t) ** 2))
    .then(() => { dark.done(); light.done(); });
};

/** No invented targets, and an explicit empty hop list remains empty. */
const hops = (ctx: VfxCtx, kind: Hop["kind"] = "shield"): Hop[] =>
  ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind }));

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hits = hops(ctx, "damage");
  if (!hits.length) return;
  await charge(ctx, ctx.from, 0.1, 0.6);
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    await travel(ctx, h.from, h.to, 0.22, 3);
    if (h.kind === "shield") await ward(ctx, h, i, "tailwind", 0.08);
    else { contact(ctx, h.to, h.from, false, 0.65); ctx.onBeat?.(i); }
  }
  await wait(ctx.layer, 0.12);
};

/** P is also the reaction fallback: preserve every relay's exact source and destination from the engine. */
const tailwind = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hops(ctx);
  if (!gifts.length) { await charge(ctx, ctx.from, 0.18, 0.6); return; }
  for (let i = 0; i < gifts.length; i++) {
    const h = gifts[i];
    await charge(ctx, h.from, 0.08, 0.6);
    await travel(ctx, h.from, h.to, 0.16);
    await ward(ctx, h, i, "tailwind", 0.1);
  }
  await wait(ctx.layer, 0.1);
};

const galeBurst = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hops(ctx);
  if (!gifts.length) return;
  await charge(ctx, ctx.from, 0.17, 1, "gale-feather");
  for (let i = 0; i < gifts.length; i++) {
    // The base grant and Wind expenditure are separate shield events, each with its own contact beat.
    await travel(ctx, gifts[i].from, gifts[i].to, i === 0 ? 0.23 : 0.1, 7, "gale-feather");
    await ward(ctx, gifts[i], i, "gale", i === 0 ? 0.16 : 0.1);
  }
  await wait(ctx.layer, 0.12);
};

const eyeOfTheStorm = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hops(ctx);
  if (!gifts.length) return;
  // Shared Quick ring has already played; the shield arrives immediately on the threatened ally.
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.04 : 0.08, 0.8, "eye-feather");
  for (let i = 0; i < gifts.length; i++) {
    await travel(ctx, gifts[i].from, gifts[i].to, 0.1, 7, "eye-feather");
    await ward(ctx, gifts[i], i, "eye", 0.08);
  }
  await wait(ctx.layer, 0.1);
};

/** R's icon wings unfold once on the caster; the actual shield shares follow engine order. */
const stormWings = (ctx: VfxCtx): Promise<void> => {
  const size = artSizes.get("embrace-wing");
  const wings = size ? [-1, 1].map((side) => ({ side,
    art: piece(ctx.layer, `${ROOT}/embrace-wing`, 90, false, 90 * size.h / size.w) })) : [];
  const feathers = wings.length ? [] : Array.from({ length: 8 }, () => plume(ctx, 78));
  const core = canvas(ctx.layer);
  return over(ctx.layer, 0.3, (t) => {
    const open = ease.out(t);
    const alpha = Math.min(1, t * 5) * (1 - ramp(t, 0.7, 1));
    wings.forEach(({ side, art }) => pose(art, shift(ctx.from, side * 40 * open, 12),
      -side * (1 - open) * 0.4, side * (0.35 + 0.65 * open), alpha, 0.35 + 0.65 * open));
    core.g.clear();
    for (const side of [-1, 1]) {
      const pts = [shift(ctx.from, 0, -20), shift(ctx.from, side * 20 * open, 18), shift(ctx.from, side * 70 * open, 50)];
      ribbon(core.g, pts, ctx.palette.main, 6, alpha * 0.6);
      ribbon(core.g, pts, ctx.palette.core, 1.2, alpha);
    }
    feathers.forEach((f, i) => {
      const side = i < 4 ? -1 : 1;
      const rank = i % 4;
      const angle = UP - side * (0.3 + rank * 0.23) * open;
      f.place(polar(ctx.from, angle, (28 + rank * 7) * open), angle, 0.65 + 0.35 * open, alpha);
    });
    if (t < 0.5) emit(ctx.layer, ctx.from, { color: [ctx.palette.core, ctx.palette.accent], kind: "blade",
      size: [12, 2], life: [0.1, 0.18], alpha: 0.5, speed: [20, 40], angle: [0, Math.PI] });
  }).then(() => { wings.forEach(({ art }) => drop(art)); core.done(); feathers.forEach((f) => f.done()); });
};

const tempest = async (ctx: VfxCtx): Promise<void> => {
  const gifts = hops(ctx);
  await stormWings(ctx);
  for (let i = 0; i < gifts.length; i++) {
    await travel(ctx, gifts[i].from, gifts[i].to, 0.1, 8);
    await ward(ctx, gifts[i], i, "storm", 0.1);
  }
  if (gifts.length) await wait(ctx.layer, 0.12);
};

defineVariant("zephyra-v1", "zephyra", "Gió chuyển Khiên: Gió Thuận, Gale Burst, Mắt Bão, Bão Lốc", () => {
  for (const name of ["tailwind-feather", "gale-feather", "eye-feather", "embrace-wing"] as const) {
    void frameOf(`${ROOT}/${name}`).then((frame) => {
      if (frame) artSizes.set(name, { w: frame.originalSize.width, h: frame.originalSize.height });
    });
  }
  registerSkillVfx(basicKey("zephyra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("zephyra", "p"), tailwind, "Gió Thuận (P)");
  registerSkillVfx(skillKey("zephyra", "q"), galeBurst, "Gale Burst (Q)");
  registerSkillVfx(skillKey("zephyra", "e"), eyeOfTheStorm, "Mắt Bão (E)");
  registerSkillVfx(skillKey("zephyra", "r"), tempest, "Bão Lốc (R)");
  registerSkillVfx("zephyra_relay", tailwind, "Khiên vỡ · chuyển Gió liền kề");
  registerSkillVfx("zephyra_standby", tailwind, "Đầu lượt · Khiên nhỏ");
  defineReactions({ "zephyra.p": "zephyra_p", "zephyra.relay": "zephyra_relay", "zephyra.standby": "zephyra_standby" });
});
