// Krillmaw v1: icon Q's water bubble, E's fanning jets and R's vertical water column.
// Charge -> target-centred flash / directional shake / splash -> fast fade (VFX.md 13–15).
// Painted bodies keep their colours; light is code. Hunger and Torrent persist only as board icons.
import { Node, type Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, emit, lob, mix, over, shift, TAU, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { loadFxEffects } from "../fx/materials";
import { dissolver } from "../fx/dissolve";
import type { Palette, Pt, VfxCtx } from "../types";
import { hash, hopsOf, piece, pose, ramp, type Piece } from "./malus-common";
import { defineVariant } from "./index";

type Layer = VfxCtx["layer"];
type Shape = "bubble" | "jet" | "splash" | "column";
const ROOT = "vfx/krillmaw-v1";
const ready = new Set<Shape>();
// The supplied PNGs point diagonally up/right (Q/E), up (splash), and down (column foot).
// Pixel-space tail/contact anchors, in Cocos y-up coordinates relative to the PNG centre.
const ART = {
  bubble: { file: "acid-bubble", size: [256, 195], tail: { x: -124, y: -93.5 }, tip: { x: 113, y: 57.5 }, thickness: 100 },
  jet: { file: "water-jet", size: [256, 195], tail: { x: -124, y: -93.5 }, tip: { x: 113, y: 57.5 }, thickness: 80 },
  splash: { file: "splash-crown", size: [256, 138], tail: { x: 0, y: 0 }, tip: { x: 0, y: 1 }, thickness: 138 },
  column: { file: "water-column", size: [256, 405], tail: { x: 0, y: 198.5 }, tip: { x: 0, y: -198.5 }, thickness: 248 },
} as const;

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** Local silhouettes: each shape has a distinct outline even when its PNG is absent. */
const silhouette = (g: Graphics, name: Shape, w: number, h: number, color: number, alpha: number): void => {
  if (name === "bubble") {
    g.fillColor = col(color, alpha);
    g.ellipse(0, 0, w / 2, h / 2);
    g.fill();
  } else if (name === "splash") {
    const pts = Array.from({ length: 24 }, (_, i) => {
      const a = i * TAU / 24;
      const r = i % 2 ? 0.22 : 0.4 + 0.1 * hash(i, 7);
      return { x: Math.cos(a) * w * r, y: Math.sin(a) * h * r };
    });
    polygon(g, pts, color, alpha);
  } else {
    polygon(g, [
      { x: -w / 2, y: -h * 0.2 }, { x: -w * 0.2, y: -h * 0.44 },
      { x: w * 0.3, y: -h * 0.3 }, { x: w / 2, y: 0 },
      { x: w * 0.3, y: h * 0.4 }, { x: -w * 0.1, y: h * 0.32 },
      { x: -w / 2, y: h * 0.14 },
    ], color, alpha);
  }
};

/** Optional painted body plus code rim and white core. Never creates a missing-image placeholder. */
const water = (layer: Layer, name: Shape, w: number, h: number, p: Palette) => {
  const dark = canvas(layer, false);
  const art = ART[name];
  const bodyRoot = new Node("KrillmawWater");
  bodyRoot.layer = layer.layer;
  layer.addChild(bodyRoot);
  const body: Piece | null = ready.has(name)
    ? piece(bodyRoot, `${ROOT}/${art.file}`, art.size[0], false, art.size[1]) : null;
  if (body) {
    // Rotate BEFORE stretching along the flight axis; stretching the diagonal PNG directly bends it off target.
    const dir = name === "splash" ? 0 : angleOf(art.tail, art.tip);
    const pivot = name === "bubble" ? art.tip : name === "splash" ? { x: 0, y: 0 } : mix(art.tail, art.tip, 0.5);
    pose(body, { x: -pivot.x * Math.cos(dir) - pivot.y * Math.sin(dir),
      y: pivot.x * Math.sin(dir) - pivot.y * Math.cos(dir) }, -dir, 1, 0);
  }
  const light = canvas(layer);
  const dissolve = body ? dissolver(body.sprite, body.op, { edge: p.core, width: 0.08 }) : null;
  return {
    place: (at: Pt, rad: number, sx: number, sy: number, alpha: number, heat = 0, erosion = 0): void => {
      for (const c of [dark, light]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = rad * 180 / Math.PI;
        c.g.node.setScale(sx, sy);
      }
      silhouette(dark.g, name, w * 1.06, h * 1.12, p.deep, alpha * 0.85);
      if (body) {
        bodyRoot.setPosition(at.x, at.y);
        bodyRoot.angle = rad * 180 / Math.PI;
        bodyRoot.setScale(sx * w / (name === "splash" ? art.size[0] : dist(art.tail, art.tip)), sy * h / art.thickness);
        body.op.opacity = Math.round(255 * alpha);
        dissolve?.set(erosion);
      } else silhouette(dark.g, name, w, h, p.main, alpha * 0.9);
      // Thin hot edge and bright interior, drawn independently of the painted body.
      if (name === "bubble") {
        light.g.strokeColor = col(p.core, alpha * (0.7 + 0.3 * heat));
        light.g.lineWidth = 1.2;
        light.g.ellipse(-w * 0.08, h * 0.06, w * 0.38, h * 0.37);
        light.g.stroke();
        silhouette(light.g, name, w * 0.26, h * 0.2, p.core, alpha * (0.55 + 0.45 * heat));
      } else {
        silhouette(light.g, name, w * 0.94, h * 0.65, p.main, alpha * 0.35);
        silhouette(light.g, name, w * 0.85, h * 0.13, p.core, alpha * (0.75 + 0.25 * heat));
      }
    },
    done: (): void => { if (bodyRoot.isValid) bodyRoot.destroy(); dark.done(); light.done(); },
  };
};

const pulse = async (ctx: VfxCtx, at: Pt, secs = 0.22): Promise<void> => {
  const s = water(ctx.layer, "splash", 92, 64, ctx.palette);
  await over(ctx.layer, secs, (t) => {
    const a = Math.sin(Math.PI * t);
    s.place(at, t * 0.3, 0.4 + 0.6 * ease.out(t), 0.4 + 0.6 * ease.out(t), a * 0.65, a);
  });
  s.done();
};

/** Each impact originates exactly at the target centre. Droplets recoil against the incoming blow. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, p = ctx.palette, weight = 1): void => {
  const { layer } = ctx;
  const dir = angleOf(from, at);
  const c = canvas(layer);
  void over(layer, 0.16, (t) => {
    c.g.clear();
    c.g.fillColor = col(p.core, 0.85 * (1 - t) ** 2);
    c.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    c.g.fill();
  }).then(() => c.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.2, (t) => {
      const shove = Math.sin(t * 36) * 7 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * shove, base.y + Math.sin(dir) * shove);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const s = water(layer, "splash", 190 * weight, 135 * weight, p);
  void over(layer, 0.3, (t) => {
    const f = 0.45 + 0.6 * ease.out(t);
    s.place(at, dir, f, f, 1 - ramp(t, 0.18, 1), 1 - t, t);
  }).then(() => s.done());
  for (let i = 0; i < 6; i++) {
    const a = dir + Math.PI + (hash(i, at.x, at.y) - 0.5) * 2.8;
    emit(layer, at, { color: [p.core, p.main], kind: "dot", life: [0.22, 0.38],
      size: [15 * weight, 3 * weight], alpha: 0.9, speed: [180 * weight, 320 * weight],
      angle: [a, a], gravity: -480, drag: 2 });
  }
};

/** A jet grows to its endpoint; only its contact frame reports the beat. */
const jet = async (ctx: VfxCtx, from: Pt, to: Pt, width: number, secs: number, beat: number): Promise<void> => {
  const s = water(ctx.layer, "jet", 180, width, ctx.palette);
  const dir = angleOf(from, to);
  const place = (t: number, alpha: number, erosion = 0): void => {
    const end = mix(from, to, t);
    s.place(mix(from, end, 0.5), dir, Math.max(0.01, dist(from, end) / 180), 1, alpha, 0.5, erosion);
  };
  await over(ctx.layer, secs, (t) => place(ease.in(t), 1));
  ctx.onBeat?.(beat);
  hit(ctx, to, from, ctx.palette, width > 25 ? 0.9 : 0.65);
  void over(ctx.layer, 0.18, (t) => place(1, 1 - t, t)).then(() => s.done());
};

/** Basic and temporary attack cards both use this key. Extra engine hits become thinner torrent forks. */
const attack = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await pulse(ctx, ctx.from, 0.12);
  let primary = hops[0].to;
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const main = i === 0 || dist(h.to, primary) < 5;
    if (main) primary = h.to;
    await jet(ctx, main ? h.from : primary, h.to, main ? 28 : 15, main ? 0.18 : 0.07, i);
  }
  await wait(ctx.layer, 0.12);
};

