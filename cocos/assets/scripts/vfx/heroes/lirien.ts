// Default: lirien-v2, the sealed violet/lilac icon set. The implementation below remains selectable as lirien-ivory.
// Legacy VFX of Lirien, the Crystal Queen: the hybrid look (owner, 2026-11-30): painted PNG sprites performed by code. The pieces
// are hand-painted with Codex imagegen on Claude's computed frames (the keyframe sheets (deleted 2026-12-02; sprites live in assets/resources/vfx/lirien/), docs/ART.md section 7)
// and live in assets/resources/vfx/lirien/, each painted POINTING RIGHT (0 degrees). This file only performs them: the
// path, the timing, scale, rotation, fade and additive light, plus a few gentle glints. It began as variant lirien-paint
// (Q only) and now covers every slot.
// Owner rules for Lirien: her crystal is IVORY WHITE, never blue; light is emissive and lights what it touches (an additive
// glow on the card it reaches); the enemy beam she catches is violet, the beam she sends back is ivory; effects are gentle.
// Sprites: shard, greatshard, prism, pane, impact, trail (painted), glow, beam-ivory, beam-violet (emissive gradients).
// The keyframes and numbers below follow the frames in the keyframe sheets (deleted 2026-12-02; sprites live in assets/resources/vfx/lirien/).
//
// Timings (seconds, speed 1): basic ~0.9, P ~1.0, Q ~1.6 (+0.18 per extra shard), E ~1.0 (the pane holds and fades behind
// the promise), reflect ~1.2, R ~2.4. onBeat fires on each landing, on the shatter (P) and when the ward closes (E).
import { gfx, Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import { DOWN, ease, emit, over, polar, shift, sparks, TAU, UP, wait } from "../helpers";
import { angleOf, dist, mix } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import "../variants/lirien-v1";
import "../variants/lirien-v2";
import "../scenarios/lirien";
import { defineVariant, VARIANTS } from "../variants/index";

const KEY_REFLECT = "lirien_reflect";
type Layer = VfxCtx["layer"];

/** Lirien's own colours (owner: ivory, never blue): hot near-white core, warm ivory, a soft lavender-grey shade; violet = the enemy's beam. */
const IVORY = { core: 0xfffdf6, main: 0xf4ead6, shade: 0xb9aec8, glint: [0xffffff, 0xfff6e2, 0xf2e6cc] };
const VIOLET = [0xd9b8ff, 0xa070ff];

/** The size (px) each sprite is created at (the PNG's aspect ratio); the code scales from there. */
const SIZE: Record<string, [number, number]> = {
  shard: [96, 36],
  greatshard: [120, 64],
  prism: [96, 45],
  pane: [140, 105],
  impact: [150, 131],
  trail: [256, 40],
  glow: [128, 128],
  "beam-ivory": [256, 40],
  "beam-violet": [256, 40],
};

/** One painted piece on the VFX layer; `additive` makes it add light (beams, glows, flashes) instead of covering. */
type Piece = { node: Node; op: UIOpacity; w: number; h: number };

const piece = (layer: Layer, name: keyof typeof SIZE | string, at: Pt, additive: boolean, w = SIZE[name][0], h = SIZE[name][1]): Piece => {
  const node = image(layer, `vfx/lirien/${name}`, w, h, at.x, at.y);
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts).
  const blend = node.getComponent(Sprite) as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op, w, h };
};

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Places a piece: position, rotation in radians (0 = pointing right), scale (sx, sy) and opacity 0..1. */
const pose = (p: Piece, at: Pt, rad: number, sx: number, alpha: number, sy = sx): void => {
  if (!p.node.isValid) return;
  p.node.setPosition(at.x, at.y);
  p.node.angle = (rad * 180) / Math.PI;
  p.node.setScale(sx, sy);
  p.op.opacity = Math.round(255 * clamp01(alpha));
};

/** Lays a piece from `a` to `b` (its length stretched to the distance), `thick` px across. */
const span = (p: Piece, a: Pt, b: Pt, thick: number, alpha: number): void => {
  pose(p, mix(a, b, 0.5), angleOf(a, b), Math.max(0.001, dist(a, b) / p.w), alpha, thick / p.h);
};

