// Solenne v1, full-stun kit (02/12/2026). Icons in art/solenne/final/:
// basic: short sunlit slash; P: the breastplate's sun rays; Q: shield-bash light;
// E: the riposte's narrow rose ray, then a brief armor glint; R: a sun column and petal-shaped impact.
// Painted accents are optional, normal-blended and never recoloured. Energy is code:
// dark rim + rose body + white core, charge -> target-centred impact -> fast fade.
// Stun, armor duration, Quick, fizzle and tank movement belong to the shared board renderer.
import type { Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, emit, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { angleOf, dist } from "../particles";
import { defineReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, ramp } from "./malus-common";
import { defineVariant } from "./index";

type Shape = "slash" | "sun" | "bash" | "ray" | "armor" | "column";
// Asset contract: art/style-test/heroes/solenne/vfx/v1/split.md. R is entirely code.
// Missing/unloaded PNGs never instantiate a placeholder or delay a cast.
const ART = ["sun-crest", "sun-shield", "riposte-guard"] as const;
type Accent = typeof ART[number];
const ROOT = "vfx/solenne-v1";
const ready = new Map<Accent, { path: string; ratio: number }>();

/** No invented self hit when a cast has no engine targets. */
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** These are light silhouettes, never replacement drawings of her physical sword/shield. */
const silhouette = (g: Graphics, shape: Shape, w: number, h: number, color: number, alpha: number): void => {
  if (shape === "sun") {
    polygon(g, Array.from({ length: 16 }, (_, i) => {
      const a = i * TAU / 16;
      const r = i % 2 ? 0.14 : 0.42 + hash(i, 6) * 0.08;
      return { x: Math.cos(a) * w * r, y: Math.sin(a) * h * r };
    }), color, alpha);
    return;
  }
  const outlines: Record<Exclude<Shape, "sun">, number[][]> = {
    slash: [[-0.5, -0.35], [-0.22, 0.28], [0.2, 0.5], [0.5, 0.3], [0.16, 0.28], [-0.16, 0.05]],
    bash: [[-0.5, -0.38], [-0.27, -0.49], [0.38, -0.23], [0.5, 0], [0.38, 0.23], [-0.27, 0.49], [-0.5, 0.38], [0.12, 0]],
    ray: [[-0.5, -0.12], [-0.2, -0.5], [0.5, 0], [-0.2, 0.5], [-0.5, 0.12]],
    armor: [[-0.46, 0.4], [-0.18, 0.46], [0, 0.25], [0.18, 0.46], [0.46, 0.4], [0.3, -0.27], [0, -0.5], [-0.3, -0.27]],
    column: [[-0.3, 0.5], [0.25, 0.5], [0.4, 0.15], [0.18, -0.18], [0, -0.5], [-0.22, -0.2], [-0.38, 0.1]],
  };
  polygon(g, outlines[shape].map(([x, y]) => ({ x: x * w, y: y * h })), color, alpha);
};

/** All energy is three-tone Graphics. Painted physical objects are separate, undistorted accents. */
const light = (ctx: VfxCtx, shape: Shape, w: number, h: number) => {
  const { layer, palette: p } = ctx;
  const rim = canvas(layer, false);
  const glow = canvas(layer);
  return {
    place: (at: Pt, rad: number, sx: number, sy: number, alpha: number, heat = 0): void => {
      for (const c of [rim, glow]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = rad * 180 / Math.PI;
        c.g.node.setScale(sx, sy);
      }
      silhouette(rim.g, shape, w * 1.06, h * 1.08, p.deep, alpha * 0.9);
      silhouette(rim.g, shape, w, h, p.main, alpha * 0.8);
      silhouette(glow.g, shape, w * 0.94, h * 0.82, p.main, alpha * 0.45);
      silhouette(glow.g, shape, w * 0.7, h * 0.36, p.accent, alpha * 0.65);
      silhouette(glow.g, shape, w * 0.55, h * 0.1, p.core, alpha * (0.75 + heat * 0.25));
    },
    done: (): void => { rim.done(); glow.done(); },
  };
};

/** Brief icon-matched object, never tinted, stretched or used as a persistent status. */
const accent = (ctx: VfxCtx, name: Accent, at: Pt, width: number, secs: number): void => {
  const art = ready.get(name);
  if (!art) return;
  const body = piece(ctx.layer, art.path, width, false, width * art.ratio);
  void over(ctx.layer, secs, (t) => pose(body, at, 0, 0.75 + 0.25 * ease.out(t), Math.sin(Math.PI * t)))
    .then(() => drop(body));
};

const charge = async (ctx: VfxCtx, at: Pt, secs: number): Promise<void> => {
  const sun = light(ctx, "sun", 68, 68);
  await over(ctx.layer, secs, (t) => {
    const f = ease.in(t);
    sun.place(at, 0, 0.25 + f * 0.65, 0.25 + f * 0.65, Math.sin(t * Math.PI), f);
  });
  sun.done();
};

/** Card flash and recoil are always centred on the engine target; the burst follows the incoming direction. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight: number): void => {
  const { layer, palette: p } = ctx;
  const dir = dist(from, at) > 1 ? angleOf(from, at) : -UP;
  const flash = canvas(layer);
  void over(layer, 0.16, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(p.core, 0.82 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.2, (t) => {
      const push = Math.sin(t * 34) * 6 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const flare = light(ctx, "sun", 144 * weight, 112 * weight);
  void over(layer, 0.28, (t) => {
    const s = 0.55 + ease.out(t) * 0.55;
    flare.place(at, dir, s, s, 1 - ramp(t, 0.16, 1), 1 - t);
  }).then(() => flare.done());
  for (let i = 0; i < 4; i++) {
    const a = dir + (hash(i, at.x, at.y) - 0.5) * 1.6;
    emit(layer, at, { color: [p.core, p.accent, p.main], kind: "blade", life: [0.14, 0.28],
      size: [40 * weight, 3], alpha: 0.85, rotation: a, speed: [160, 280], angle: [a, a], drag: 3 });
  }
};

/** Armor is a brief close on Solenne, with no damage flash/shake and no persistent geometry. */
const armor = async (ctx: VfxCtx, at: Pt): Promise<void> => {
  const plate = light(ctx, "armor", 82, 110);
  await over(ctx.layer, 0.24, (t) => {
    const s = 1.15 - ease.out(t) * 0.35;
    plate.place(at, 0, s, s, Math.sin(Math.PI * t) * 0.7, 1 - t);
  });
  plate.done();
};

/** Non-damage hops never get an offensive impact (also supports future reaction payloads). */
const support = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  if (h.kind === "shield") await armor(ctx, h.to);
  else await charge(ctx, h.to, 0.14);
  ctx.onBeat?.(i);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  await charge(ctx, ctx.from, 0.08);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    const slash = light(ctx, "slash", 120, 58);
    const dir = angleOf(h.from, h.to);
    await over(ctx.layer, 0.12, (t) => slash.place(polar(h.to, dir, -30 * (1 - t)), dir, 0.6 + 0.4 * t, 1, t));
    hit(ctx, h.to, h.from, 0.55);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.16, (t) => slash.place(h.to, dir, 1 + t * 0.2, 1, 1 - t)).then(() => slash.done());
  }
  await wait(ctx.layer, 0.1);
};

