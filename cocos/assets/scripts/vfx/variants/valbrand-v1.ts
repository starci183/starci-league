// Valbrand v1, approved kit 2026-12-02. Icon references: art/valbrand/final/.
// Basic: the portrait's greatsword leaves a short blue cut (no painted weapon).
// P p-steadfast: silver/gold helm glints briefly at the status row; Steel lives in the board icon.
// Q q-silencing-strike: one blue-white cleave; Silence is exclusively the shared CC look.
// E e-iron-whirl: two swept steel crescents, centred on the opposite card, never random extra targets.
// R r-vanguards-verdict: a gold descending light stroke, one target-centred impact (no weapon sprite).
// Code owns charge, dark rim/body/hot core, card flash, directional shake and fast fade (VFX.md 13–15).
// Painted P emblem: art/style-test/heroes/valbrand/vfx/v1/split.md. Q/E/R are code-only energy.
// The emblem keeps its original colours and aspect ratio. A missing/loading PNG uses a code glint.
import type { Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, emit, mix, over, polar, shift, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { angleOf } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, ramp, type Piece } from "./malus-common";
import { defineVariant } from "./index";

type Shape = "helm" | "cleave" | "whirl" | "verdict";
type Layer = VfxCtx["layer"];
const ROOT = "vfx/valbrand-v1";
const ART: Partial<Record<Shape, string>> = { helm: "steadfast-emblem" };
const ready = new Map<Shape, number>();
const goldOf = (p: Palette): Palette => ({ ...p, main: p.accent, accent: p.core });
// Empty target lists stay empty; there is no inferred target at a summon slot or a neighbouring lane.
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** A tapered curved sweep, not an expanding ring. Its mass crosses the local origin. */
const crescent = (g: Graphics, w: number, h: number, color: number, alpha: number, flip = 1): void => {
  const points = (inner: boolean): Pt[] => Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return { x: (t - 0.5) * w, y: flip * (Math.sin(t * Math.PI) * h * (inner ? 0.14 : 0.8) - h * 0.24) };
  });
  polygon(g, [...points(false), ...points(true).reverse()], color, alpha);
};

const silhouette = (g: Graphics, name: Shape, w: number, h: number, color: number, alpha: number): void => {
  if (name === "cleave" || name === "whirl") {
    crescent(g, w, h, color, alpha);
    if (name === "whirl") crescent(g, w * 0.92, h, color, alpha * 0.8, -1);
  } else if (name === "helm") {
    // An angular steel glint; the full helmet silhouette belongs to the optional painted piece.
    polygon(g, [{ x: 0, y: h / 2 }, { x: w / 2, y: h * 0.12 }, { x: w * 0.34, y: -h * 0.32 },
      { x: 0, y: -h / 2 }, { x: -w * 0.34, y: -h * 0.32 }, { x: -w / 2, y: h * 0.12 }], color, alpha);
  } else {
    // Gold light with a pointed contact end; no invented hilt in the code fallback.
    polygon(g, [{ x: -w * 0.3, y: h / 2 }, { x: w * 0.3, y: h / 2 },
      { x: w / 2, y: -h * 0.12 }, { x: 0, y: -h / 2 }, { x: -w / 2, y: -h * 0.12 }], color, alpha);
  }
};

