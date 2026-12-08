// Borvik v1, protector kit (2026-12-02). Basic: a short ice contact; P: paired armor facets;
// Q: a glacier wall; E: the blue ice / gold-braced shield of e-bulwark; R: a glacier fortress.
// Painted objects in resources/vfx/borvik-v1 retain their original colours and aspect ratio.
// Code owns dark rims, white cores, charge, target-centred impacts and fast fade (VFX.md 13–15).
// No lingering walls, CC, team-armor effects or card moves: statuses and shared lift/slide belong to the caller.
import { Color, type Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { reflectBack } from "../motifs";
import { angleOf, dist } from "../particles";
import { defineReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { dissolver } from "../fx/dissolve";
import { loadFxEffects } from "../fx/materials";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, ramp } from "./malus-common";
import { defineVariant } from "./index";

type Shape = "armor" | "wall" | "shield" | "fortress";
const ROOT = "vfx/borvik-v1";
// Painting contract: art/style-test/heroes/borvik/vfx/v1/split.md.
const ART: Record<Shape, string> = {
  armor: "armor-plate",
  wall: "glacier-panel",
  shield: "bulwark-shield",
  fortress: "fortress-spire",
};
const ready = new Map<Shape, { path: string; aspect: number }>();
const hopsOf = (ctx: VfxCtx, kind: Hop["kind"]): Hop[] =>
  ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind }));

