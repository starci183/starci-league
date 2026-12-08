// Lirien v1: P's fractured prism, Q's pointed crystal, E's jagged wall, R's broad falling spear.
// Icons: art/lirien/final/{p-prism-shatter,q-shard-bolt,e-crystal-ward,r-shardfall}.png; basic = staff-light ray.
// Painted objects retain their colours. Code adds rim, hot core, charge, centred card flash/shake and fast fade.
// Each actual hop gets one contact beat; no guessed count, target, stack cap or persistent mark (VFX.md 13–15).
import { Node, Sprite, UIOpacity, UITransform, type Graphics, type SpriteFrame } from "cc";
import { frameOf } from "../../ui/kit";
import { angleOf, dist, ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { reflectBack } from "../motifs";
import { defineReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { arcPt } from "../shape";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "./lirien-cinematic";

type Layer = VfxCtx["layer"];
type Shape = "prism" | "bolt" | "ward" | "fall-shard";
const ROOT = "vfx/lirien-v1";
const frames = new Map<Shape, SpriteFrame>();
// Sheet axes in y-up coordinates: rotate the whole painted object, preserving its aspect and colours.
const AXIS: Record<Shape, number> = { prism: 1.16, bolt: Math.PI / 4, ward: UP, "fall-shard": -Math.PI / 4 };
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close(); g.fill();
};
const outline = (name: Shape, length: number, width: number): Pt[] => {
  const pts = name === "ward"
    ? [[-0.5, -0.35], [-0.32, -0.5], [0.3, -0.45], [0.44, -0.28], [0.29, -0.15], [0.5, 0.05], [0.33, 0.22], [0.43, 0.43], [-0.38, 0.5]]
    : [[-0.5, 0], [-0.23, -0.4], [0.15, -0.5], [0.5, 0], [0.12, 0.45], [-0.3, 0.35]];
  return pts.map(([x, y]) => ({ x: x * length, y: y * width }));
};

/** Optional painted body, normal blend; missing/unloaded files use a faceted code silhouette immediately. */
const crystal = (layer: Layer, name: Shape, length: number, width: number, p: Palette) => {
  const dark = canvas(layer, false);
  const light = canvas(layer);
  const frame = frames.get(name);
  const body = frame ? new Node(`Lirien-${name}`) : null;
  let opacity: UIOpacity | null = null;
  let paintedScale = 1;
  if (body && frame) {
    body.layer = layer.layer; layer.addChild(body);
    const size = frame.originalSize;
    body.addComponent(UITransform).setContentSize(size.width, size.height);
    const sprite = body.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM; sprite.spriteFrame = frame;
    opacity = body.addComponent(UIOpacity); opacity.opacity = 0;
    paintedScale = length / (Math.abs(Math.cos(AXIS[name])) * size.width + Math.abs(Math.sin(AXIS[name])) * size.height);
  }
  light.g.node.setSiblingIndex(layer.children.length - 1);
  return {
    place: (at: Pt, angle: number, scale: number, alpha: number, heat = 0): void => {
      for (const c of [dark, light]) {
        c.g.clear(); c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = angle * 180 / Math.PI; c.g.node.setScale(scale, scale, 1);
      }
      const pts = outline(name, length, width);
      polygon(dark.g, outline(name, length * 1.04, width * 1.1), p.deep, alpha * 0.85);
      if (body && opacity) {
        body.setPosition(at.x, at.y); body.angle = (angle - AXIS[name]) * 180 / Math.PI;
        body.setScale(paintedScale * scale, paintedScale * scale, 1); opacity.opacity = Math.round(alpha * 255);
      } else {
        polygon(dark.g, pts, p.main, alpha);
        polygon(dark.g, [pts[0], pts[1], pts[2], { x: length * 0.22, y: 0 }], p.deep, alpha * 0.75);
        polygon(dark.g, [pts[0], { x: length * 0.22, y: 0 }, pts[4], pts[5]], p.accent, alpha * 0.8);
      }
      softBeam(light.g, { x: -length * 0.3, y: 0 }, { x: length * 0.3, y: 0 }, p, 5, alpha * (0.3 + heat * 0.6));
      light.g.lineWidth = 1; light.g.strokeColor = col(p.core, alpha * (0.55 + 0.45 * heat));
      light.g.moveTo(pts[0].x, pts[0].y); light.g.lineTo(pts[5].x, pts[5].y); light.g.lineTo(pts[4].x, pts[4].y); light.g.stroke();
    },
    done: (): void => { if (body?.isValid) body.destroy(); dark.done(); light.done(); },
  };
};

const charge = async (ctx: VfxCtx, at: Pt, secs: number, size = 38): Promise<void> => {
  const s = crystal(ctx.layer, "prism", size, size * 0.45, ctx.palette);
  await over(ctx.layer, secs, (t) => s.place(at, UP + 0.15 * (1 - t), 0.3 + 0.7 * ease.out(t), t, t));
  s.done();
};

// Overlapping short shakes keep a stable origin; a later hit replaces the previous shake without accumulating drift.
const shaking = new WeakMap<Node, { origin: Pt; ticket: object }>();
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1): void => {
  const { layer, palette: p } = ctx;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const flash = canvas(layer);
  void over(layer, 0.13, (t) => {
    flash.g.clear(); flash.g.fillColor = col(p.core, 0.85 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10); flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const origin = shaking.get(card)?.origin ?? { x: card.position.x, y: card.position.y };
    const ticket = {}; shaking.set(card, { origin, ticket });
    void over(layer, 0.16, (t) => {
      if (!card.isValid || shaking.get(card)?.ticket !== ticket) return;
      const push = Math.sin(t * 35) * 5 * weight * (1 - t) ** 2;
      card.setPosition(origin.x + Math.cos(dir) * push, origin.y + Math.sin(dir) * push);
    }).then(() => {
      if (shaking.get(card)?.ticket !== ticket) return;
      if (card.isValid) card.setPosition(origin.x, origin.y);
      shaking.delete(card);
    });
  }
  const rays = canvas(layer);
  void over(layer, 0.24, (t) => {
    rays.g.clear();
    for (let j = 0; j < 4; j++) {
      const a = dir + Math.PI + (j - 1.5) * 0.46;
      softBeam(rays.g, at, polar(at, a, (28 + 60 * ease.out(t)) * weight * (0.8 + j * 0.05)), p, 7 * (1 - t), (1 - t) ** 2);
    }
  }).then(() => rays.done());
  for (let j = 0; j < 3; j++) {
    const a = dir + Math.PI + (j - 1) * 0.65;
    emit(layer, at, { color: [p.core, p.accent], kind: "blade", life: [0.16, 0.25], size: [22 * weight, 2],
      speed: [100, 190], angle: [a, a], rotation: a, alpha: 0.9, drag: 3 });
  }
};

/** A protection beat closes a pane and fades, with no damage flash or shake. */
const pane = async (ctx: VfxCtx, at: Pt, secs: number): Promise<void> => {
  const s = crystal(ctx.layer, "ward", 116, 74, ctx.palette);
  await over(ctx.layer, secs, (t) => s.place(at, UP, 0.5 + 0.5 * ease.out(t), t * 0.8, t));
  void over(ctx.layer, 0.2, (t) => s.place(at, UP, 1 + 0.08 * t, 0.8 * (1 - t), 1 - t)).then(() => s.done());
};
const supportBeat = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  if (h.kind === "shield") await pane(ctx, h.to, 0.1);
  else {
    emit(ctx.layer, h.to, { color: [ctx.palette.accent, ctx.palette.main], kind: "dot", life: [0.2, 0.3],
      size: [10, 2], speed: [45, 70], angle: [UP - 0.2, UP + 0.2], alpha: 0.6 });
    await charge(ctx, h.to, 0.1, 22);
  }
  ctx.onBeat?.(i);
};

