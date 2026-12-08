// Mirri v1, VFX.md 13–15. Icon references: art/mirri/final/ (viewed at 256px plus card.jpg).
// basic: a small violet palm-light dart, distinct from Q's open palm imprint.
// P passive-mirror: silver/violet wishing glass grants ONE Copycat card; no damage or permanent object.
// Q q-hex-palm: open palm magic, a compact violet hex bolt; never claws or physical slashes.
// E e-mirror-feast: three violet energy threads reach the opposite card, then life returns on actual heal hops.
// R r-copycat: a reflected spell passes through her mirror; INTRO ONLY, the caller plays the original owner's R.
// Split: mirror/palm = optional painted objects (normal blend, original colours); cards use the existing UI and R art;
// all energy, rims, hot cores,
// travel, target-centred flash/shake/burst and fade = code. Shared caller owns Quick, CC, icons and lift/slide moves.
import { Node, Sprite, UIOpacity, UITransform, type Graphics, type SpriteFrame } from "cc";
import { frameOf } from "../../ui/kit";
import { drawCard } from "../../ui/card";
import { ease, emit, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { canvas, col, softBeam } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import { dissolver } from "../fx/dissolve";
import { loadFxEffects } from "../fx/materials";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";

type ObjectName = "mirror" | "palm";
type LightName = "dart" | "hex" | "burst";
const ROOT = "vfx/mirri-v1";
const frames = new Map<ObjectName, SpriteFrame>();
// Painter's split.md: diagonal oval aperture and upright palm, centred RGBA; preserve aspect and colours.
const ART: Record<ObjectName, string> = { mirror: "mirror-glass", palm: "hex-palm" };
const aim = (a: Pt, b: Pt): number => Math.atan2(b.y - a.y, b.x - a.x);
const distance = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));
const fade = (t: number): number => (1 - t) ** 2;

const polygon = (g: Graphics, pts: Pt[], color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  g.moveTo(pts[0].x, pts[0].y);
  pts.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** Distinct code silhouettes, including readable fallbacks before optional art has loaded. */
const silhouette = (g: Graphics, name: ObjectName | LightName, w: number, color: number, alpha: number): void => {
  g.fillColor = col(color, alpha);
  if (name === "mirror") {
    polygon(g, Array.from({ length: 32 }, (_, i) => {
      const a = i * TAU / 32;
      const x = Math.cos(a) * w * 0.32;
      const y = Math.sin(a) * w * 0.55;
      return { x: x * Math.cos(0.6) - y * Math.sin(0.6), y: x * Math.sin(0.6) + y * Math.cos(0.6) };
    }), color, alpha);
  } else if (name === "palm") {
    g.ellipse(0, -w * 0.1, w * 0.23, w * 0.24);
    g.fill();
    // Four fingers plus the outstretched thumb: an open spellcasting hand, no claws.
    for (let i = 0; i < 4; i++) {
      const h = [0.38, 0.48, 0.44, 0.3][i] * w;
      g.roundRect((i - 1.8) * w * 0.115, -w * 0.03, w * 0.095, h, w * 0.045);
      g.fill();
    }
    polygon(g, [{ x: -w * 0.17, y: -w * 0.17 }, { x: -w * 0.39, y: w * 0.02 },
      { x: -w * 0.35, y: w * 0.13 }, { x: -w * 0.1, y: -w * 0.04 }], color, alpha);
  } else if (name === "dart") {
    polygon(g, [{ x: w * 0.5, y: 0 }, { x: -w * 0.18, y: w * 0.1 },
      { x: -w * 0.5, y: 0 }, { x: -w * 0.18, y: -w * 0.1 }], color, alpha);
  } else {
    const n = name === "hex" ? 6 : 12;
    polygon(g, Array.from({ length: n }, (_, i) => {
      const a = i * TAU / n;
      const r = name === "burst" && i % 2 ? w * 0.075 : w * 0.5;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r * (name === "burst" ? 0.7 : 1) };
    }), color, alpha);
  }
};

/** Three-layer energy: dark rim, coloured body, thin near-white core. */
const light = (ctx: VfxCtx, name: LightName, w: number) => {
  const dark = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  return {
    place: (at: Pt, rad: number, scale: number, alpha: number, hot = 0.6): void => {
      for (const c of [dark, glow]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = rad * 180 / Math.PI;
        c.g.node.setScale(scale, scale);
      }
      silhouette(dark.g, name, w * 1.08, ctx.palette.deep, alpha * 0.85);
      silhouette(dark.g, name, w, ctx.palette.main, alpha * 0.8);
      silhouette(glow.g, name, w * 0.84, ctx.palette.main, alpha * 0.5);
      silhouette(glow.g, name, w * (0.12 + hot * 0.2), ctx.palette.core, alpha);
      softBeam(glow.g, { x: -w * 0.36, y: 0 }, { x: w * 0.36, y: 0 }, ctx.palette, 2, alpha * hot);
    },
    done: (): void => { dark.done(); glow.done(); },
  };
};

