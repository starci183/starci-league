// Brannoch v1, hunter kit (2026-12-02), docs/VFX.md 13–15.
// Basic: the portrait's half-moon axe leaves a short diagonal cut, never a flying axe.
// P: p-deep-notch's gathering gold becomes a brief Momentum glint above Brannoch, not a wound/bleed.
// Q: q-felling-arc's broad gold crescent; healing rises on the caster only for an engine heal hop.
// E: e-timber-hook's gold hook trail bites the opposite card; no pull or lasting bindings.
// R: r-last-fell's vertical white-gold finishing cut, centred on the opposite card (no falling tree).
// Split: trails, charge, flash, shake, burst, heal and card return = code; wood chips = optional painted PNGs.
// Optional pieces in resources/vfx/brannoch-v1/wood-chip-{large,curl,small}.png keep their painted colour and aspect.
// Missing PNGs use code silhouettes. CC, lane lock, stack counts and real moves belong to the board.
import type { Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { ease, lerp, mix, over, polar, shift, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { angleOf, dist } from "../particles";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { dissolver } from "../fx/dissolve";
import { loadFxEffects } from "../fx/materials";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, ramp } from "./malus-common";
import { defineVariant } from "./index";

type Path = (t: number) => Pt;
type Accent = "wood-chip-large" | "wood-chip-curl" | "wood-chip-small";
const ROOT = "vfx/brannoch-v1";
const sizes = new Map<Accent, { w: number; h: number }>();
// Use the existing palette's ochre dust and warm core for the icons' gold; no shared palette edit.
const gold = (ctx: VfxCtx): number => ctx.palette.dust?.[0] ?? ctx.palette.main;
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  if (pts.length < 3 || alpha <= 0) return;
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** A taper with a narrow tail and a hot edge; no rings or persistent object. */
const band = (g: Graphics, pts: Pt[], width: number, color: number, alpha: number): void => {
  const left: Pt[] = [], right: Pt[] = [];
  pts.forEach((p, i) => {
    const dir = angleOf(pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]);
    const u = i / (pts.length - 1);
    const half = width * (0.08 + 0.42 * Math.sin(Math.PI * u * 0.85));
    left.push(polar(p, dir + UP, half));
    right.push(polar(p, dir - UP, half));
  });
  polygon(g, [...left, ...right.reverse()], color, alpha);
};

/** Main energy is always code, so missing art cannot remove the silhouette or contact frame. */
const trail = (ctx: VfxCtx, path: Path, width: number) => {
  const body = canvas(ctx.layer, false), light = canvas(ctx.layer);
  return {
    draw: (end: number, alpha: number, start = 0): void => {
      body.g.clear(); light.g.clear();
      if (end <= start) return;
      const pts = Array.from({ length: 25 }, (_, i) => path(lerp(start, end, i / 24)));
      band(body.g, pts, width + 5, ctx.palette.deep, alpha * 0.9);
      band(body.g, pts, width, gold(ctx), alpha);
      band(light.g, pts, width + 8, gold(ctx), alpha * 0.18);
      band(light.g, pts, width * 0.42, ctx.palette.core, alpha * 0.6);
      band(light.g, pts, 2, ctx.palette.core, alpha);
    },
    done: (): void => { body.done(); light.done(); },
  };
};

/** Resolves on arrival. Its short tail drains independently of the chain promise. */
const stroke = async (ctx: VfxCtx, path: Path, width: number, secs: number): Promise<void> => {
  const s = trail(ctx, path, width);
  await over(ctx.layer, secs, (t) => s.draw(ease.in(t), Math.min(1, t * 5)));
  void over(ctx.layer, 0.18, (t) => s.draw(1, 1 - t, ease.in(t))).then(() => s.done());
};

/** Optional painted material flecks; their absence never creates a blank image node. */
const fleck = (ctx: VfxCtx, name: Accent, path: Path, rad: number, size: number, secs: number): void => {
  const frame = sizes.get(name);
  const art = frame ? piece(ctx.layer, `${ROOT}/${name}`, size, false, size * frame.h / frame.w) : null;
  const c = art ? null : canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  const burn = art ? dissolver(art.sprite, art.op, { edge: ctx.palette.core, width: 0.08 }) : null;
  void over(ctx.layer, secs, (t) => {
    const at = path(ease.out(t));
    const a = Math.min(1, t * 6) * (1 - ramp(t, 0.3, 1));
    const rotation = rad + t * 1.8;
    if (art) { pose(art, at, rotation, 1, a); burn?.set(ramp(t, 0.35, 1)); }
    if (c) {
      c.g.clear();
      const pts = [polar(at, rotation, size * 0.5), polar(at, rotation + UP, size * 0.18),
        polar(at, rotation + Math.PI, size * 0.4), polar(at, rotation - UP, size * 0.14)];
      polygon(c.g, pts, ctx.palette.deep, a);
      polygon(c.g, pts.map((p) => mix(at, p, 0.8)), gold(ctx), a);
    }
    glow.g.clear();
    band(glow.g, [polar(at, rotation, -size * 0.3), at, polar(at, rotation, size * 0.35)], 1.2, ctx.palette.core, a);
  }).then(() => { if (art) drop(art); c?.done(); glow.done(); });
};