const drop = (...ps: Piece[]): void => ps.forEach((p) => p.node.isValid && p.node.destroy());

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** A few four-point glints (thin crossed blades) that pop and fade around `at`: the "few glints" of the look. */
const glints = (layer: Layer, at: Pt, n: number, spread: number, secs: number, size = 18): void => {
  for (let i = 0; i < n; i++) {
    const pt = { x: at.x + (Math.random() - 0.5) * spread * 2, y: at.y + (Math.random() - 0.5) * spread * 1.4 };
    const s = size * (0.6 + Math.random() * 0.7);
    const rot = 0.2 + (Math.random() - 0.5) * 0.4;
    void (async (): Promise<void> => {
      await wait(layer, Math.random() * secs);
      const life = 0.22 + Math.random() * 0.18;
      for (const r of [rot, rot + UP]) emit(layer, pt, { color: [IVORY.core], kind: "blade", life: [life, life], size: [s, s * 0.1], alpha: 0.95, rotation: r });
    })();
  }
};

/** Diamond dust settling after a hit: a handful of tiny ivory motes drifting down and fading (afterglow). */
const dust = (layer: Layer, at: Pt, n: number, spread: number): void => {
  for (let i = 0; i < n; i++)
    emit(layer, shift(at, (Math.random() - 0.5) * spread * 2, (Math.random() - 0.3) * spread), {
      color: IVORY.glint, kind: "dot", life: [0.6, 1.1], size: [4, 1], alpha: 0.85, speed: [8, 30], angle: [DOWN - 0.6, DOWN + 0.6], drag: 0.8,
    });
};

/**
 * The hit ON a card: the painted splinter burst, a soft glow that lights the card (light touches what it reaches), a few
 * thin sparks thrown back along the path and glints; `k` = weight (1 normal, ~1.4 for R).
 */
const hit = (layer: Layer, at: Pt, dir: number, k: number): Promise<void> => {
  const burst = piece(layer, "impact", at, true);
  const light = piece(layer, "glow", at, true);
  sparks(layer, at, Math.round(5 * k), IVORY.glint, [60, 170], { angle: [dir + Math.PI - 1, dir + Math.PI + 1], size: [16, 2], life: [0.2, 0.4] });
  glints(layer, at, Math.round(3 * k), 34 * k, 0.25, 22 * k);
  return over(layer, 0.45, (t) => {
    const f = ease.out(t);
    pose(burst, at, dir, (0.55 + 0.5 * f) * k, 1 - t * t);
    pose(light, at, 0, (1.1 + 0.7 * f) * k, 0.85 * (1 - t));
  }).then(() => {
    drop(burst, light);
    dust(layer, at, Math.round(6 * k), 30 * k);
  });
};

/**
 * One crystal from `hover` to `to`: it forms in its glow pointing at the target (charge), holds, flies on one straight line
 * with its light trail behind (travel), and resolves on contact. `sprite` is shard or greatshard; `scale` its size.
 */
const flight = async (layer: Layer, sprite: string, hover: Pt, to: Pt, o: { form: number; hold: number; fly: number; scale: number; trail: number; aim0?: number }): Promise<void> => {
  const dir = angleOf(hover, to);
  const len = dist(hover, to);
  const glow = piece(layer, "glow", hover, true);
  const trail = piece(layer, "trail", hover, true);
  const body = piece(layer, sprite, hover, false);
  // 1 charge: the crystal grows in its glow and trembles slightly, pointing at the target (or along `aim0`, its formation
  // angle, turning to the target during the hold)
  const aim0 = o.aim0 ?? dir;
  await over(layer, o.form, (t) => {
    const f = ease.out(t);
    pose(glow, hover, 0, (0.4 + 0.5 * f) * o.scale, 0.7 * f);
    pose(body, shift(hover, Math.sin(t * 60) * 1.2 * f, 0), aim0, (0.35 + 0.65 * f) * o.scale, f);
  });
  const turn = aim0 === dir ? 0 : Math.atan2(Math.sin(dir - aim0), Math.cos(dir - aim0));
  if (turn !== 0) await over(layer, Math.max(0.12, o.hold), (t) => pose(body, hover, aim0 + turn * ease.inOut(t), o.scale, 1));
  else if (o.hold > 0) await wait(layer, o.hold);
  glints(layer, hover, 1, 6, 0.01, 26 * o.scale);
  // 2 travel: straight line, accelerating; the trail spans from behind the crystal to the crystal
  const reach = o.trail * o.scale;
  await over(layer, o.fly, (t) => {
    const f = ease.in(t);
    const at = mix(hover, to, f);
    pose(body, at, dir, o.scale, 1);
    const back = mix(at, hover, Math.min(len * f, reach) / Math.max(1, len));
    span(trail, back, at, 26 * o.scale, 0.85);
    pose(glow, hover, 0, (0.9 - 0.4 * f) * o.scale, 0.7 * (1 - f));
  });
  drop(body, glow);
  // the trail fades behind the hit
  void over(layer, 0.25, (t) => {
    const back = mix(to, hover, (reach * (1 - t)) / Math.max(1, len));
    span(trail, back, to, 26 * o.scale * (1 - 0.5 * t), 0.85 * (1 - t));
  }).then(() => drop(trail));
};

