// Seluna v1 — Trăng Tròn Dần. Icon P: faceted gold/lilac star and curling moonlight;
// basic: a small star trace; Q: icon Q's comet delivered to an ALLY; E: icon E's open petal ribbon;
// R: icon R's great star dividing its light between allies. No weapons, shield domes or persistent objects.
// Code owns dark rims, white cores, charge, target-centred contact and fast fade (VFX.md 13–15).
// Optional painted accents: resources/vfx/seluna-v1/{star,moon,petal,full-moon}.png, upright and centred.
// Their original colours/proportions survive; missing or still-loading files use the code silhouettes.
import { type Graphics, type SpriteFrame } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, lob, over, polar, shift, TAU, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, piece, pose } from "./malus-common";
import { defineVariant } from "./index";

type Shape = "star" | "moon" | "petal" | "full-moon";
const ROOT = "vfx/seluna-v1";
const art = new Map<Shape, SpriteFrame>();
const shapes: Shape[] = ["star", "moon", "petal", "full-moon"];

/** Empty engine hops stay empty. A direct gallery play only uses its explicit targets. */
const hopsOf = (ctx: VfxCtx, kind: Hop["kind"] = "heal"): Hop[] =>
  ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind }));

const polygon = (g: Graphics, points: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** Light silhouettes, not expanding geometric rings. The full Moon uses the R icon's eight-point star. */
const silhouette = (g: Graphics, shape: Shape, r: number, color: number, alpha: number): void => {
  if (shape === "petal") {
    g.fillColor = col(color, alpha);
    g.moveTo(-r, 0);
    g.bezierCurveTo(-r * 0.3, r * 0.5, r * 0.6, r * 0.35, r, 0);
    g.bezierCurveTo(r * 0.1, -r * 0.3, -r * 0.5, -r * 0.25, -r, 0);
    g.fill();
  } else if (shape === "moon") {
    g.fillColor = col(color, alpha);
    g.moveTo(r * 0.55, r * 0.85);
    g.bezierCurveTo(-r * 1.3, r * 0.9, -r * 1.3, -r * 0.9, r * 0.55, -r * 0.85);
    g.bezierCurveTo(-r * 0.45, -r * 0.5, -r * 0.45, r * 0.5, r * 0.55, r * 0.85);
    g.fill();
  } else {
    polygon(g, Array.from({ length: 16 }, (_, i) => {
      const radius = i % 2 ? r * 0.2 : i % 4 ? r * 0.62 : r;
      return polar({ x: 0, y: 0 }, i * TAU / 16, radius);
    }), color, alpha);
  }
};

/** One owned, disposable shape. The optional sprite never replaces the code energy/core. */
const lightShape = (ctx: VfxCtx, shape: Shape, radius: number) => {
  const { layer, palette: p } = ctx;
  const rim = canvas(layer, false);
  const frame = art.get(shape);
  const body = frame ? piece(layer, `${ROOT}/${shape}`, radius * 2, false,
    radius * 2 * frame.originalSize.height / frame.originalSize.width) : null;
  const light = canvas(layer);
  return {
    place: (at: Pt, scale: number, alpha: number, rotation = 0, heat = 0): void => {
      for (const c of [rim, light]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = rotation * 180 / Math.PI;
        c.g.node.setScale(scale, scale, 1);
      }
      // The fallback has a dark material edge; a painted object keeps its own outline and colour.
      if (!body) {
        silhouette(rim.g, shape, radius * 1.08, p.deep, alpha * 0.9);
        silhouette(rim.g, shape, radius, p.main, alpha);
        silhouette(rim.g, shape, radius * 0.72, p.accent, alpha * 0.65);
      } else pose(body, at, rotation, scale, alpha);
      silhouette(light.g, shape, radius * 0.92, p.main, alpha * 0.25);
      silhouette(light.g, shape, radius * 0.42, p.core, alpha * (0.7 + 0.3 * heat));
      light.g.lineWidth = 1;
      light.g.strokeColor = col(p.core, alpha * 0.85);
      light.g.moveTo(-radius * 0.4, 0);
      light.g.lineTo(radius * 0.4, 0);
      light.g.stroke();
    },
    done: (): void => { if (body) drop(body); rim.done(); light.done(); },
  };
};

const charge = async (ctx: VfxCtx, at: Pt, secs: number, shape: Shape, size: number): Promise<void> => {
  const s = lightShape(ctx, shape, size);
  const sparks = [0, 1, 2].map(() => lightShape(ctx, "star", 6));
  try {
    await over(ctx.layer, secs, (t) => {
      s.place(at, 0.25 + 0.75 * ease.in(t), t, 0, t);
      sparks.forEach((spark, i) => spark.place(polar(at, UP + i * TAU / 3, 62 * (1 - ease.in(t))),
        0.6 + 0.4 * t, Math.sin(Math.PI * t)));
    });
  } finally { s.done(); sparks.forEach((s) => s.done()); }
};

/** Every contact starts at the exact hop target; gentle rising petals distinguish heals from damage. */
const contact = (ctx: VfxCtx, at: Pt, from: Pt, weight: number, damage = false): void => {
  const { layer, palette: p } = ctx;
  const dir = Math.hypot(at.x - from.x, at.y - from.y) > 1 ? Math.atan2(at.y - from.y, at.x - from.x) : UP;
  const flash = canvas(layer);
  void over(layer, 0.14, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(p.core, (damage ? 0.7 : 0.35) * weight * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    flash.g.fill();
  }).finally(() => flash.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.16, (t) => {
      const push = Math.sin(t * TAU * 2) * (damage ? 5 : 2) * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
    }).finally(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const star = lightShape(ctx, "star", 46 * weight);
  const petals = [0, 1, 2, 3].map(() => lightShape(ctx, "petal", 12 * weight));
  void over(layer, 0.28, (t) => {
    const fade = (1 - t) ** 2;
    star.place(at, 0.65 + 0.45 * ease.out(t), fade, 0, 1 - t);
    petals.forEach((petal, i) => {
      const a = dir + (i - 1.5) * 0.4;
      const end = polar(at, a, (38 + i * 9) * weight * ease.out(t));
      petal.place(shift(end, 0, damage ? 0 : 30 * t), 1 - 0.45 * t, fade, a + t * 0.4);
    });
  }).finally(() => { star.done(); petals.forEach((s) => s.done()); });
};

/** A comet for Q/basic, or an open braid of gold petals for E. Never a closed shield. */
const deliver = async (ctx: VfxCtx, h: Hop, style: "comet" | "ribbon", secs: number, size: number): Promise<void> => {
  const s = lightShape(ctx, style === "comet" ? "star" : "petal", size);
  const ribbon = style === "ribbon" ? [lightShape(ctx, "petal", size * 0.8), lightShape(ctx, "petal", size * 0.6)] : [];
  const line = canvas(ctx.layer);
  const dark = canvas(ctx.layer, false);
  const path = lob(h.from, h.to, style === "comet" ? 55 : -32);
  try {
    await over(ctx.layer, secs, (t) => {
      const u = ease.inOut(t);
      const at = path(u);
      const tail = path(Math.max(0, u - 0.18));
      const dir = Math.atan2(at.y - tail.y, at.x - tail.x);
      for (const c of [line, dark]) c.g.clear();
      dark.g.lineWidth = style === "comet" ? 11 : 15;
      dark.g.strokeColor = col(ctx.palette.deep, 0.8);
      dark.g.moveTo(tail.x, tail.y); dark.g.lineTo(at.x, at.y); dark.g.stroke();
      softBeam(line.g, tail, at, ctx.palette, style === "comet" ? 7 : 11, 0.8);
      s.place(at, 0.8 + 0.2 * Math.sin(Math.PI * t), 1, style === "comet" ? 0 : dir, 0.5);
      ribbon.forEach((petal, i) => {
        const pos = path(Math.max(0, u - 0.06 * (i + 1)));
        petal.place(shift(pos, 0, Math.sin(t * Math.PI * 3 + i * Math.PI) * 10 * Math.sin(Math.PI * t)), 1, 0.8, dir);
      });
    });
  } finally { s.done(); ribbon.forEach((s) => s.done()); line.done(); dark.done(); }
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx, "damage");
  if (!hops.length) return;
  await charge(ctx, hops[0].from, 0.1, "star", 13);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await deliver(ctx, h, "comet", 0.2, 12);
    contact(ctx, h.to, h.from, 0.6, h.kind === "damage");
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.12);
};

