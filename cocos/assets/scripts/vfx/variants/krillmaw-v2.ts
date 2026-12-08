// Sealed P: red lobster maw gulping green-teal water; Q: coral acid swirls in a teal bubble with a silver porthole cap.
// Sealed E: teal claw-cannon torrent; R: green-teal water erupting UP under the target. Basic: a short teal water shot.
// VFX.md 13–15: code water/light, normal-blend painted objects, target-centred impacts, no persistent status/CC or moves.
import { type Graphics } from "cc";
import { frameOf } from "../../ui/kit";
import { angleOf, dist, ease, lob, mix, over, polar, shift, TAU, UP, wait } from "../helpers";
import { canvas, col } from "../kit";
import { dissolver } from "../fx/dissolve";
import { loadFxEffects } from "../fx/materials";
import { defineReactions, defineStackReactions } from "../reactions";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { boardCardAt } from "../swap";
import type { Hop, Palette, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, ramp, type Piece } from "./malus-common";
import { defineVariant } from "./index";

type Layer = VfxCtx["layer"];
type ObjectName = "maw" | "acid-bubble";
const ROOT = "vfx/krillmaw-v2";
const sizes = new Map<ObjectName, number>();
let artReady: Promise<void> = Promise.resolve();
// Local icon colors: the shared older palette is blue; these are the sealed green-teal water and lime acid highlights.
const WATER: Palette = { core: 0xeafff6, main: 0x24d8c4, deep: 0x073b40, accent: 0x95f584 };
const ACID: Palette = { ...WATER, main: 0x50dc91, accent: 0xff7955 };
const damageHops = (ctx: VfxCtx): Hop[] => ctx.hops ?? ctx.to.map((to) => ({ from: ctx.from, to, kind: "damage" }));

const paint = (layer: Layer, name: ObjectName, width: number): Piece | null => {
  const aspect = sizes.get(name);
  return aspect ? piece(layer, `${ROOT}/${name}`, width, false, width * aspect) : null;
};

/** Smooth variable-width water ribbon; tapered ends and a broad curved belly, never a geometric ring. */
const ribbon = (g: Graphics, points: Pt[], width: number, color: number, alpha: number): void => {
  if (alpha <= 0 || width <= 0) return;
  const sides = [-1, 1].map((sign) => points.map((p, i) => {
    const dir = angleOf(points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]);
    const t = i / (points.length - 1);
    const radius = width * 0.5 * Math.sin(Math.PI * t) ** 0.6;
    return polar(p, dir + UP, radius * sign);
  }));
  const outline = [...sides[0], ...sides[1].reverse()];
  g.fillColor = col(color, alpha);
  g.moveTo(outline[0].x, outline[0].y);
  outline.slice(1).forEach((p) => g.lineTo(p.x, p.y));
  g.close();
  g.fill();
};

/** One code shape in three layers: dark normal-blend rim, colored water, additive near-white crest/core. */
const water = (layer: Layer, p = WATER) => {
  const body = canvas(layer, false);
  const light = canvas(layer);
  return {
    clear: (): void => { body.g.clear(); light.g.clear(); },
    draw: (pts: Pt[], width: number, alpha: number, heat = 0.6): void => {
      ribbon(body.g, pts, width + 3, p.deep, alpha * 0.9);
      ribbon(body.g, pts, width, p.main, alpha * 0.92);
      ribbon(light.g, pts, width * 0.64, p.main, alpha * 0.45);
      ribbon(light.g, pts, Math.max(1.2, width * 0.16), p.core, alpha * (0.6 + heat * 0.4));
      // A separate thin foam crest on the upper edge keeps the water's body visible.
      const crest = pts.map((a, i) => shift(a, 0, width * 0.27 * Math.sin(Math.PI * i / (pts.length - 1))));
      ribbon(light.g, crest, 1.2, p.core, alpha * 0.7);
    },
    done: (): void => { body.done(); light.done(); },
  };
};

