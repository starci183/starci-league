// Sealed icons in art/lirien/final/: P = faceted lilac enemy; Q = broad pointed shard + violet trail;
// E = tall crystal wall catching violet energy, blocked damage returns as shards; R = heavy shard storm.
// Basic = a fine sceptre-light ray (card.jpg), distinct from Q. Painted bodies keep their exact colours.
// Code owns charge, white core / violet body / dark rim, centred flash/shake/burst and fast fade (VFX.md 13–15).
import { Color, gfx, Node, Sprite, UIOpacity, UITransform, type SpriteFrame } from "cc";
import { frameOf } from "../../ui/kit";
import { angleOf, dist, ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { dissolver } from "../fx/dissolve";
import { loadFxEffects } from "../fx/materials";
import { reflectBack } from "../motifs";
import { defineReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { arcPt } from "../shape";
import { boardCardAt } from "../swap";
import type { Hop, Palette, Pt, SkillEffect, VfxCtx } from "../types";
import { defineVariant } from "./index";
import "./lirien-anime";

type Layer = VfxCtx["layer"];
type Shape = "crystallized" | "bolt" | "ward" | "fall-shard";
const ROOT = "vfx/lirien-v2";
// Local override: sealed violet/lilac/white set supersedes the shared table's old blue crystal palette.
const PALETTE: Palette = { core: 0xfff9ff, main: 0xa848f4, deep: 0x28103f, accent: 0xe4caff };
const SHAPES: Shape[] = ["crystallized", "bolt", "ward", "fall-shard"];
const frames = new Map<Shape, SpriteFrame>();
let loading: Promise<void> | undefined;
const loadPieces = (): Promise<void> => loading ??= Promise.all([
  loadFxEffects(),
  ...SHAPES.map(async (name) => {
    const f = await frameOf(`${ROOT}/${name}`);
    if (f) { f.packable = false; frames.set(name, f); }
  }),
]).then(() => undefined);
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

/** Opaque painted material + a narrow dark silhouette. Lighting is drawn separately in code. */
const crystal = (layer: Layer, name: Shape, width: number) => {
  const frame = frames.get(name);
  const pieces = frame ? [true, false].map((rim) => {
    const node = new Node(`Lirien-v2-${name}${rim ? "-rim" : ""}`);
    node.layer = layer.layer; layer.addChild(node);
    node.addComponent(UITransform).setContentSize(width, width * frame.originalSize.height / frame.originalSize.width);
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM; sprite.spriteFrame = frame;
    const blend = sprite as unknown as { srcBlendFactor: number; dstBlendFactor: number };
    blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA; blend.dstBlendFactor = gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
    if (rim) sprite.color = new Color(32, 12, 53, 255);
    const op = node.addComponent(UIOpacity); op.opacity = 0;
    return { node, sprite, op, rim };
  }) : [];
  const place = (at: Pt, angle: number, scale: number, alpha: number): void => {
    for (const p of pieces) {
      if (!p.node.isValid) continue;
      p.node.setPosition(at.x, at.y); p.node.angle = angle * 180 / Math.PI;
      const s = scale * (p.rim ? 1.035 : 1);
      p.node.setScale(s, s, 1); p.op.opacity = Math.round(255 * alpha * (p.rim ? 0.8 : 1));
    }
  };
  const done = (): void => pieces.forEach((p) => { if (p.node.isValid) p.node.destroy(); });
  return {
    place, done,
    // Crops centre directional tips vertically; 0.49 accounts for the narrow transparent margin.
    tip: (at: Pt, angle: number, scale = 1, alpha = 1): void => place(polar(at, angle, -width * 0.49 * scale), angle, scale, alpha),
    fade: (secs: number, posing: (t: number) => void): Promise<void> => {
      const fades = pieces.map((p) => dissolver(p.sprite, p.op, { edge: PALETTE.accent, width: 0.07, scale: 5 }));
      return over(layer, secs, (t) => { posing(t); fades.forEach((d) => d.set(t)); }).then(done);
    },
  };
};

/** Energy ribbon: normal-blend dark rim beneath violet body and fine white core. */
const energy = (layer: Layer) => {
  const rim = canvas(layer, false);
  const light = canvas(layer);
  return {
    clear: (): void => { rim.g.clear(); light.g.clear(); },
    beam: (a: Pt, b: Pt, width: number, alpha = 1): void => {
      rim.g.lineWidth = width + 2;
      rim.g.strokeColor = col(PALETTE.deep, alpha * 0.45);
      rim.g.moveTo(a.x, a.y); rim.g.lineTo(b.x, b.y); rim.g.stroke();
      softBeam(light.g, a, b, PALETTE, width, alpha);
    },
    done: (): void => { rim.done(); light.done(); },
  };
};

/** A few material streaks converge, with no painted object borrowed from another skill. */
const charge = async (ctx: VfxCtx, at: Pt, secs: number, radius = 44): Promise<void> => {
  const e = energy(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    e.clear();
    for (let j = 0; j < 3; j++) {
      const angle = UP + j * 2.1;
      const r = radius * (1 - ease.in(t));
      e.beam(polar(at, angle, r + 14 * (1 - t)), polar(at, angle, r), 2.4, Math.sin(Math.PI * t));
    }
    e.beam(shift(at, -3, -9 * t), shift(at, 3, 9 * t), 3, t * 0.7);
  });
  e.done();
};

// Hit callbacks redraw cards. Look up the current card AFTER onBeat; overlapping shakes share a stable origin.
const shaking = new WeakMap<Node, { origin: Pt; ticket: object }>();
const impact = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1): void => {
  const { layer } = ctx;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const flash = canvas(layer);
  const drawFlash = (t: number): void => {
    flash.g.clear(); flash.g.fillColor = col(PALETTE.core, 0.86 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10); flash.g.fill();
  };
  drawFlash(0);
  void over(layer, 0.13, drawFlash).then(() => flash.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const origin = shaking.get(card)?.origin ?? { x: card.position.x, y: card.position.y };
    const ticket = {}; shaking.set(card, { origin, ticket });
    void over(layer, 0.17, (t) => {
      if (!card.isValid || shaking.get(card)?.ticket !== ticket) return;
      const push = Math.sin(t * 32) * 7 * weight * (1 - t) ** 2;
      card.setPosition(origin.x + Math.cos(dir) * push, origin.y + Math.sin(dir) * push);
    }).then(() => {
      if (shaking.get(card)?.ticket !== ticket) return;
      if (card.isValid) card.setPosition(origin.x, origin.y);
      shaking.delete(card);
    });
  }
  const burst = energy(layer);
  const drawBurst = (t: number): void => {
    burst.clear();
    // All rays start at the exact card centre; the largest fan continues along the incoming direction.
    // the biggest frame of the hit (VFX.md 13): crystal-light spikes thrown well past the card along the hit, a few kicked
    // back, and a hot cross on the card centre
    const f = ease.out(Math.min(1, t * 1.6));
    for (let j = 0; j < 7; j++) {
      const a = dir + (j - 3) * 0.28;
      const reach = (60 + 85 * f) * weight * (1 - 0.1 * Math.abs(j - 3)) * (j % 2 ? 0.8 : 1);
      burst.beam(polar(at, a, reach * 0.2), polar(at, a, reach), (j % 2 ? 8 : 13) * weight * (1 - t), (1 - t) ** 2);
    }
    for (let j = 0; j < 3; j++) {
      const a = dir + Math.PI + (j - 1) * 0.6;
      burst.beam(polar(at, a, 12), polar(at, a, (30 + 40 * f) * weight), 8 * weight * (1 - t), (1 - t) ** 2);
    }
    burst.beam(polar(at, dir + UP, -60 * weight), polar(at, dir + UP, 60 * weight), 10 * weight * (1 - t), (1 - t) ** 3);
    burst.beam(polar(at, dir, -45 * weight), polar(at, dir, 45 * weight), 10 * weight * (1 - t), (1 - t) ** 3);
  };
  drawBurst(0);
  void over(layer, 0.3, drawBurst).then(() => burst.done());
  for (let j = 0; j < 3; j++) {
    const a = dir + (j - 1) * 0.55;
    emit(layer, at, { color: [PALETTE.core, PALETTE.accent], kind: "blade", life: [0.15, 0.24],
      size: [24 * weight, 2], speed: [140, 220], angle: [a, a], rotation: a, alpha: 0.9, drag: 3 });
  }
};
const contact = (ctx: VfxCtx, h: Hop, i: number, weight: number, from = h.from): void => {
  ctx.onBeat?.(i); impact(ctx, h.to, from, weight);
};