/** Resolves on contact; no extra damage is represented by the fading trail. */
const flight = async (ctx: VfxCtx, from: Pt, to: Pt, secs: number, name: Shape, length: number): Promise<void> => {
  const s = crystal(ctx.layer, name, length, length * (name === "fall-shard" ? 0.3 : 0.22), ctx.palette);
  const trail = canvas(ctx.layer);
  const dir = angleOf(from, to);
  await over(ctx.layer, secs, (t) => {
    const head = mix(from, to, ease.in(t));
    s.place(polar(head, dir, -length * 0.5), dir, 1, Math.min(1, t * 6), 0.5);
    trail.g.clear(); softBeam(trail.g, mix(from, head, 0.6), head, ctx.palette, 7, 0.7);
  });
  s.done();
  void over(ctx.layer, 0.12, (t) => {
    trail.g.clear(); softBeam(trail.g, mix(from, to, 0.6 + 0.4 * t), to, ctx.palette, 7 * (1 - t), 0.7 * (1 - t));
  }).then(() => trail.done());
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.1, 22);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    const ray = canvas(ctx.layer);
    await over(ctx.layer, 0.28 / hops.length, (t) => {
      ray.g.clear(); const end = mix(h.from, h.to, ease.in(t));
      softBeam(ray.g, mix(h.from, end, 0.75), end, ctx.palette, 3.5, 1);
    });
    ray.done(); ctx.onBeat?.(i); hit(ctx, h.to, h.from, 0.6);
  }
  await wait(ctx.layer, 0.1);
};
const passive = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    await charge(ctx, h.to, 0.24 / hops.length, 46);
    ctx.onBeat?.(i); hit(ctx, h.to, h.from, 0.55);
  }
  if (hops.length) await wait(ctx.layer, 0.1);
};
const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.14);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    await flight(ctx, h.from, h.to, 0.6 / hops.length, "bolt", 78);
    ctx.onBeat?.(i); hit(ctx, h.to, h.from, 0.85);
  }
  await wait(ctx.layer, 0.12);
};
const ward = async (ctx: VfxCtx): Promise<void> => {
  // Quick ring belongs to the caller. A no-hit cast uses only the supplied target, never an invented ally.
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.08 : 0.14, 32);
  if (ctx.hops?.length) {
    for (const [i, h] of ctx.hops.entries()) {
      if (h.kind === "damage") {
        await flight(ctx, h.from, h.to, 0.5 / ctx.hops.length, "bolt", 70);
        ctx.onBeat?.(i); hit(ctx, h.to, h.from, 0.85);
      } else await supportBeat(ctx, h, i);
    }
  } else for (const at of ctx.to) await pane(ctx, at, 0.16);
  await wait(ctx.layer, 0.12);
};