// ---- basic: one small shard from the sceptre, a clean throw ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const hover = shift(h.from, 24, 56);
    await flight(ctx.layer, "shard", hover, h.to, { form: 0.3, hold: 0.08, fly: 0.22, scale: 0.7, trail: 150 });
    void hit(ctx.layer, h.to, angleOf(hover, h.to), 0.7);
    ctx.onBeat?.(i);
    await wait(ctx.layer, 0.15);
  }
};

// ---- P Prism Shatter: a prism forms over the hit enemy, its cracks light up, it shatters on six 60-degree spokes ----

const passive = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    const at = shift(hops[i].to, 40, 70);
    const glow = piece(ctx.layer, "glow", at, true);
    const prism = piece(ctx.layer, "prism", at, false);
    // 1 form (0.42 s): the prism grows upright in a soft glow
    await over(ctx.layer, 0.42, (t) => {
      const f = ease.out(t);
      pose(glow, at, 0, 0.3 + 0.4 * f, 0.6 * f);
      pose(prism, at, UP, 0.3 + 0.55 * f, f);
    });
    // 2 tension (0.14 s): it trembles, the glow tightens and brightens
    await over(ctx.layer, 0.14, (t) => {
      pose(glow, at, 0, 0.7 - 0.2 * t, 0.6 + 0.4 * t);
      pose(prism, shift(at, Math.sin(t * 80) * 1.5, 0), UP, 0.85 + 0.05 * t, 1);
    });
    drop(prism);
    // 3 shatter: six identical fragments leave on 60-degree spokes (flattened 0.55 like the board), a flash, the number
    ctx.onBeat?.(i);
    const frags = Array.from({ length: 6 }, (_, k) => {
      const a = (k * TAU) / 6;
      const end = polar(at, a, 70, 0.55);
      return { p: piece(ctx.layer, "shard", at, false), end, dir: angleOf(at, end) };
    });
    glints(ctx.layer, at, 3, 26, 0.2, 20);
    void over(ctx.layer, 0.5, (t) => {
      const f = ease.out(t);
      for (const fr of frags) pose(fr.p, mix(at, fr.end, f), fr.dir + t * 0.6, 0.3, 1 - t * t);
      pose(glow, at, 0, 0.5 + 0.9 * f, 1 - t);
    }).then(() => {
      drop(glow, ...frags.map((f) => f.p));
      dust(ctx.layer, at, 5, 26);
    });
    await wait(ctx.layer, 0.25);
  }
};

// ---- Q Shard Bolt (owner, 2026-11-30: "3 tia tam giác 3 góc, 1 vuông góc 2 cạnh và 1 đi chéo"): three identical shards
// fan out of ONE corner above Lirien at exactly 0, 45 and 90 degrees (one along each edge of the corner, one on its
// diagonal), then each turns to the target and flies on one straight line ----