const polygon = (g: Graphics, points: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** Each missing object still has its own readable silhouette; no missing-sprite placeholder. */
const outline = (shape: Shape): Pt[] => {
  const xy = shape === "shield"
    ? [[0, -0.5], [-0.43, -0.2], [-0.5, 0.3], [0, 0.5], [0.5, 0.3], [0.43, -0.2]]
    : shape === "armor"
      ? [[-0.4, -0.4], [-0.5, 0.24], [-0.1, 0.5], [0.42, 0.34], [0.5, -0.3], [0, -0.5]]
      : shape === "wall"
        ? [[-0.5, -0.5], [-0.5, 0.26], [-0.3, 0.42], [-0.16, 0.28], [0, 0.5], [0.19, 0.3], [0.4, 0.4], [0.5, 0.2], [0.5, -0.5]]
        : [[-0.5, -0.5], [-0.5, -0.1], [-0.3, -0.25], [-0.12, 0.1], [0.35, 0.5], [0.3, -0.12], [0.5, 0.02], [0.5, -0.5], [0, -0.4]];
  return xy.map(([x, y]) => ({ x, y }));
};

/** Normal painted body, code rim and additive core. All layers share a centre and lifecycle. */
const ice = (ctx: VfxCtx, shape: Shape, width: number, height: number) => {
  const { layer, palette: p } = ctx;
  const dark = canvas(layer, false);
  const asset = ready.get(shape);
  const h = asset ? width * asset.aspect : height;
  const rim = asset ? piece(layer, asset.path, width, false, h) : null;
  if (rim) rim.sprite.color = new Color((p.deep >> 16) & 255, (p.deep >> 8) & 255, p.deep & 255, 255);
  const body = asset ? piece(layer, asset.path, width, false, h) : null;
  const light = canvas(layer);
  const dissolve = body ? dissolver(body.sprite, body.op, { edge: p.core, width: 0.08 }) : null;
  const rimDissolve = rim ? dissolver(rim.sprite, rim.op, { edge: p.deep, width: 0.08 }) : null;
  const points = outline(shape).map((pt) => ({ x: pt.x * width, y: pt.y * h }));
  return {
    place: (at: Pt, scale: number, alpha: number, heat = 0, rad = 0, erosion = 0): void => {
      for (const c of [dark, light]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.setScale(scale, scale);
        c.g.node.angle = rad * 180 / Math.PI;
      }
      if (body && rim) {
        pose(rim, at, rad, scale * 1.06, alpha * 0.8);
        pose(body, at, rad, scale, alpha);
        dissolve?.set(erosion);
        rimDissolve?.set(erosion);
      } else {
        polygon(dark.g, points.map((pt) => ({ x: pt.x * 1.06, y: pt.y * 1.06 })), p.deep, alpha * 0.8);
        polygon(dark.g, points, p.main, alpha * 0.8);
        polygon(dark.g, [points[0], points[1], { x: 0, y: h * 0.3 }, { x: width * 0.12, y: -h * 0.25 }], p.accent, alpha * 0.65);
        light.g.strokeColor = col(p.accent, alpha * 0.8);
        light.g.lineWidth = 1;
        light.g.moveTo(points[0].x, points[0].y);
        points.slice(1).forEach((pt) => light.g.lineTo(pt.x, pt.y));
        light.g.close();
        light.g.stroke();
      }
      // A hot seam, not a tinted duplicate of the icon object.
      light.g.strokeColor = col(p.core, alpha * (0.55 + heat * 0.45));
      light.g.lineWidth = 1.2;
      light.g.moveTo(-width * 0.12, -h * 0.3);
      light.g.lineTo(0, h * 0.3);
      light.g.lineTo(width * 0.15, h * 0.18);
      light.g.stroke();
    },
    done: (): void => { if (rim) drop(rim); if (body) drop(body); dark.done(); light.done(); },
  };
};

/** Short, quiet inward gather. No card impact on a shield or buff. */
const charge = async (ctx: VfxCtx, at: Pt, seconds: number): Promise<void> => {
  const c = canvas(ctx.layer);
  await over(ctx.layer, seconds, (t) => {
    c.g.clear();
    for (let i = 0; i < 4; i++) {
      const dir = UP + i * Math.PI / 2;
      const tip = polar(at, dir, 12 + 55 * (1 - ease.in(t)));
      const tail = polar(tip, dir, 12);
      for (const [w, color, a] of [[5, ctx.palette.deep, 0.6], [3, ctx.palette.main, 0.6], [1, ctx.palette.core, 0.9]]) {
        c.g.strokeColor = col(color, a * Math.sin(Math.PI * t));
        c.g.lineWidth = w;
        c.g.moveTo(tip.x, tip.y);
        c.g.lineTo(tail.x, tail.y);
        c.g.stroke();
      }
    }
  });
  c.done();
};

/** Damage only: white card flash, directional card shake and a few ice rays, exactly at `at`. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1): void => {
  const { layer, palette: p } = ctx;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const flash = canvas(layer);
  void over(layer, 0.16, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(p.core, 0.85 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.18, (t) => {
      const shove = Math.sin(t * 35) * 6 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * shove, base.y + Math.sin(dir) * shove);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  for (let i = 0; i < 5; i++) {
    const a = dir + Math.PI + (i - 2) * 0.35;
    emit(layer, at, { color: [p.core, p.main, p.accent], kind: "blade", life: [0.15, 0.28],
      size: [(34 + hash(i, at.x) * 20) * weight, 3], alpha: 0.95, rotation: a,
      speed: [180 * weight, 290 * weight], angle: [a, a], drag: 3 });
  }
};

/** Closing plate silhouette; its fade begins at the contact/activation frame. */
const guard = async (ctx: VfxCtx, at: Pt, shape: Shape, width: number, beat?: number): Promise<void> => {
  const s = ice(ctx, shape, width, shape === "wall" ? width * 0.5 : width * 0.9);
  await over(ctx.layer, 0.16, (t) => s.place(at, 1.18 - 0.18 * ease.out(t), Math.min(1, t * 4), t));
  if (beat !== undefined) ctx.onBeat?.(beat);
  void over(ctx.layer, 0.24, (t) => s.place(at, 1 + t * 0.04, (1 - t) ** 2, 1 - t, 0, t)).then(() => s.done());
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx, "damage");
  await charge(ctx, ctx.from, 0.1);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { await guard(ctx, h.to, "shield", 90, i); continue; }
    const s = ice(ctx, "armor", 42, 58);
    const dir = angleOf(h.from, h.to);
    await over(ctx.layer, 0.12, (t) => s.place(mix(polar(h.to, dir, -35), h.to, ease.in(t)), 0.6 + 0.4 * t, t, t, dir));
    s.done();
    hit(ctx, h.to, h.from, 0.65);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.12);
};

/** One pair joins Borvik for each stack event. Never represents a cap or buffs another ally. */
const twinArmor = async (ctx: VfxCtx): Promise<void> => {
  const targets = ctx.hops?.map((h) => h.to) ?? (ctx.to.length ? ctx.to : [ctx.from]);
  for (let i = 0; i < targets.length; i++) {
    const at = targets[i];
    const plates = [-1, 1].map((side) => ({ side, s: ice(ctx, "armor", 32, 52) }));
    await over(ctx.layer, 0.16, (t) => plates.forEach(({ side, s }) =>
      s.place(shift(at, side * (55 - 23 * ease.in(t)), 10), 0.7 + 0.3 * t, t, t, side * -0.15)));
    if (ctx.hops || ctx.to.length) ctx.onBeat?.(i);
    void over(ctx.layer, 0.2, (t) => plates.forEach(({ side, s }) =>
      s.place(shift(at, side * 32, 10 + 12 * t), 1 - 0.15 * t, (1 - t) ** 2, 1 - t, side * -0.15, t)))
      .then(() => plates.forEach(({ s }) => s.done()));
  }
  await wait(ctx.layer, 0.1);
};