/** An actual skill card, including the R emblem when the caller supplies the copied owner. */
const spellCard = (ctx: VfxCtx, owner: string | undefined, width: number) => {
  const node = drawCard(ctx.layer, {
    theme: "skill-quick", name: owner === "mirri" ? "Copycat" : "", key: "R",
    art: owner ? `art/heroes/${owner}/r` : undefined,
  }, width);
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  return {
    place: (at: Pt, rad: number, scale: number, alpha: number): void => {
      if (!node.isValid) return;
      node.setPosition(at.x, at.y);
      node.angle = rad * 180 / Math.PI;
      node.setScale(scale, scale);
      op.opacity = Math.round(255 * alpha);
    },
    done: (): void => { if (node.isValid) node.destroy(); },
  };
};

/** Objects keep their painted colour/aspect. Missing images get code, never a blank sprite. */
const object = (ctx: VfxCtx, name: ObjectName, w: number) => {
  const base = canvas(ctx.layer, false);
  const frame = frames.get(name);
  const node = new Node(`Mirri-${name}`);
  node.layer = ctx.layer.layer;
  ctx.layer.addChild(node);
  const op = node.addComponent(UIOpacity);
  op.opacity = 0;
  let dissolve: ReturnType<typeof dissolver> | undefined;
  if (frame) {
    const sprite = node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = frame;
    node.getComponent(UITransform)?.setContentSize(w, w * frame.originalSize.height / frame.originalSize.width);
    dissolve = dissolver(sprite, op, { edge: ctx.palette.core, width: 0.08 });
  }
  const glow = canvas(ctx.layer);
  return {
    place: (at: Pt, rad: number, scale: number, alpha: number, erosion = 0): void => {
      for (const c of [base, glow]) {
        c.g.clear();
        c.g.node.setPosition(at.x, at.y);
        c.g.node.angle = rad * 180 / Math.PI;
        c.g.node.setScale(scale, scale);
      }
      if (frame && node.isValid) {
        node.setPosition(at.x, at.y);
        node.angle = rad * 180 / Math.PI;
        node.setScale(scale, scale);
        op.opacity = Math.round(alpha * 255);
        dissolve?.set(erosion);
      } else {
        silhouette(base.g, name, w * 1.06, ctx.palette.deep, alpha);
        silhouette(base.g, name, w, ctx.palette.accent, alpha * 0.9);
        silhouette(base.g, name, w * 0.85, ctx.palette.main, alpha * 0.9);
      }
      // A moving glint of code light, never a recoloured copy of the object.
      const y = name === "mirror" ? w * 0.12 : 0;
      softBeam(glow.g, { x: -w * 0.18, y: y - w * 0.14 }, { x: w * 0.18, y: y + w * 0.14 }, ctx.palette, 2, alpha * 0.7);
    },
    done: (): void => { base.done(); glow.done(); if (node.isValid) node.destroy(); },
  };
};

const charge = async (ctx: VfxCtx, at: Pt, secs = 0.16): Promise<void> => {
  const s = light(ctx, "hex", 55);
  const c = canvas(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    c.g.clear();
    s.place(at, (1 - t) * 0.5, 0.3 + 0.7 * t, t * 0.7, t);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;
      const end = polar(at, a, 55 * (1 - ease.in(t)));
      softBeam(c.g, polar(end, a, 15), end, ctx.palette, 3, Math.sin(Math.PI * t));
    }
  });
  s.done();
  c.done();
};