const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const n = hops.length;
  await Promise.all(
    hops.map(async (h, i) => {
      // the frame's hover offsets: (-34, 77), (0, 70), (34, 77) for three shards, one straight line each to the target
      // the corner sits above the caster's card; its two edges are the right-angle split around the aim (aim -45, +45)
      const corner = shift(h.from, 0, 58);
      const aim = angleOf(corner, h.to);
      const a0 = n > 1 ? aim - Math.PI / 4 + ((Math.PI / 2) * i) / (n - 1) : aim;
      const hover = polar(corner, a0, 44);
      await flight(ctx.layer, "shard", hover, h.to, { form: 0.55, hold: 0.12 + i * 0.18, fly: 0.3, scale: 1, trail: 220, aim0: a0 });
      ctx.onBeat?.(i);
      await hit(ctx.layer, h.to, angleOf(hover, h.to), 1);
    }),
  );
  // 4 afterglow: a short calm before the next input
  await wait(ctx.layer, 0.2);
};

// ---- E Crystal Ward: an ivory pane forms above the protected card, facing the enemy row; it closes, holds, fades ----

/** Where the pane stands for a warded card, and its long axis (perpendicular to the line toward `enemy`). */
const paneOf = (at: Pt, enemy: Pt | undefined): { c: Pt; rad: number } => {
  const toward = enemy && dist(at, enemy) > 20 ? angleOf(at, enemy) : UP;
  return { c: polar(at, toward, 82), rad: toward + UP };
};

const ward = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const at = hops[0]?.to ?? ctx.from;
  const { c, rad } = paneOf(at, undefined);
  const glow = piece(ctx.layer, "glow", c, true);
  const pane = piece(ctx.layer, "pane", c, false);
  // 1 form (0.5 s): the pane unfolds from its centre line (x first, then y), glow behind, a few glints
  glints(ctx.layer, c, 3, 50, 0.4, 18);
  await over(ctx.layer, 0.5, (t) => {
    const f = ease.out(t);
    pose(glow, c, 0, 0.5 + 0.6 * f, 0.55 * f, 0.35 + 0.3 * f);
    pose(pane, c, rad, 0.2 + 0.8 * f, f, 0.15 + 0.5 * f);
  });
  // closed: one beat per hop
  for (let i = 0; i < Math.max(1, hops.length); i++) ctx.onBeat?.(i);
  // 2 hold and 4 fade, behind the promise
  void (async (): Promise<void> => {
    await over(ctx.layer, 0.45, (t) => {
      pose(pane, shift(c, 0, Math.sin(t * 6) * 1.5), rad, 1, 1, 0.65);
      pose(glow, c, 0, 1.1, 0.5 + 0.1 * Math.sin(t * 9), 0.65);
    });
    dust(ctx.layer, c, 6, 50);
    await over(ctx.layer, 0.4, (t) => {
      pose(pane, c, rad, 1 + 0.05 * t, 1 - t, 0.65);
      pose(glow, c, 0, 1.1, 0.5 * (1 - t), 0.65);
    });
    drop(pane, glow);
  })();
  await wait(ctx.layer, 0.3);
};

// ---- reflect (E answer): the enemy's violet beam is caught by the pane, which sends it back as ivory light ----