/** Q/R cast on the protector; only explicit engine targets receive a brief protection cue. */
const protection = async (ctx: VfxCtx, shape: "wall" | "fortress"): Promise<void> => {
  const royal = shape === "fortress";
  await charge(ctx, ctx.from, royal ? 0.24 : 0.16);
  if (royal) {
    // Three painted R spires form a defensive enclosure on Borvik, never under enemy cards.
    const spires = [-1, 0, 1].map((side) => ({ side, s: ice(ctx, "fortress", side ? 44 : 58, side ? 80 : 108) }));
    const scale = 1 + 0.12 * (ctx.power - 1);
    await over(ctx.layer, 0.22, (t) => spires.forEach(({ side, s }) =>
      s.place(shift(ctx.from, side * 53, -24 + 24 * ease.out(t)), (0.65 + 0.35 * ease.out(t)) * scale, Math.min(1, t * 4), t)));
    void over(ctx.layer, 0.24, (t) => spires.forEach(({ side, s }) =>
      s.place(shift(ctx.from, side * 53, 0), scale, (1 - t) ** 2, 1 - t, 0, t)))
      .then(() => spires.forEach(({ s }) => s.done()));
  } else await guard(ctx, ctx.from, shape, 155);
  const hops = hopsOf(ctx, "shield");
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    // Casts deal no damage. Real carried damage uses the reaction keys below.
    if (dist(h.to, ctx.from) > 5) await guard(ctx, h.to, shape, 90, i);
    else ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.1);
};

/** E's shield arrives before the enemy link. Quick ring and any movement stay with the caller. */
const bulwark = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.1 : 0.16);
  const hops = hopsOf(ctx, "shield");
  if (!hops.length) await guard(ctx, ctx.from, "shield", 130);
  for (let i = 0; i < hops.length; i++) await guard(ctx, hops[i].to, "shield", 130, i);
  await wait(ctx.layer, 0.1);
};

/** Q/E/R carry reactions: respect every engine path, including distant lanes and summon coordinates.
 * Legacy manual redirect previews pass from=Borvik, to=protected ally; real events supply hops.
 * A self-source carry has no ally coordinate: show its actual impact, never invent an origin lane. */
const redirect = async (ctx: VfxCtx): Promise<void> => {
  const hops = ctx.hops ?? ctx.to.map((ally) => ({ from: ally, to: ctx.from, kind: "damage" as const }));
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { await guard(ctx, h.to, "shield", 110, i); continue; }
    if (dist(h.from, h.to) > 5) await reflectBack(ctx.layer, h.from, h.to, ctx.palette, 0.75);
    else await charge(ctx, h.to, 0.08);
    hit(ctx, h.to, h.from, 0.85);
    ctx.onBeat?.(i);
    // Armor gain is shown by its own passive event / board icon, never an invented extra beat.
  }
  await wait(ctx.layer, 0.12);
};

defineVariant("borvik-v1", "borvik", "Song Giáp · Tường Băng · Đứng Sau Tôi · Pháo Đài Băng", () => {
  void loadFxEffects();
  for (const shape of Object.keys(ART) as Shape[]) {
    const path = `${ROOT}/${ART[shape]}`;
    void frameOf(path).then((frame) => {
      if (!frame) return;
      frame.packable = false;
      ready.set(shape, { path, aspect: frame.originalSize.height / frame.originalSize.width });
    });
  }
  // Routes Borvik-attributed events. Carries that retain the enemy skill id and silent stack changes
  // need engine/dispatcher reaction metadata before these keys can play automatically (outside this VFX lane).
  defineReactions({ "borvik.p": "borvik_p", "borvik.q": "borvik_share", "borvik.e": "borvik_redirect", "borvik.r": "borvik_fortress" });
  registerSkillVfx(basicKey("borvik"), basic, "Đánh thường");
  registerSkillVfx(skillKey("borvik", "p"), twinArmor, "Song Giáp (P)");
  registerSkillVfx(skillKey("borvik", "q"), (ctx) => protection(ctx, "wall"), "Tường Băng (Q)");
  registerSkillVfx(skillKey("borvik", "e"), bulwark, "Đứng Sau Tôi (E)");
  registerSkillVfx(skillKey("borvik", "r"), (ctx) => protection(ctx, "fortress"), "Pháo Đài Băng (R)");
  registerSkillVfx("borvik_share", redirect, "Gánh sát thương nhiều mục tiêu (Q)");
  registerSkillVfx("borvik_redirect", redirect, "Nhận đòn thay đồng minh (E)");
  registerSkillVfx("borvik_fortress", redirect, "Pháo Đài nhận đòn (R)");
});