/** Three code layers remain visible even before the optional art has loaded. */
const steelShape = (layer: Layer, name: Shape, w: number, fallbackHeight: number, p: Palette, painted = true) => {
  const dark = canvas(layer, false);
  const path = ART[name];
  const ratio = painted && path ? ready.get(name) : undefined;
  const h = ratio ? w * ratio : fallbackHeight;
  const body: Piece | null = ratio ? piece(layer, `${ROOT}/${path}`, w, false, w * ratio) : null;
  const light = canvas(layer);
  return {
    height: h,
    place: (at: Pt, rad: number, scale: number, alpha: number, heat = 0): void => {
      for (const c of [dark, light]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = rad * 180 / Math.PI;
        c.g.node.setScale(scale, scale);
      }
      silhouette(dark.g, name, w * 1.07, h * 1.08, p.deep, alpha * 0.85);
      if (body) pose(body, at, rad, scale, alpha);
      else silhouette(dark.g, name, w, h, p.main, alpha);
      silhouette(light.g, name, w * 0.95, h * 0.66, p.main, alpha * 0.35);
      if (name === "helm") {
        softBeam(light.g, { x: 0, y: -h * 0.32 }, { x: 0, y: h * 0.3 }, p, 3, alpha);
        softBeam(light.g, { x: -w * 0.28, y: h * 0.05 }, { x: w * 0.28, y: h * 0.05 }, p, 2, alpha);
      } else if (name === "verdict") {
        softBeam(light.g, { x: 0, y: h * 0.46 }, { x: 0, y: -h * 0.5 }, p, 4 + heat * 3, alpha);
      } else {
        // Thin white inner edges on the moving blue steel body.
        for (const sign of name === "whirl" ? [1, -1] : [1]) {
          light.g.strokeColor = col(p.core, alpha * (0.75 + 0.25 * heat));
          light.g.lineWidth = 1.2;
          for (let i = 0; i <= 24; i++) {
            const t = i / 24;
            const x = (t - 0.5) * w * 0.94;
            const y = sign * (Math.sin(t * Math.PI) * h * 0.45 - h * 0.24);
            if (i === 0) light.g.moveTo(x, y); else light.g.lineTo(x, y);
          }
          light.g.stroke();
        }
      }
    },
    done: (): void => { if (body) drop(body); dark.done(); light.done(); },
  };
};

/** Few converging steel glints: short anticipation on the caster, never a false impact. */
const charge = async (ctx: VfxCtx, secs: number, p = ctx.palette): Promise<void> => {
  const c = canvas(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    c.g.clear();
    for (let i = 0; i < 3; i++) {
      const rad = UP + (i - 1) * 2.1;
      const r = 58 * (1 - ease.in(t)) + 8;
      softBeam(c.g, polar(ctx.from, rad, r), polar(ctx.from, rad, r + 15), p, 3, Math.sin(Math.PI * t));
    }
  });
  c.done();
};

/** Every impact's flash, burst and shake share the exact engine target centre. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, p = ctx.palette, weight = 1): void => {
  const dir = angleOf(from, at);
  const flash = canvas(ctx.layer);
  void over(ctx.layer, 0.16, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(p.core, 0.88 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(ctx.layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(ctx.layer, 0.2, (t) => {
      const shove = Math.sin(t * 35) * 7 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * shove, base.y + Math.sin(dir) * shove);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const burst = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  void over(ctx.layer, 0.26, (t) => {
    burst.g.clear(); glow.g.clear();
    const a = 1 - ramp(t, 0.12, 1);
    for (let i = 0; i < 5; i++) {
      const rad = dir + (i - 2) * 0.42;
      const tip = polar(at, rad, (42 + 43 * hash(i, at.x, at.y)) * weight * ease.out(t));
      burst.g.lineWidth = 6; burst.g.strokeColor = col(p.deep, a);
      burst.g.moveTo(at.x, at.y); burst.g.lineTo(tip.x, tip.y); burst.g.stroke();
      softBeam(glow.g, at, tip, p, 4, a);
    }
  }).then(() => { burst.done(); glow.done(); });
  for (let i = 0; i < 4; i++) {
    const rad = dir + Math.PI + (i - 1.5) * 0.32;
    emit(ctx.layer, at, { color: [p.core, p.main, p.accent], kind: "blade", life: [0.16, 0.28],
      size: [28 * weight, 2], alpha: 0.9, rotation: rad, speed: [160, 260], angle: [rad, rad], drag: 3 });
  }
};

/** Non-damage hops remain non-damaging (e.g. a retained self-heal); no flash or shake. */
const support = async (ctx: VfxCtx, h: Hop, index: number): Promise<void> => {
  const c = canvas(ctx.layer);
  await over(ctx.layer, 0.14, (t) => {
    c.g.clear();
    for (let i = -1; i <= 1; i++) {
      const at = shift(h.to, i * (h.kind === "shield" ? 50 * (1 - t) : 20), -20 + 45 * t);
      softBeam(c.g, at, shift(at, 0, 16), goldOf(ctx.palette), 3, Math.sin(Math.PI * t));
    }
  });
  ctx.onBeat?.(index);
  c.done();
};