const pane = async (ctx: VfxCtx, at: Pt, secs: number, incoming?: Pt): Promise<void> => {
  // the icon's tall crystal wall rising in front of the card, taller than the card itself
  const wall = crystal(ctx.layer, "ward", 150);
  const light = energy(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    wall.place(shift(at, 0, -30 + 30 * ease.out(t)), 0, 0.55 + 0.45 * ease.out(t), Math.min(1, t * 2));
    light.clear();
    light.beam(shift(at, -60, -70 + 10 * t), shift(at, 60, -70 + 10 * t), 8 * t, 0.9 * t);
    light.beam(shift(at, -14, -60 * t), shift(at, 14, 80 * t), 6, 0.8 * t);
    if (incoming) {
      // A short remnant of blocked energy at the wall, not another attack from the enemy or a damage beat.
      const edge = polar(at, angleOf(at, incoming), 65);
      light.beam(edge, mix(edge, at, ease.in(t)), 4, 0.8 * t);
    }
  });
  light.done();
  void wall.fade(0.28, (t) => wall.place(at, 0, 1 + 0.06 * t, 1));
};
const supportBeat = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  if (h.kind === "shield") await pane(ctx, h.to, 0.12);
  else {
    emit(ctx.layer, h.to, { color: [PALETTE.accent], kind: "dot", life: [0.16, 0.25], size: [8, 2],
      speed: [35, 60], angle: [UP - 0.2, UP + 0.2], alpha: 0.6 });
    await wait(ctx.layer, 0.08);
  }
  ctx.onBeat?.(i);
};