const pathPoints = (a: Pt, b: Pt, bow = 0, phase = 0): Pt[] => {
  const dir = angleOf(a, b);
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const offset = Math.sin(Math.PI * t) * (bow + Math.sin(t * TAU * 1.5 + phase) * bow * 0.2);
    return polar(mix(a, b, t), dir + UP, offset);
  });
};

/** Three staggered currents pull in; their gaps keep the gesture a water spiral rather than a circle. */
const charge = async (layer: Layer, at: Pt, secs: number, radius = 50, p = WATER): Promise<void> => {
  const s = water(layer, p);
  await over(layer, secs, (t) => {
    s.clear();
    for (let i = 0; i < 3; i++) {
      const pts = Array.from({ length: 23 }, (_, j) => {
        const u = j / 22;
        return polar(at, i * TAU / 3 + t * 1.6 + u * 1.2, (radius * (1 - ease.in(t)) + 4) * (1 - u * 0.65));
      });
      s.draw(pts, 6 + 6 * t, Math.sin(Math.PI * t) * 0.85, t);
    }
  });
  s.done();
};

/** Damage payoff: all origins are exactly `at`. Recoil follows the incoming direction; spray flies on and back. */
const hit = (ctx: VfxCtx, at: Pt, from: Pt, weight = 1, p = WATER): void => {
  const { layer } = ctx;
  const dir = angleOf(from, at);
  const flash = canvas(layer);
  void over(layer, 0.16, (t) => {
    flash.g.clear();
    flash.g.fillColor = col(p.core, 0.9 * (1 - t) ** 2);
    flash.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    flash.g.fill();
  }).then(() => flash.done());
  const card = boardCardAt(layer, at);
  if (card) {
    const base = { x: card.position.x, y: card.position.y };
    void over(layer, 0.19, (t) => {
      const push = Math.sin(t * 29) * 8 * weight * (1 - t) ** 2;
      if (card.isValid) card.setPosition(base.x + Math.cos(dir) * push, base.y + Math.sin(dir) * push);
    }).then(() => { if (card.isValid) card.setPosition(base.x, base.y); });
  }
  const spray = water(layer, p);
  void over(layer, 0.32, (t) => {
    spray.clear();
    const grow = 0.25 + 0.75 * ease.out(Math.min(1, t * 3));
    const alpha = 1 - ramp(t, 0.22, 1);
    for (let i = 0; i < 7; i++) {
      const a = dir + (i < 4 ? (i - 1.5) * 0.52 : Math.PI + (i - 5) * 0.58);
      // the forward fan is thrown well past the card (the biggest frame of the hit), the back spray stays short
      const length = (i < 4 ? 110 + 55 * hash(i, at.x, at.y) : 70 + 30 * hash(i, at.x, at.y)) * weight * grow;
      const end = shift(polar(at, a, length), 0, -30 * t * t);
      spray.draw(pathPoints(at, end, (i % 2 ? 1 : -1) * 18 * grow, t * 3), (24 + i % 3 * 6) * weight * (1 - t * 0.7), alpha, 1 - t);
    }
  }).then(() => spray.done());
};

/** A short slug for basic, a connected ribbon for Torrent. The visible leading edge lands at the exact hop endpoint. */
const waterShot = async (ctx: VfxCtx, from: Pt, to: Pt, beat: number, torrent = false, secs = 0.2): Promise<void> => {
  const s = water(ctx.layer);
  await over(ctx.layer, secs, (t) => {
    s.clear();
    const head = ease.in(t);
    const tail = torrent ? 0 : Math.max(0, head - Math.min(0.27, 72 / Math.max(1, dist(from, to))));
    s.draw(pathPoints(mix(from, to, tail), mix(from, to, head), torrent ? 9 : 3, t * 5), torrent ? 25 : 14, 1);
  });
  ctx.onBeat?.(beat);
  hit(ctx, to, from, torrent ? 0.8 : 0.62);
  if (torrent) {
    void over(ctx.layer, 0.16, (t) => {
      s.clear();
      s.draw(pathPoints(mix(from, to, ease.out(t)), to, 9 * (1 - t), t * 4), 25 * (1 - t), 1 - t);
    }).then(() => s.done());
  } else s.done();
};