/** No offset impact: the flash, shake and directional burst start at the actual target card centre. */
const hit = (ctx: VfxCtx, h: Hop, weight = 1): void => {
  const at = h.to;
  const dir = aim(h.from, at);
  const flash = canvas(ctx.layer);
  void over(ctx.layer, 0.16, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(ctx.palette.core, 0.85 * fade(t));
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(ctx.layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(ctx.layer, 0.2, (t) => {
      const push = Math.sin(t * 38) * 6 * weight * fade(t);
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const b = light(ctx, "burst", 155 * weight);
  void over(ctx.layer, 0.28, (t) => b.place(at, dir, 0.45 + 0.65 * ease.out(t), fade(t), 1 - t)).then(() => b.done());
  for (let i = 0; i < 5; i++) {
    const a = dir + (i - 2) * 0.3;
    emit(ctx.layer, at, { color: [ctx.palette.core, ctx.palette.main], kind: "blade", life: [0.16, 0.28],
      size: [35 * weight, 3], rotation: a, speed: [140, 240], angle: [a, a], alpha: 0.9, drag: 3 });
  }
};

/** Quiet heal/shield cues, never a damage flash or shake. */
const soft = (ctx: VfxCtx, h: Hop): void => {
  const c = canvas(ctx.layer);
  void over(ctx.layer, 0.28, (t) => {
    c.g.clear();
    if (h.kind === "shield") {
      c.g.strokeColor = col(ctx.palette.accent, Math.sin(Math.PI * t));
      c.g.lineWidth = 1;
      const r = 77 - 12 * ease.out(t);
      c.g.roundRect(h.to.x - r, h.to.y - r, r * 2, r * 2, 12);
      c.g.stroke();
    } else for (let i = 0; i < 5; i++) {
      const at = shift(h.to, (i - 2) * 15, -25 + t * 65);
      softBeam(c.g, shift(at, 0, -15), at, ctx.palette, 2, Math.sin(Math.PI * t));
    }
  }).then(() => c.done());
};

/** A single code dart, from the engine hop's origin to its exact contact point. */
const dart = async (ctx: VfxCtx, h: Hop, secs: number, w: number): Promise<void> => {
  const s = light(ctx, "dart", w);
  const trail = canvas(ctx.layer);
  const dir = aim(h.from, h.to);
  await over(ctx.layer, secs, (t) => {
    const at = mix(h.from, h.to, ease.in(t));
    s.place(at, dir, 0.7 + 0.3 * t, 1);
    trail.g.clear();
    softBeam(trail.g, mix(h.from, at, 0.75), at, ctx.palette, 5, 0.7);
  });
  s.done();
  trail.done();
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, hops[0].from, 0.1);
  for (const [i, h] of hops.entries()) {
    await dart(ctx, h, 0.18, 38);
    if (h.kind === "damage") hit(ctx, h, 0.65); else soft(ctx, h);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.1);
};

/** P is emitted only on the actual successful card grant, never optimistically after Q/E. */
const wishingGlass = async (ctx: VfxCtx): Promise<void> => {
  const mirror = object(ctx, "mirror", 64);
  const card = spellCard(ctx, "mirri", 58);
  await over(ctx.layer, 0.18, (t) => mirror.place(ctx.from, 0, 0.6 + 0.4 * ease.out(t), t));
  const end = shift(ctx.from, 0, ctx.from.y < (ctx.rows.foe[0]?.y ?? 0) ? -120 : 120);
  await over(ctx.layer, 0.24, (t) => {
    card.place(mix(ctx.from, end, ease.in(t)), 0.12 * t, 0.5 + 0.4 * Math.sin(Math.PI * t), Math.sin(Math.PI * t));
    mirror.place(ctx.from, 0, 1, 1 - t, t);
  });
  card.done();
  mirror.done();
  // Card grants have no damage/heal beat. Do not invent a target or combat event.
};

const hexPalm = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from);
  const palm = object(ctx, "palm", 68);
  await over(ctx.layer, 0.12, (t) => palm.place(ctx.from, 0, 0.5 + 0.5 * t, t));
  void over(ctx.layer, 0.18, (t) => palm.place(ctx.from, 0, 1 + t * 0.1, fade(t), t)).then(() => palm.done());
  for (const [i, h] of hops.entries()) {
    await dart(ctx, h, 0.22, 64);
    if (h.kind === "damage") {
      hit(ctx, h, 0.9);
      const stamp = light(ctx, "hex", 74);
      void over(ctx.layer, 0.22, (t) => stamp.place(h.to, t * 0.2, 0.8 + t * 0.2, fade(t) * 0.5)).then(() => stamp.done());
    } else soft(ctx, h);
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.12);
};

/** E uses three flowing energy threads, not HP-sized effects or physical claws. */
const threads = async (ctx: VfxCtx, from: Pt, to: Pt, secs: number, returning: boolean): Promise<void> => {
  const dark = canvas(ctx.layer, false);
  const glow = canvas(ctx.layer);
  const dir = aim(from, to);
  await over(ctx.layer, secs, (t) => {
    dark.g.clear();
    glow.g.clear();
    const head = ease.inOut(t);
    const tail = returning ? Math.max(0, head - 0.2) : 0;
    for (let j = -1; j <= 1; j++) {
      const pts = Array.from({ length: 13 }, (_, i) => {
        const u = tail + (head - tail) * i / 12;
        return polar(mix(from, to, u), dir + UP, Math.sin(Math.PI * u) * j * 16);
      });
      dark.g.strokeColor = col(ctx.palette.deep, 0.85);
      dark.g.lineWidth = returning ? 4 : 6;
      dark.g.moveTo(pts[0].x, pts[0].y);
      pts.slice(1).forEach((p) => dark.g.lineTo(p.x, p.y));
      dark.g.stroke();
      for (let i = 1; i < pts.length; i++) softBeam(glow.g, pts[i - 1], pts[i], ctx.palette, returning ? 2 : 4, returning ? 0.5 : 0.85);
    }
  });
  dark.done();
  glow.done();
};

const mirrorFeast = async (ctx: VfxCtx): Promise<void> => {
  const hops = hopsOf(ctx);
  if (!hops.length) return;
  await charge(ctx, ctx.from);
  let lastVictim: Pt | undefined;
  for (const [i, h] of hops.entries()) {
    if (h.kind === "damage") {
      await threads(ctx, h.from, h.to, 0.24, false);
      hit(ctx, h, 0.9);
      lastVictim = h.to;
    } else {
      // The heal event's source is Mirri; the returned energy visibly comes from the preceding drained enemy.
      if (h.kind === "heal" && lastVictim) await threads(ctx, lastVictim, h.to, 0.2, true);
      soft(ctx, h);
    }
    ctx.onBeat?.(i);
  }
  await wait(ctx.layer, 0.12);
};

/** No opposite for the summon slot: only an exact real lane centre is eligible. */
const opposite = (ctx: VfxCtx): Pt | undefined => {
  const lane = ctx.rows.ally.findIndex((p) => distance(p, ctx.from) < 6);
  return lane >= 0 ? ctx.rows.foe[lane] : undefined;
};

/** Intro only: capture at the opposite card, receive on Mirri, then hand off. Never hit a copied skill's target here. */
const copycat = async (ctx: VfxCtx): Promise<void> => {
  const foe = opposite(ctx);
  if (!foe || ctx.meta?.owner === "mirri") return;
  const mirror = object(ctx, "mirror", 96);
  const card = spellCard(ctx, ctx.meta?.owner, 68);
  await charge(ctx, ctx.from, ctx.meta?.answer ? 0.12 : 0.2);
  await over(ctx.layer, 0.16, (t) => {
    mirror.place(ctx.from, 0, 0.6 + 0.4 * ease.out(t), t);
    card.place(foe, 0, 0.5 + 0.5 * t, t * 0.8);
  });
  await over(ctx.layer, 0.24, (t) => {
    card.place(mix(foe, ctx.from, ease.in(t)), t * 0.15, 1 - t * 0.6, 1 - t * 0.5);
    mirror.place(ctx.from, 0, 1, 1);
  });
  card.done();
  const flare = light(ctx, "burst", 120 * ctx.power);
  await over(ctx.layer, 0.18, (t) => {
    flare.place(ctx.from, 0, 0.5 + 0.5 * ease.out(t), fade(t), 1 - t);
    mirror.place(ctx.from, 0, 1 + t * 0.06, fade(t), t);
  });
  flare.done();
  mirror.done();
  // No onBeat: the original owner's R owns its targets, damage/heal/shield beats and movement.
};

defineVariant("mirri-v1", "mirri", "Gương ước: ánh tím, Chưởng Phép, Yến Gương và dẫn nhập Copycat", () => {
  void loadFxEffects();
  void frameOf("art/heroes/mirri/r");
  for (const name of Object.keys(ART) as ObjectName[]) {
    void frameOf(`${ROOT}/${ART[name]}`).then((frame) => {
      if (frame) { frame.packable = false; frames.set(name, frame); }
    });
  }
  registerSkillVfx(basicKey("mirri"), basic, "Đánh thường");
  registerSkillVfx(skillKey("mirri", "p"), wishingGlass, "Gương Ước (P)");
  registerSkillVfx(skillKey("mirri", "q"), hexPalm, "Chưởng Phép (Q)");
  registerSkillVfx(skillKey("mirri", "e"), mirrorFeast, "Yến Gương (E)");
  registerSkillVfx(skillKey("mirri", "r"), copycat, "Copycat (R)");
  registerSkillVfx("mirri_wish", wishingGlass, "Nhận lá Copycat (P)");
  registerSkillVfx("mirri_copy", copycat, "Sao chép chiêu cuối đối diện (R)");
});