/** The passive's extra damage (Prism Shatter) rides inside Q/R/basic links: no new projectile, the struck card turns to
 * faceted lilac crystal for a blink (icon P) and cracks, right after the hit that triggered it. */
const PRISM_HIT = "lirien.passive";
const isPrism = (h: Hop): boolean => h.skillId === PRISM_HIT;
const prismPop = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  const figure = crystal(ctx.layer, "crystallized", 84);
  await over(ctx.layer, 0.09, (t) => figure.place(h.to, 0, 0.8 + 0.2 * ease.out(t), 0.9 * t));
  ctx.onBeat?.(i);
  impact(ctx, h.to, shift(h.to, 0, 60), 0.55);
  void figure.fade(0.16, (t) => figure.place(h.to, 0, 1 + 0.12 * t, 0.9));
};
/** Shards to fly: the hops that are not the passive's extra damage. */
const shotsOf = (hops: Hop[]): number => Math.max(1, hops.filter((h) => h.kind === "damage" && !isPrism(h)).length);

/** One shard per supplied hit, its pointed tip reaches the target centre before the contact callback. */
const flight = async (ctx: VfxCtx, from: Pt, to: Pt, secs: number, name: "bolt" | "fall-shard", width: number): Promise<void> => {
  const shard = crystal(ctx.layer, name, width);
  const trail = energy(ctx.layer);
  const dir = angleOf(from, to);
  await over(ctx.layer, secs, (t) => {
    const tip = mix(from, to, ease.in(t));
    shard.tip(tip, dir, 1, Math.min(1, t * 7));
    trail.clear();
    trail.beam(polar(tip, dir, -width - 24), polar(tip, dir, -width * 0.4), 5, 0.7);
    trail.beam(polar(tip, dir, -width * 0.25), tip, 2, 0.65);
  });
  trail.done();
  void shard.fade(0.14, (t) => shard.tip(to, dir, 1 + 0.05 * t, 1));
};

const basic: SkillEffect = async (ctx) => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.1, 28);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    if (isPrism(h)) { await prismPop(ctx, h, i); continue; }
    const ray = energy(ctx.layer);
    await over(ctx.layer, 0.28 / shotsOf(hops), (t) => {
      const head = mix(h.from, h.to, ease.in(t));
      ray.clear(); ray.beam(mix(h.from, head, 0.78), head, 2.2);
    });
    ray.done(); contact(ctx, h, i, 0.6);
  }
  await wait(ctx.layer, 0.1);
};
const passive: SkillEffect = async (ctx) => {
  const hops = hopsOf(ctx);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    const figure = crystal(ctx.layer, "crystallized", 84);
    await over(ctx.layer, 0.22 / hops.length, (t) => figure.place(h.to, 0, 0.7 + 0.3 * ease.out(t), 0.85 * t));
    contact(ctx, h, i, 0.6);
    void figure.fade(0.16, (t) => figure.place(h.to, 0, 1 + 0.12 * t, 0.85));
  }
  if (hops.length) await wait(ctx.layer, 0.1);
};
const shardBolt: SkillEffect = async (ctx) => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.14);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    if (isPrism(h)) { await prismPop(ctx, h, i); continue; }
    await flight(ctx, h.from, h.to, 0.62 / shotsOf(hops), "bolt", 94);
    contact(ctx, h, i, 0.9);
  }
  await wait(ctx.layer, 0.12);
};
const ward: SkillEffect = async (ctx) => {
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.08 : 0.14, 34);
  // E has no hit on cast. Its self target is the preparing caster; the later reaction supplies the protected card.
  if (!ctx.hops?.length) {
    for (const at of ctx.to.length ? ctx.to : [ctx.from]) await pane(ctx, at, 0.26);
  } else {
    for (const [i, h] of ctx.hops.entries()) {
      if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
      if (isPrism(h)) { await prismPop(ctx, h, i); continue; }
      await flight(ctx, h.from, h.to, 0.5 / shotsOf(ctx.hops), "bolt", 76);
      contact(ctx, h, i, 0.8);
    }
  }
  await wait(ctx.layer, 0.08);
};