const appetite = async (ctx: VfxCtx): Promise<void> => {
  await pulse(ctx, ctx.from, 0.18);
  // No Hunger text or stack count: that belongs to the board.
  (ctx.hops ?? [{ to: ctx.from }]).forEach((_h, i) => ctx.onBeat?.(i));
  await wait(ctx.layer, 0.1);
};

const bubble = async (ctx: VfxCtx): Promise<void> => {
  const p = ctx.palette; // The sealed Q icon is blue water, including the missing-PNG fallback.
  await pulse(ctx, ctx.from, 0.16);
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const s = water(ctx.layer, "bubble", 85, 38, p);
    const path = lob(h.from, h.to, 85);
    await over(ctx.layer, 0.3, (t) => {
      const swell = 0.8 + 0.3 * Math.sin(Math.PI * t);
      const progress = ease.inOut(t);
      s.place(path(progress), angleOf(path(Math.max(0, progress - 0.01)), path(Math.min(1, progress + 0.01))), swell, swell, 1, 0.4);
    });
    s.done();
    ctx.onBeat?.(i);
    hit(ctx, h.to, path(0.95), p);
    // Shred is drawn by the caller's shared statusMark, never by this effect.
  }
  await wait(ctx.layer, 0.15);
};

const torrent = async (ctx: VfxCtx): Promise<void> => {
  // E is a self buff. Its cast has no damage hops; subsequent attacks carry the actual splash victims.
  if (ctx.hops?.length || (!ctx.hops && ctx.to.some((p) => dist(p, ctx.from) > 20))) return attack(ctx);
  await pulse(ctx, ctx.from, 0.24);
  ctx.onBeat?.(0);
  await wait(ctx.layer, 0.12);
};