const reflect = async (ctx: VfxCtx): Promise<void> => {
  const h = ctx.hops?.[0];
  const at = h?.from ?? ctx.from;
  const enemy = h?.to ?? ctx.to[0] ?? shift(ctx.from, 0, 300);
  const { c, rad } = paneOf(at, enemy);
  const dir = angleOf(c, enemy);
  // the two beams run 10 px apart on parallel lines: violet arriving, ivory leaving (frame: beam_offset_px)
  const off = { x: -Math.sin(dir) * 10, y: Math.cos(dir) * 10 };
  const inA = shift(enemy, off.x, off.y);
  const inB = shift(c, off.x, off.y);
  const outA = shift(c, -off.x, -off.y);
  const outB = shift(enemy, -off.x, -off.y);
  const pane = piece(ctx.layer, "pane", c, false);
  const glow = piece(ctx.layer, "glow", c, true);
  const vin = piece(ctx.layer, "beam-violet", inA, true);
  const vout = piece(ctx.layer, "beam-ivory", outA, true);
  // 1 the pane snaps up (0.22 s)
  await over(ctx.layer, 0.22, (t) => {
    const f = ease.out(t);
    pose(pane, c, rad, 0.4 + 0.6 * f, f, 0.65 * f);
    pose(glow, c, 0, 0.6 * f, 0.4 * f, 0.5);
  });
  // 2 the violet beam arrives along its straight line; where it touches, the pane lights violet-white
  await over(ctx.layer, 0.25, (t) => {
    const f = ease.in(t);
    span(vin, inA, mix(inA, inB, f), 22, 0.9);
  });
  glints(ctx.layer, c, 3, 30, 0.12, 24);
  // 3 flare (0.12 s), then the ivory beam leaves for the enemy; the violet one fades
  await over(ctx.layer, 0.12, (t) => {
    pose(glow, c, 0, 0.9 + 0.5 * t, 0.9, 0.6);
    span(vin, inA, inB, 22 * (1 - 0.5 * t), 0.9 * (1 - t));
  });
  drop(vin);
  await over(ctx.layer, 0.28, (t) => {
    const f = ease.in(t);
    span(vout, outA, mix(outA, outB, f), 24, 1);
    pose(glow, c, 0, 1.4 - 0.6 * t, 0.9 - 0.4 * t, 0.6);
  });
  ctx.onBeat?.(0);
  void hit(ctx.layer, enemy, dir, 1.05);
  // 4 afterglow: the beam thins and fades, the pane dissolves
  await over(ctx.layer, 0.35, (t) => {
    span(vout, outA, outB, 24 * (1 - t), 1 - t);
    pose(pane, c, rad, 1, 1 - t, 0.65);
    pose(glow, c, 0, 0.8, 0.5 * (1 - t), 0.6);
  });
  drop(vout, pane, glow);
  dust(ctx.layer, c, 5, 40);
};

// ---- R Shardfall: light gathers on Lirien; a great shard forms high above every enemy and falls straight down ----

const shardfall = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  const home = shift(ctx.from, 0, 40);
  // 1 gather (1.0 s): ivory motes drawn into a soft glow above the caster
  const halo = piece(ctx.layer, "glow", home, true);
  void over(ctx.layer, 1.0, (t) => {
    pose(halo, home, 0, 0.5 + 0.7 * t, 0.7 * Math.min(1, t * 2));
    if (Math.random() < 0.5) {
      const a = Math.random() * TAU;
      const r = 90 * (1.1 - t * 0.4);
      emit(ctx.layer, polar(home, a, r), { color: IVORY.glint, kind: "blade", life: [0.22, 0.28], size: [10, 2], alpha: 0.9, speed: [r * 3.6, r * 4], angle: [a + Math.PI, a + Math.PI], rotation: a });
    }
  }).then(() =>
    over(ctx.layer, 0.4, (t) => pose(halo, home, 0, 1.2 + 0.4 * t, 0.7 * (1 - t))).then(() => drop(halo)),
  );
  glints(ctx.layer, home, 4, 50, 0.9, 22);
  await Promise.all(
    hops.map(async (h, i) => {
      // vertical drift: the shard forms 330 px above its target and falls straight down; the volley lands left to right
      const top = shift(h.to, 0, 330);
      await wait(ctx.layer, 0.45 + i * 0.08);
      await flight(ctx.layer, "greatshard", top, h.to, { form: 0.6, hold: 0.47 + i * 0.04, fly: 0.32, scale: 1, trail: 200 });
      ctx.onBeat?.(i);
      await hit(ctx.layer, h.to, DOWN, 1.35);
    }),
  );
  await wait(ctx.layer, 0.2);
};

const install = (): void => {
  registerSkillVfx(basicKey("lirien"), basic);
  registerSkillVfx(skillKey("lirien", "p"), passive);
  registerSkillVfx(skillKey("lirien", "q"), shardBolt);
  registerSkillVfx(skillKey("lirien", "e"), ward);
  registerSkillVfx(skillKey("lirien", "r"), shardfall);
  registerSkillVfx(KEY_REFLECT, reflect, "Phản chiêu (E)");
};

defineVariant("lirien-ivory", "lirien", "Bản cũ: pha lê ngà vẽ tay", install);
VARIANTS.get("lirien-v2")?.install();
