// Variant "lirien-paint" (owner, 2026-11-30): the hybrid VFX test. The pieces are hand-painted sprites drawn with Codex
// imagegen (docs/ART.md: geometry sketch first, then gouache paint, materials by physics), and this code only performs
// them: the path, the timing, scale, rotation, fade and additive light. Q Shard Bolt only; the other skills stay as they are.
// Sprites: assets/resources/vfx/lirien/{shard,trail,impact,glow}.png, each painted pointing RIGHT (0 degrees).
import { gfx, Sprite, UIOpacity, type Node } from "cc";
import { image } from "../../ui/kit";
import { ease, over, shift, sparks, wait } from "../helpers";
import { angleOf, dist, mix } from "../particles";
import { registerSkillVfx, skillKey } from "../registry";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

/** One painted piece on the VFX layer; `additive` makes it add light (beams, glows, flashes) instead of covering. */
type Piece = { node: Node; op: UIOpacity };

const piece = (layer: Node, name: string, w: number, h: number, at: Pt, additive: boolean): Piece => {
  const node = image(layer, `vfx/lirien/${name}`, w, h, at.x, at.y);
  // Sprite keeps these blend factors at runtime; the 3.8 typings do not declare them (as in particles.ts).
  const blend = node.getComponent(Sprite) as unknown as { srcBlendFactor: number; dstBlendFactor: number };
  blend.srcBlendFactor = gfx.BlendFactor.SRC_ALPHA;
  blend.dstBlendFactor = additive ? gfx.BlendFactor.ONE : gfx.BlendFactor.ONE_MINUS_SRC_ALPHA;
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return { node, op };
};

/** Places a piece: position, rotation in radians (0 = pointing right), uniform scale and opacity 0..1. */
const pose = (p: Piece, at: Pt, rad: number, scale: number, alpha: number): void => {
  p.node.setPosition(at.x, at.y);
  p.node.angle = (rad * 180) / Math.PI;
  p.node.setScale(scale, scale);
  p.op.opacity = Math.round(255 * Math.max(0, Math.min(1, alpha)));
};

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));

/** Blue-white sparkle colours of the crystal, for the few gentle glints at impact. */
const GLINT = [0xffffff, 0xd8f4ff, 0x8fd8ff];

/**
 * Q Shard Bolt. Per the VFX sketch: 1 charge, a shard forms above Lirien's card inside a soft glow; 2 travel, it flies on
 * one straight line to the target, its light trail stretching behind; 3 impact, a splinter burst and a flash ON the target
 * card (the number comes from the board); 4 afterglow fading. Several hits fire one after another on the same line.
 */
const shardBolt = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const n = hops.length;
  await Promise.all(
    hops.map(async (h, i) => {
      // Shards hover side by side above the caster, then each flies straight from its hover point to the target.
      const fan = (i - (n - 1) / 2) * 34;
      const hover = shift(h.from, fan, 70);
      const dir = angleOf(hover, h.to);
      const len = dist(hover, h.to);
      const glow = piece(layer, "glow", 150, 150, hover, true);
      const trail = piece(layer, "trail", 260, 60, hover, true);
      const shard = piece(layer, "shard", 124, 56, hover, false);
      const hit = piece(layer, "impact", 180, 148, h.to, true);
      const flash = piece(layer, "glow", 220, 220, h.to, true);

      // 1 charge (0.55 s): the shard grows in its glow and trembles slightly, pointing at the target.
      await over(layer, 0.55 + i * 0.06, (t) => {
        const f = ease.out(t);
        const tremble = Math.sin(t * 60) * 1.5 * f;
        pose(glow, hover, 0, 0.4 + 0.6 * f, 0.75 * f);
        pose(shard, shift(hover, tremble, 0), dir, 0.35 + 0.65 * f, f);
      });
      await wait(layer, i * 0.18);

      // 2 travel (0.3 s): straight line, accelerating; the trail spans from behind the shard to the shard.
      await over(layer, 0.3, (t) => {
        const f = ease.in(t);
        const at = mix(hover, h.to, f);
        pose(shard, at, dir, 1, 1);
        const span = Math.min(len * f, 260);
        pose(trail, mix(at, hover, (span / Math.max(1, len)) * 0.5), dir, Math.max(0.2, span / 260), 0.9);
        pose(glow, hover, 0, 1 - f * 0.5, 0.75 * (1 - f));
      });
      shard.node.destroy();
      glow.node.destroy();

      // 3 impact (0.45 s): splinter burst and a flash on the card, a few gentle glints; the beat shows the number.
      ctx.onBeat?.(i);
      sparks(layer, h.to, 6, GLINT, [60, 160]);
      await over(layer, 0.45, (t) => {
        const f = ease.out(t);
        pose(hit, h.to, dir, 0.6 + 0.6 * f, 1 - t);
        pose(flash, h.to, 0, 0.5 + 0.5 * f, 0.9 * (1 - t));
        pose(trail, trail.node.position as unknown as Pt, dir, (trail.node.scale.x) * (1 - 0.6 * f), 0.9 * (1 - t));
      });
      trail.node.destroy();
      hit.node.destroy();
      flash.node.destroy();
    }),
  );
  // 4 afterglow: a short calm before the next input.
  await wait(layer, 0.3);
};

defineVariant("lirien-paint", "lirien", "Hybrid test: hand-painted sprites (Codex) performed by code; Q Shard Bolt only", () => {
  registerSkillVfx(skillKey("lirien", "q"), shardBolt);
});