/** Storage has no spending animation. On a no-hit trigger only the Moon icon position glints. */
const moonStored = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx, shift(ctx.from, 0, 92), 0.18, "moon", 20);
  hopsOf(ctx).forEach((_hop, i) => ctx.onBeat?.(i));
};

/** The small Standby heal travels to the engine's lowest-HP ally without releasing the Moon. */
const moonRise = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) {
    await moonStored(ctx);
    return;
  }
  await charge(ctx, hops[0].from, 0.1, "star", 15);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await deliver(ctx, h, "ribbon", 0.16, 10);
    contact(ctx, h.to, h.from, 0.55);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.1);
};

const heal = async (ctx: VfxCtx, quick: boolean): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  // One third peels off the stored light; the passive itself never runs this release.
  await charge(ctx, hops[0].from, quick && ctx.meta?.answer ? 0.1 : 0.16, "moon", 30);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await deliver(ctx, h, quick ? "ribbon" : "comet", quick ? 0.22 : 0.28, 24);
    contact(ctx, h.to, h.from, 1);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.16);
};

/** R divides the light among engine-selected allies. No fabricated row targets, extra heals or shield layer. */
const fullMoon = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.28, "full-moon", 58);
  const crown = lightShape(ctx, "full-moon", 58);
  void over(ctx.layer, 0.3, (t) => crown.place(ctx.from, 1 - 0.6 * t, (1 - t) ** 2, 0, 1 - t))
    .finally(() => crown.done());
  // Equal flight lengths in time and ordered staggering preserve engine beat order at any distance.
  await Promise.all(hops.map(async (h, i) => {
    await wait(ctx.layer, i * 0.055);
    await deliver(ctx, h, "comet", 0.3, 29);
    contact(ctx, h.to, h.from, 1 + 0.3 * (ctx.power - 1));
    ctx.onBeat?.(i);
  }));
  await wait(ctx.layer, 0.16);
};