/** Shared return motif with a painted crystal on each segment; only the engine's return hops cause damage. */
const reflect: SkillEffect = async (ctx) => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  const origin = hops[0].from;
  await pane(ctx, origin, 0.2, hops[0].to);
  await Promise.all(hops.map(async (h, i) => {
    await wait(ctx.layer, i * 0.07);
    if (h.kind !== "damage") return supportBeat(ctx, h, i);
    // The shared reaction adapter chains later hops from the previous hit. Repeated return hits instead leave the ward.
    const from = dist(h.from, h.to) < 1 ? origin : h.from;
    // each returning shard takes its own arc, so three shards read as three, not one
    const mid = arcPt(from, h.to, (i % 2 ? -1 : 1) * (45 + 22 * i), 0.5);
    const shard = crystal(ctx.layer, "bolt", 66);
    const painted = async (): Promise<void> => {
      await wait(ctx.layer, 0.08);
      await over(ctx.layer, 0.12, (t) => shard.tip(mix(from, mid, ease.inOut(t)), angleOf(from, mid)));
      await over(ctx.layer, 0.16, (t) => shard.tip(mix(mid, h.to, ease.inOut(t)), angleOf(mid, h.to)));
    };
    await Promise.all([reflectBack(ctx.layer, from, h.to, PALETTE, 0.65), painted()]);
    contact(ctx, h, i, 0.8, mid);
    void shard.fade(0.14, () => shard.tip(h.to, angleOf(mid, h.to)));
  }));
  await wait(ctx.layer, 0.08);
};
const shardfall: SkillEffect = async (ctx) => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from, 0.24, 66);
  const weight = 1.1 + 0.35 * Math.max(0, ctx.power - 1);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await supportBeat(ctx, h, i); continue; }
    if (isPrism(h)) { await prismPop(ctx, h, i); continue; }
    // Slanted heavy spear of R; bounded above the target and tip-first into its exact centre.
    const top = shift(h.to, -48, 135);
    await flight(ctx, top, h.to, 1.05 / shotsOf(hops), "fall-shard", 126);
    contact(ctx, h, i, weight, top);
  }
  await wait(ctx.layer, 0.16);
};

const ready = (effect: SkillEffect): SkillEffect => async (ctx) => {
  await loadPieces();
  if (ctx.layer.isValid) await effect({ ...ctx, palette: PALETTE });
};
defineVariant("lirien-v2", "lirien", "Pha lê tím · icon đã duyệt, Lăng Kính, ba mảnh phản, bão pha lê", () => {
  void loadPieces();
  defineReactions({ "lirien.passive": "lirien_p", "lirien.e": "lirien_reflect" });
  registerSkillVfx(basicKey("lirien"), ready(basic), "Đánh thường · tia pha lê");
  registerSkillVfx(skillKey("lirien", "p"), ready(passive), "P · Kết tinh Lăng Kính");
  registerSkillVfx(skillKey("lirien", "q"), ready(shardBolt), "Q · Mảnh Pha Lê");
  registerSkillVfx(skillKey("lirien", "e"), ready(ward), "E · Tường Pha Lê (Quick)");
  registerSkillVfx(skillKey("lirien", "r"), ready(shardfall), "R · Bão Pha Lê");
  registerSkillVfx("lirien_reflect", ready(reflect), "E · trả phần bị chặn thành mảnh");
});