const charge = async (ctx: VfxCtx, secs: number): Promise<void> => {
  const paths = [-0.8, 0.45, 2.6].map((a) => (t: number) => polar(ctx.from, UP + a + t * 0.4, 48 * (1 - t)));
  const rays = paths.map((p) => trail(ctx, p, 5));
  await over(ctx.layer, secs, (t) => rays.forEach((r) => r.draw(ease.in(t), t * 0.8, Math.max(0, t - 0.5))));
  rays.forEach((r) => r.done());
};

/** White card flash + directional card shake + a few broad, tapered rays, all starting at card centre. */
const impact = (ctx: VfxCtx, at: Pt, from: Pt, weight: number): void => {
  const dir = dist(at, from) > 1 ? angleOf(from, at) : -UP;
  const flash = canvas(ctx.layer);
  void over(ctx.layer, 0.16, (t) => {
    flash.g.clear(); flash.g.fillColor = col(ctx.palette.core, 0.9 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10); flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(ctx.layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(ctx.layer, 0.2, (t) => {
      const push = Math.sin(t * 32) * 7 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const rays = [-0.9, -0.38, 0.15, 0.65].map((off, i) => {
    const a = dir + Math.PI + off;
    return trail(ctx, (t) => polar(at, a, t * (55 + 22 * hash(i, at.x)) * weight), 10 * weight);
  });
  void over(ctx.layer, 0.26, (t) => rays.forEach((r) => r.draw(0.35 + 0.65 * ease.out(t), 1 - t)))
    .then(() => rays.forEach((r) => r.done()));
  for (let i = 0; i < 3; i++) {
    const a = dir + Math.PI + (i - 1) * 0.55;
    const name = (["wood-chip-large", "wood-chip-curl", "wood-chip-small"] as const)[i];
    fleck(ctx, name, (t) => shift(polar(at, a, t * (55 + 13 * i) * weight), 0, -15 * t * t), a, 12 + i * 3, 0.28);
  }
};

/** The stack icon's brief glint, not a counter, wound, or persistent aura. */
const momentumGlint = async (ctx: VfxCtx, loss = false): Promise<void> => {
  const at = shift(ctx.from, 0, 92);
  const s = trail(ctx, (t) => shift(at, (t - 0.5) * 32, Math.sin(t * Math.PI) * 12), 7);
  await over(ctx.layer, 0.12, (t) => s.draw(loss ? 1 : ease.out(t), t * (loss ? 0.65 : 1)));
  void over(ctx.layer, 0.16, (t) => s.draw(1, (loss ? 0.65 : 1) * (1 - t), loss ? t : 0)).then(() => s.done());
};

const heal = async (ctx: VfxCtx, at: Pt, beat: number): Promise<void> => {
  // Heal per Momentum, not lifesteal: nothing is sucked out of the opponent.
  const rays = [-18, 0, 18].map((x) => trail(ctx, (t) => shift(at, x + Math.sin(t * Math.PI) * 7, -25 + 55 * t), 5));
  await over(ctx.layer, 0.12, (t) => rays.forEach((r) => r.draw(ease.out(t), t * 0.7)));
  ctx.onBeat?.(beat);
  void over(ctx.layer, 0.18, (t) => rays.forEach((r) => r.draw(1, 0.7 * (1 - t), t)))
    .then(() => rays.forEach((r) => r.done()));
};

/** Never makes up an enemy or a summon-slot opposite. All contact positions come from engine hops. */
const strike = async (ctx: VfxCtx, slot: "basic" | "q" | "e" | "r"): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, slot === "r" ? 0.24 : slot === "basic" ? 0.1 : 0.16);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    if (h.kind === "heal") { await heal(ctx, h.to, i); continue; }
    if (h.kind === "shield") {
      // No Brannoch skill grants a shield; still acknowledge an unexpected support hop without a damage flash.
      ctx.onBeat?.(i); continue;
    }
    const dir = angleOf(h.from, h.to);
    let incoming = h.from;
    if (slot === "e") {
      // The curled light is a hook-shaped TRAIL. Its tip, not the sprite centre, ends at the prey's card centre.
      const path: Path = (t) => {
        const at = mix(h.from, h.to, t);
        return polar(at, dir + UP, Math.sin(t * Math.PI) * 20);
      };
      await stroke(ctx, path, 12, 0.22);
      const hook: Path = (t) => {
        const a = -Math.PI * 0.85 + t * Math.PI * 1.35;
        const end = polar({ x: 0, y: 0 }, Math.PI * 0.5, 25);
        const p = polar({ x: 0, y: 0 }, a, 25);
        return { x: h.to.x + p.x - end.x, y: h.to.y + p.y - end.y };
      };
      await stroke(ctx, hook, 14, 0.1);
      // Root/lane-lock visuals are the shared CC look and status icons; no wrap, yank or card move here.
    } else if (slot === "r") {
      incoming = shift(h.to, 0, 120);
      await stroke(ctx, (t) => mix(h.from, incoming, t), 4, 0.12);
      await stroke(ctx, (t) => mix(incoming, h.to, t), 34, 0.26);
    } else {
      const w = slot === "q" ? 90 : 52;
      const path: Path = (t) => {
        const x = -w + w * t;
        const y = Math.sin(t * Math.PI) * (slot === "q" ? -34 : 18);
        const rot = slot === "q" ? 0.12 : -0.8;
        return { x: h.to.x + x * Math.cos(rot) - y * Math.sin(rot), y: h.to.y + x * Math.sin(rot) + y * Math.cos(rot) };
      };
      incoming = path(0.85);
      await stroke(ctx, path, slot === "q" ? 24 : 11, slot === "q" ? 0.24 : 0.14);
    }
    impact(ctx, h.to, incoming, slot === "r" ? 1 + 0.3 * ctx.power : slot === "basic" ? 0.65 : 1);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.12);
};

const momentum = async (ctx: VfxCtx, loss = false): Promise<void> => {
  await momentumGlint(ctx, loss);
  const hops = hopsOf(ctx);
  for (let i = 0; i < hops.length; i++) {
    if (hops[i].kind === "heal") await heal(ctx, hops[i].to, i);
    else ctx.onBeat?.(i);
  }
};

/** Optional explicit reaction key; never infer a kill/card return from damage or a low-HP target. */
const returnedCard = async (ctx: VfxCtx): Promise<void> => {
  const c = canvas(ctx.layer, false), glow = canvas(ctx.layer);
  const start = shift(ctx.from, 0, 45);
  const end = shift(ctx.from, 0, ctx.from.y < 0 ? -160 : 160);
  await over(ctx.layer, 0.28, (t) => {
    const at = mix(start, end, ease.in(t));
    const s = 1 - t * 0.5, a = Math.min(1, t * 6) * (1 - ramp(t, 0.65, 1));
    c.g.clear(); glow.g.clear();
    c.g.fillColor = col(ctx.palette.deep, a);
    c.g.roundRect(at.x - 20 * s, at.y - 28 * s, 40 * s, 56 * s, 4); c.g.fill();
    c.g.strokeColor = col(gold(ctx), a); c.g.lineWidth = 1.2;
    c.g.roundRect(at.x - 20 * s, at.y - 28 * s, 40 * s, 56 * s, 4); c.g.stroke();
    band(glow.g, [shift(at, 0, 18 * s), at, shift(at, 0, -18 * s)], 6 * s, ctx.palette.core, a);
  });
  c.done(); glow.done();
  hopsOf(ctx).forEach((_h, i) => ctx.onBeat?.(i));
};

defineVariant("brannoch-v1", "brannoch", "Thợ săn: Đà, cung rìu, móc giữ chân và nhát đốn cuối", () => {
  void loadFxEffects();
  for (const name of ["wood-chip-large", "wood-chip-curl", "wood-chip-small"] as const) {
    void frameOf(`${ROOT}/${name}`).then((frame) => {
      if (frame) { frame.packable = false; sizes.set(name, { w: frame.originalSize.width, h: frame.originalSize.height }); }
    });
  }
  registerSkillVfx(basicKey("brannoch"), (ctx) => strike(ctx, "basic"));
  registerSkillVfx(skillKey("brannoch", "p"), (ctx) => momentum(ctx));
  registerSkillVfx(skillKey("brannoch", "q"), (ctx) => strike(ctx, "q"));
  registerSkillVfx(skillKey("brannoch", "e"), (ctx) => strike(ctx, "e"));
  registerSkillVfx(skillKey("brannoch", "r"), (ctx) => strike(ctx, "r"));
  registerSkillVfx("brannoch_chainbreak", (ctx) => momentum(ctx, true), "Đứt chuỗi · mất Đà");
  registerSkillVfx("brannoch_downed", (ctx) => momentum(ctx, true), "Bị hạ · mất Đà");
  registerSkillVfx("brannoch_return", returnedCard, "Hạ gục · lá R về tay");
});