/** Every primary and nested Torrent hit stays in engine order. Distinct victims receive their own cannon stream.
 * Hops contain no skill ids or primary-target marker, so never guess which enemy should originate a splash. */
const attack = async (ctx: VfxCtx): Promise<void> => {
  const hops = damageHops(ctx);
  if (!hops.length) return;
  const torrent = hops.some((h) => dist(h.to, hops[0].to) > 5);
  await charge(ctx.layer, ctx.from, 0.12, 38);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await waterShot(ctx, h.from, h.to, i, torrent, i === 0 ? 0.19 : 0.07);
  }
  await wait(ctx.layer, 0.12);
};

/** Dedicated reaction key for Torrent damage emitted inside another unit's link (including a borrowed E). */
const splash = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx.layer, ctx.from, 0.1, 30);
  const hops = damageHops(ctx);
  for (let i = 0; i < hops.length; i++) await waterShot(ctx, hops[i].from, hops[i].to, i, true, i ? 0.06 : 0.14);
  await wait(ctx.layer, 0.12);
};

const appetite = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  const maw = paint(ctx.layer, "maw", 132);
  // The painted mouth sits lower-left of its object centre. Place that mouth over the caster centre.
  const at = shift(ctx.from, 12, 30);
  const current = charge(ctx.layer, ctx.from, 0.27, 74);
  if (maw) {
    await over(ctx.layer, 0.16, (t) => pose(maw, at, 0, 0.8 + 0.2 * ease.out(t), t));
    await over(ctx.layer, 0.11, (t) => pose(maw, at, 0, 1 - 0.12 * ease.in(t), 1));
  }
  await current;
  (ctx.hops ?? [{ to: ctx.from }]).forEach((_, i) => ctx.onBeat?.(i));
  if (maw) {
    const d = dissolver(maw.sprite, maw.op, { edge: WATER.accent, width: 0.06 });
    void over(ctx.layer, 0.18, (t) => { pose(maw, at, 0, 0.88 - t * 0.1, 1 - t); d.set(t); }).then(() => drop(maw));
  }
  await wait(ctx.layer, 0.12);
};

const bubble = async (ctx: VfxCtx): Promise<void> => {
  await artReady;
  await charge(ctx.layer, ctx.from, 0.16, 48, ACID);
  const hops = damageHops(ctx);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const art = paint(ctx.layer, "acid-bubble", 112);
    const trail = water(ctx.layer, ACID);
    const path = lob(h.from, h.to, 58);
    await over(ctx.layer, 0.3, (t) => {
      const f = ease.inOut(t);
      const at = path(f);
      trail.clear();
      trail.draw(pathPoints(path(Math.max(0, f - 0.18)), at, 4), 16, 0.75);
      // The porthole cap is upper-right; offset the composite so the BUBBLE body is centred on the flight point.
      const scale = 0.75 + 0.25 * Math.sin(Math.PI * t);
      if (art) pose(art, shift(at, 14 * scale, 14 * scale), 0, scale, 1);
    });
    trail.done();
    ctx.onBeat?.(i);
    hit(ctx, h.to, path(0.95), 1, ACID);
    if (art) {
      const d = dissolver(art.sprite, art.op, { edge: WATER.accent, width: 0.08 });
      void over(ctx.layer, 0.2, (t) => {
        const scale = 0.75 + 0.16 * t;
        pose(art, shift(h.to, 14 * scale, 14 * scale), 0, scale, 1 - t);
        d.set(t);
      }).then(() => drop(art));
    }
    // Shred is the caller's shared mark; no armor/status object is painted here.
  }
  await wait(ctx.layer, 0.15);
};

/** E only primes the cannon; it deals no damage on cast. The board owns the persistent Torrent icon. */
const torrent = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx.layer, ctx.from, 0.23, 70);
  const pressure = water(ctx.layer);
  await over(ctx.layer, 0.14, (t) => {
    pressure.clear();
    for (const sign of [-1, 1]) {
      pressure.draw(pathPoints(shift(ctx.from, sign * 55, -28), shift(ctx.from, sign * 15, 44), sign * 22), 18 * (1 - t * 0.5), 1 - t);
    }
  });
  pressure.done();
  (ctx.hops ?? [{ to: ctx.from }]).forEach((_, i) => ctx.onBeat?.(i));
  await wait(ctx.layer, 0.1);
};