/** Separate return crystals overlay the shared reflection path; no incoming/copy spell or CC is replayed. */
const reflect = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  await Promise.all(hops.map(async (h, i) => {
    await wait(ctx.layer, hops.length > 1 ? i * 0.12 / (hops.length - 1) : 0);
    if (h.kind !== "damage") return supportBeat(ctx, h, i);
    const bend = arcPt(h.from, h.to, 60, 0.5);
    const painted = async (): Promise<void> => {
      await wait(ctx.layer, 0.08);
      const s = crystal(ctx.layer, "bolt", 64, 16, ctx.palette);
      await over(ctx.layer, 0.12, (t) => s.place(mix(h.from, bend, ease.inOut(t)), angleOf(h.from, bend), 1, 1, 0.7));
      await over(ctx.layer, 0.16, (t) => s.place(mix(bend, h.to, ease.inOut(t)), angleOf(bend, h.to), 1, 1, 0.8));
      s.done();
    };
    await Promise.all([reflectBack(ctx.layer, h.from, h.to, ctx.palette, 0.65), painted()]);
    ctx.onBeat?.(i); hit(ctx, h.to, bend, 0.85);
  }));
  if (hops.length) await wait(ctx.layer, 0.1);
};
const shardfall = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.24, 64);
  const weight = 1 + 0.3 * Math.max(0, ctx.power - 1);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    const top = shift(h.to, 36, 150);
    await flight(ctx, top, h.to, 1.08 / hops.length, "fall-shard", 108);
    ctx.onBeat?.(i); hit(ctx, h.to, top, weight);
  }
  await wait(ctx.layer, 0.16);
};

defineVariant("lirien-v1", "lirien", "Lăng Kính: mảnh liên tiếp, Khiên Pha Lê trả mảnh, Mưa Pha Lê", () => {
  for (const name of Object.keys(AXIS) as Shape[]) {
    void frameOf(`${ROOT}/${name}`).then((frame) => { if (frame) { frame.packable = false; frames.set(name, frame); } });
  }
  defineReactions({ "lirien.passive": "lirien_p", "lirien.e": "lirien_reflect" });
  registerSkillVfx(basicKey("lirien"), basic, "Đánh thường · tia pha lê");
  registerSkillVfx(skillKey("lirien", "p"), passive, "Nội tại · Vỡ Lăng Kính");
  registerSkillVfx(skillKey("lirien", "q"), shardBolt, "Q · Mảnh Pha Lê");
  registerSkillVfx(skillKey("lirien", "e"), ward, "E · Khiên Pha Lê (Quick)");
  registerSkillVfx(skillKey("lirien", "r"), shardfall, "R · Mưa Pha Lê");
  registerSkillVfx("lirien_reflect", reflect, "E · trả từng mảnh pha lê");
});