/** Short basic cut, broader Q cleave, and E's rotating crescent pair are distinct gestures. */
const strike = async (ctx: VfxCtx, kind: "basic" | "q" | "e"): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, kind === "basic" ? 0.08 : ctx.meta?.answer ? 0.1 : 0.16);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    const whirl = kind === "e";
    const size = kind === "basic" ? 105 : 164;
    const shape = steelShape(ctx.layer, whirl ? "whirl" : "cleave", size, whirl ? 64 : 40, ctx.palette, kind !== "basic");
    const dir = angleOf(h.from, h.to);
    const finish = whirl ? dir - UP : dir - 0.6;
    // Melee sweeps form at the actual opponent; nothing is launched toward another lane.
    await over(ctx.layer, kind === "basic" ? 0.12 : 0.2, (t) => {
      shape.place(h.to, finish + (whirl ? (1 - ease.in(t)) * 2.7 : (1 - ease.in(t)) * 0.7),
        0.45 + 0.55 * ease.in(t), Math.min(1, t * 5), t);
    });
    hit(ctx, h.to, h.from, ctx.palette, kind === "basic" ? 0.65 : 1);
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.22, (t) => shape.place(h.to, finish + (whirl ? t * 0.35 : t * 0.08),
      1 + 0.12 * t, 1 - t, 1 - t)).then(() => shape.done());
  }
  await wait(ctx.layer, 0.12);
};

const steadfast = async (ctx: VfxCtx): Promise<void> => {
  // Steel modifies the basic hit in the engine; it has no separate damage reaction.
  await charge(ctx, 0.12, goldOf(ctx.palette));
  const at = shift(ctx.from, 0, 88);
  const helm = steelShape(ctx.layer, "helm", 34, 42, ctx.palette);
  await over(ctx.layer, 0.16, (t) => helm.place(at, 0, 0.6 + 0.4 * ease.out(t), t, t));
  if (ctx.hops) ctx.hops.forEach((_h, i) => ctx.onBeat?.(i));
  else ctx.onBeat?.(0);
  // It hands over to the persistent status icon; no shield, armour aura or stack-count fiction.
  void over(ctx.layer, 0.22, (t) => helm.place(at, 0, 1 + 0.08 * t, 1 - t, 1 - t)).then(() => helm.done());
  await wait(ctx.layer, 0.1);
};

const verdict = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  const p = goldOf(ctx.palette);
  await charge(ctx, 0.24, p);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind !== "damage") { await support(ctx, h, i); continue; }
    const blade = steelShape(ctx.layer, "verdict", 44, 140, p);
    const top = shift(h.to, 0, 138);
    await over(ctx.layer, 0.18, (t) => blade.place(top, 0, 0.5 + 0.5 * ease.out(t), t, t * 0.5));
    // Anchor the lower tip of the gold light stroke at the target's centre.
    const end = shift(h.to, 0, blade.height / 2);
    await over(ctx.layer, 0.2, (t) => blade.place(mix(top, end, ease.in(t)), 0, 1, 1, t));
    hit(ctx, h.to, top, p, 1 + 0.35 * (ctx.power - 1));
    ctx.onBeat?.(i);
    void over(ctx.layer, 0.22, (t) => blade.place(end, 0, 1, 1 - t, 1 - t)).then(() => blade.done());
  }
  await wait(ctx.layer, 0.16);
};

defineVariant("valbrand-v1", "valbrand", "Thép kiên định: chém, lốc đối diện, phán quyết vàng", () => {
  for (const name of Object.keys(ART) as Shape[]) {
    void frameOf(`${ROOT}/${ART[name]}`).then((frame) => {
      if (frame) { frame.packable = false; ready.set(name, frame.originalSize.height / frame.originalSize.width); }
    });
  }
  registerSkillVfx(basicKey("valbrand"), (ctx) => strike(ctx, "basic"));
  registerSkillVfx(skillKey("valbrand", "p"), steadfast);
  registerSkillVfx(skillKey("valbrand", "q"), (ctx) => strike(ctx, "q"));
  registerSkillVfx(skillKey("valbrand", "e"), (ctx) => strike(ctx, "e"));
  registerSkillVfx(skillKey("valbrand", "r"), verdict);
});