const depthCharge = async (ctx: VfxCtx): Promise<void> => {
  await pulse(ctx, ctx.from, 0.24);
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const top = shift(h.to, 0, 190);
    const s = water(ctx.layer, "column", 190, 60, ctx.palette);
    await over(ctx.layer, 0.22, (t) => {
      const tip = mix(top, h.to, ease.in(t));
      s.place(mix(top, tip, 0.5), -UP, Math.max(0.01, dist(top, tip) / 190), 1, Math.min(1, t * 4), t);
    });
    ctx.onBeat?.(i);
    hit(ctx, h.to, top, ctx.palette, 1.35);
    void over(ctx.layer, 0.22, (t) => s.place(mix(top, h.to, 0.5), -UP, 1, 1 - 0.6 * t, 1 - t, 1 - t, t)).then(() => s.done());
  }
  await wait(ctx.layer, 0.18);
};

defineVariant("krillmaw-v1", "krillmaw", "Áp lực nước: bọt axit, tia nước lan, cột nước", () => {
  void loadFxEffects();
  for (const name of ["bubble", "jet", "splash", "column"] as Shape[]) {
    void frameOf(`${ROOT}/${ART[name].file}`).then((frame) => {
      if (frame) { frame.packable = false; ready.add(name); }
    });
  }
  registerSkillVfx(basicKey("krillmaw"), attack);
  registerSkillVfx(skillKey("krillmaw", "p"), appetite);
  registerSkillVfx(skillKey("krillmaw", "q"), bubble);
  registerSkillVfx(skillKey("krillmaw", "e"), torrent);
  registerSkillVfx(skillKey("krillmaw", "r"), depthCharge);
});