/** Only successful engine reactions play P. The engine owns the three-roll budget and damage amplification. */
const dawn = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  accent(ctx, "sun-crest", ctx.from, 38, 0.22);
  await charge(ctx, ctx.from, 0.1);
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    // A local proc flare, never an extra projectile or CC bouncing between reaction targets.
    await charge(ctx, h.to, 0.06);
    hit(ctx, h.to, ctx.from, 0.45);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.1);
};

const bash = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx, ctx.from, 0.16);
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    const wave = light(ctx, "bash", 48, 96);
    const dir = angleOf(h.from, h.to);
    accent(ctx, "sun-shield", h.to, 78, 0.28);
    // Melee bash light closes over the opposite card; no thrown shield or lane movement.
    await over(ctx.layer, 0.16, (t) => wave.place(polar(h.to, dir, -32 * (1 - ease.in(t))), dir, 0.65 + t * 0.35, 1, 1, t));
    hit(ctx, h.to, h.from, 0.9);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.2, (t) => wave.place(h.to, dir, 1 + t * 0.3, 1 + t * 0.2, 1 - t)).then(() => wave.done());
  }
  await wait(ctx.layer, 0.12);
};

const riposte = async (ctx: VfxCtx): Promise<void> => {
  accent(ctx, "riposte-guard", ctx.from, 42, 0.24);
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.1 : 0.16);
  for (const [i, h] of hopsOf(ctx).entries()) {
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    // A status-only E can supply only Solenne's own target. Never invent an attacker or draw a self-hit.
    if (dist(h.from, h.to) < 10) { ctx.onBeat?.(i); continue; }
    const ray = light(ctx, "ray", 100, 20);
    const dir = angleOf(h.from, h.to);
    await over(ctx.layer, 0.18, (t) => {
      const tip = mix(h.from, h.to, ease.in(t));
      ray.place(mix(h.from, tip, 0.5), dir, Math.max(0.01, dist(h.from, tip) / 100), 1, 1, t);
    });
    hit(ctx, h.to, h.from, 0.7);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.14, (t) => ray.place(mix(h.from, h.to, 0.5), dir, dist(h.from, h.to) / 100, 1, 1 - t)).then(() => ray.done());
  }
  await armor(ctx, ctx.from);
};

const daybreak = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx, ctx.from, 0.24);
  const hops = hopsOf(ctx);
  const primary = hops.find((h) => h.kind === "damage")?.to;
  for (const [i, h] of hops.entries()) {
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    const main = !!primary && dist(primary, h.to) < 5;
    const height = main ? 180 : 130;
    const top = shift(h.to, 0, height);
    const column = light(ctx, "column", main ? 54 : 34, height);
    await over(ctx.layer, main ? 0.2 : 0.1, (t) => {
      const f = ease.in(t);
      column.place(shift(top, 0, -height * f / 2), 0, 1, Math.max(0.01, f), Math.min(1, t * 5), t);
    });
    hit(ctx, h.to, top, main ? 1 + 0.25 * ctx.power : 0.85);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.22, (t) => column.place(mix(top, h.to, 0.5), 0, 1 - t * 0.5, 1, 1 - t, 1 - t)).then(() => column.done());
  }
  await wait(ctx.layer, 0.12);
};

defineVariant("solenne-v1", "solenne", "Bình minh: khiên Choáng, phản kích Quick, cột nắng", () => {
  for (const file of ART) {
    const path = `${ROOT}/${file}`;
    void frameOf(path).then((frame) => {
      if (frame) ready.set(file, { path, ratio: frame.rect.height / frame.rect.width });
    });
  }
  defineReactions({ "solenne.p": "solenne_p" });
  registerSkillVfx(basicKey("solenne"), basic, "Đánh thường");
  registerSkillVfx(skillKey("solenne", "p"), dawn, "Ánh Bình Minh (P)");
  registerSkillVfx(skillKey("solenne", "q"), bash, "Khiên Bình Minh (Q)");
  registerSkillVfx(skillKey("solenne", "e"), riposte, "Phản Kích Bình Minh (E)");
  registerSkillVfx(skillKey("solenne", "r"), daybreak, "Nhật Quang (R)");
});