/** A single upward star at the status row hands Starblood over to the board's icon. */
const starblood = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await charge(ctx, h.to, 0.1, "star", 22);
    const s = lightShape(ctx, "star", 16);
    void over(ctx.layer, 0.22, (t) => s.place(shift(h.to, 0, 92 * ease.out(t)), 1 - 0.3 * t, 1 - t))
      .finally(() => s.done());
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.1);
};

defineVariant("seluna-v1", "seluna", "Trăng Tròn Dần: tích Trăng, sao hồi máu và dải cánh vàng", () => {
  for (const shape of shapes) void frameOf(`${ROOT}/${shape}`).then((frame) => {
    if (frame) art.set(shape, frame);
  });
  defineReactions({ "seluna.passive": "seluna_p", "seluna.standby": "seluna_standby", "seluna.starblood": "seluna_starblood" });
  registerSkillVfx(basicKey("seluna"), basic, "Đánh thường");
  registerSkillVfx(skillKey("seluna", "p"), moonRise, "Trăng Lên (P)");
  registerSkillVfx(skillKey("seluna", "q"), (ctx) => heal(ctx, false), "Ánh Trăng (Q)");
  registerSkillVfx(skillKey("seluna", "e"), (ctx) => heal(ctx, true), "Trăng Chở Che (E)");
  registerSkillVfx(skillKey("seluna", "r"), fullMoon, "Trăng Tròn (R)");
  registerSkillVfx("seluna_moon", moonStored, "Tích Trăng");
  registerSkillVfx("seluna_standby", moonRise, "Trăng Lên · hồi đầu lượt");
  registerSkillVfx("seluna_starblood", starblood, "Máu Sao · hồi vượt Máu tối đa");
});