/** The column rises from below the target to its CENTRE at the beat, then erupts above it. No fake enemy/knockup. */
const depthCharge = async (ctx: VfxCtx): Promise<void> => {
  await charge(ctx.layer, ctx.from, 0.22, 64);
  const hops = damageHops(ctx);
  const k = Math.min(1.4, 1 + Math.max(0, ctx.power - 1) * 0.5);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    // the ground under the target card (just below its bottom edge, which sits ~65 px below the centre)
    const foot = shift(h.to, 0, -92);
    // Source-caused pressure travels to the ground below this target before the upward eruption.
    const surge = water(ctx.layer);
    await over(ctx.layer, 0.18, (t) => {
      surge.clear();
      const f = ease.in(t);
      surge.draw(pathPoints(mix(h.from, foot, Math.max(0, f - 0.2)), mix(h.from, foot, f), -22), 20, 0.85);
    });
    // the column bursts up through the card: wide (icon R), its head reaches the card centre on the beat
    await over(ctx.layer, 0.12, (t) => {
      surge.clear();
      surge.draw(pathPoints(shift(foot, 0, -10), mix(foot, h.to, ease.in(t)), 6), 70 * k, 1, t);
    });
    ctx.onBeat?.(i);
    hit(ctx, h.to, foot, k, WATER);
    void over(ctx.layer, 0.34, (t) => {
      surge.clear();
      const alpha = 1 - ramp(t, 0.35, 1);
      const top = shift(h.to, 10 * Math.sin(t * 5), 175 * ease.out(Math.min(1, t * 1.6)));
      surge.draw(pathPoints(shift(foot, 0, -10 + t * 30), top, 12, t * 5), 100 * k * (1 - t * 0.6), alpha, 1 - t);
      // the crown: two wide sheets falling off the column's head to both sides
      for (const sign of [-1, 1]) {
        const head = shift(h.to, 0, 120 * ease.out(Math.min(1, t * 1.6)));
        surge.draw(pathPoints(head, shift(head, sign * 110 * ease.out(t), -40 - 70 * t * t), sign * 30), 30 * k * (1 - t * 0.7), alpha);
      }
    }).then(() => surge.done());
  }
  await wait(ctx.layer, 0.18);
};

defineVariant("krillmaw-v2", "krillmaw", "Icon đã chốt: hàm tôm, bọt axit san hô, pháo nước ngọc, cột nước trồi lên", () => {
  void loadFxEffects();
  artReady = Promise.all((["maw", "acid-bubble"] as ObjectName[]).map((name) =>
    frameOf(`${ROOT}/${name}`).then((frame) => {
      if (frame) { frame.packable = false; sizes.set(name, frame.originalSize.height / frame.originalSize.width); }
    }),
  )).then(() => undefined);
  defineReactions({ "krillmaw.torrent.splash": "krillmaw_splash" });
  // Hunger gained (a death nearby): no hit, the match screen plays the maw when the stack grows (screens/match-fx.ts).
  defineStackReactions({ "krillmaw.hunger": "krillmaw_hunger" });
  registerSkillVfx(basicKey("krillmaw"), attack, "Đánh thường · tia nước");
  registerSkillVfx(skillKey("krillmaw", "p"), appetite, "Nội tại · Đói");
  registerSkillVfx(skillKey("krillmaw", "q"), bubble, "Bọt axit (Q)");
  registerSkillVfx(skillKey("krillmaw", "e"), torrent, "Nạp pháo nước (E)");
  registerSkillVfx(skillKey("krillmaw", "r"), depthCharge, "Cột nước trồi lên (R)");
  registerSkillVfx("krillmaw_splash", splash, "Pháo nước lan (E)");
  registerSkillVfx("krillmaw_hunger", appetite, "Nhận Đói (P)");
});
