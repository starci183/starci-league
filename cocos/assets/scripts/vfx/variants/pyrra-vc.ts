// Variant "pyrra-vc" "concept" (owner 2026-12-02): the locked VFX concept (.claude/concepts/vfx/look.md, split.md); split table
// art/style-test/heroes/pyrra/vfx/v-concept/split.md. Pyrra is a MARKSMAN: bullets, shells and the rocket really fly. Her two guns are
// painted full colour in resources/vfx/pyrra-vc/ (cannon = orange drum cannon, rattler = teal six-barrel minigun) and are shown at her
// card aimed at the target; every shot leaves the muzzle ON THE BARREL AXIS (the gun is rotated to the foe, so the muzzle -> target
// line is the barrel axis) and flies straight:
//   Drum Shell (cannon): painted drum shell + shared motion trail + a fire tail (fx/fire.ts fireTrail), HIT = fireBurst + light flash.
//   Rattle Burst (rattler): glowing teal tracer capsules along the axis, an orange muzzle fireBurst per shot (the icon), teal hit light.
//   E Double Barrel: ONE straight teal laser (code only: fx/light.ts godRays + three strokes), no gun.
//   R Grand Finale: the painted sticker rocket flies straight with a long fire tail; the biggest explosion of the kit (fx/fire.ts).
//   P Frenzy: an orange and a teal light swirl round her card and pop into star stickers (code).
// Greyscale star stickers (painted) are tinted by the ramps and thrown from every hit (compact, ~100 px). Three beats once per skill:
// gather -> HIT (biggest, brightest frame on the card) -> soft fade; nothing stays on the board.
// Keys (same as heroes/pyrra.ts): basic, P, Q (forms rattler | cannon), E, R, pyrra_reflect; pyrra_swap stays as it is.
import { Graphics } from "cc";
import { dist, ease, emit, mix, over, polar, shift, TAU, wait } from "../helpers";
import { angleOf } from "../particles";
import { canvas, col } from "../kit";
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions, defineStackReactions } from "../reactions";
import { boardCardAt } from "../swap";
import { gradientMap } from "../fx/gradient";
import { fireBurst, fireTrail } from "../fx/fire";
import { flash, glow, godRays } from "../fx/light";
import { motionTrail } from "../fx/motion";
import type { Ramp } from "../fx/ramps";
import type { Hop, Pt, VfxCtx } from "../types";
import { drop, hash, piece, pose, preload, ramp, twinkle, type Layer, type Piece } from "./malus-common";
import { defineVariant } from "./index";
import "../scenarios/pyrra";

const S = (n: string): string => `vfx/pyrra-vc/${n}`;
/** Fire of the Drum Shell and the rocket: ember red -> orange -> gold -> cream. */
const FIRE = ["#4a1208", "#d8480c", "#ff8a1c", "#ffd25a", "#fff3c4"];
const FIRE_RAMP: Ramp = [0x4a1208, 0xd8480c, 0xff8a1c, 0xffd25a, 0xfff3c4];
/** Teal light of the Rattle Burst tracers and the E laser: deep teal -> teal -> mint -> near white. */
const TEAL_RAMP: Ramp = [0x06393f, 0x14a89c, 0x2fd6c6, 0x9ff5ea, 0xf0fffd];
const FLASH_FIRE = ["#8a2a06", "#ff8a1c", "#ffd25a", "#fff6d6"];
const FLASH_TEAL = ["#0a6a6a", "#2fd6c6", "#9ff5ea", "#f4fffd"];
const ORANGE = 0xff8a2a;
const TEAL = 0x2fd6c6;
const MINT = 0x9ff5ea;
const WHITE = 0xffffff;

type Form = "rattler" | "cannon";
const formOf = (ctx: VfxCtx): Form => (ctx.meta?.form === "cannon" ? "cannon" : "rattler");
const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
/** A hop that goes to another enemy than the first one is a splash (Drum Cannon). */
const isSplash = (hops: Hop[], i: number): boolean => i > 0 && dist(hops[i].to, hops[0].to) > 20;
const quad = (t: number): number => t * t;

/** Shakes the card at `at`; `dir` pushes it along the hit first. */
const jolt = (layer: Layer, at: Pt, dir: number, amp: number, secs = 0.2): void => {
  const card = boardCardAt(layer, at);
  if (!card) return;
  const x = card.position.x;
  const y = card.position.y;
  void over(layer, secs, (t) => {
    const k = amp * (1 - t) * (1 - t);
    const shove = amp * 1.2 * Math.sin(Math.min(1, t * 4) * Math.PI) * (1 - t);
    if (card.isValid) card.setPosition(x + Math.sin(t * 70) * k + Math.cos(dir) * shove, y + Math.cos(t * 53) * k * 0.6 + Math.sin(dir) * shove);
  }).then(() => card.isValid && card.setPosition(x, y));
};

/** A colour tint in the card's own shape for a moment: the HIT frame. */
const tint = (layer: Layer, at: Pt, color: number, alpha: number, secs = 0.2): void => {
  const c = canvas(layer);
  void over(layer, secs, (t) => {
    c.g.clear();
    c.g.fillColor = col(color, alpha * (1 - t) * (1 - t));
    c.g.roundRect(at.x - 65, at.y - 65, 130, 130, 10);
    c.g.fill();
  }).then(() => c.done());
};

/** Greyscale sticker stars (painted, tinted by `tone`) thrown out of a hit along `dir`: compact (reach ~100 px), gone in 0.36 s. */
const confetti = (layer: Layer, at: Pt, dir: number, n: number, tone: Ramp, k = 1): void => {
  const ps = Array.from({ length: n }, (_, i) => {
    const p = piece(layer, S("star"), 30 * k, true);
    gradientMap(p.sprite, tone, true, 1.2);
    const a = dir + (hash(i, at.x, 7) - 0.5) * 2.6;
    return { p, a, d: 50 + 55 * hash(i, at.y, 3), spin: (hash(i, 9) - 0.5) * 6, rot0: hash(i, 5) * TAU };
  });
  void over(layer, 0.36, (t) => {
    const f = ease.out(t);
    ps.forEach(({ p, a, d, spin, rot0 }) => pose(p, polar(at, a, 12 + d * f), rot0 + spin * t, 0.9 - 0.35 * t, 1 - ramp(t, 0.4, 1)));
  }).then(() => drop(...ps.map((s) => s.p)));
};

/** The HIT of a shell or rocket: orange tint, a ball of fire, a light flash, a jolt, sticker stars (orange, a few teal). */
const blastFire = (layer: Layer, at: Pt, from: Pt, weight: number, stars = 5): void => {
  const dir = dist(from, at) > 1 ? angleOf(from, at) : 0;
  tint(layer, at, ORANGE, 0.45 * Math.min(1.3, weight));
  void fireBurst(layer, shift(at, 0, -4), { ramp: FIRE, size: 70 * weight, secs: 0.5, embers: 3, turbulence: 1, heat: 1.1, additive: false }).play();
  void flash(layer, at, { ramp: FLASH_FIRE, radius: 66 * weight, rays: 0, core: 0.5, soft: 0.6, secs: 0.2, intensity: 0.9 }).play();
  jolt(layer, at, dir, 8 * weight);
  confetti(layer, at, dir, stars, FIRE_RAMP, weight);
  if (weight > 1) confetti(layer, at, dir + 0.5, Math.round(stars / 3), TEAL_RAMP, weight);
};

/** The HIT of a tracer: a teal-white flash on the card, a short star flare, a small jolt, a few teal sticker stars. */
const blastTeal = (layer: Layer, at: Pt, from: Pt, weight: number): void => {
  const dir = dist(from, at) > 1 ? angleOf(from, at) : 0;
  tint(layer, at, TEAL, 0.42 * Math.min(1.3, weight), 0.18);
  void flash(layer, at, { ramp: FLASH_TEAL, radius: 56 * weight, rays: 6, rayLen: 0.7, core: 0.5, soft: 0.5, secs: 0.2, intensity: 1 }).play();
  jolt(layer, at, dir, 5 * weight, 0.16);
  confetti(layer, at, dir, Math.round(3 * weight), TEAL_RAMP, 0.9 * weight);
};

// ---- the guns ----

interface Gun {
  /** The muzzle tip (on the barrel axis, `len` from her card). */
  tip: Pt;
  /** appear 0..1 slides it out of her card, kick 0..1 recoil, alpha 0..1, shake px. */
  set: (appear: number, kick: number, alpha: number, shake?: number) => void;
  done: () => void;
}

const REAR = 22;
/** A painted gun of her card, rotated so its muzzle looks along `dir` (the barrel axis points at the target). */
const holdGun = (layer: Layer, form: Form, from: Pt, dir: number, len: number): Gun => {
  const p = piece(layer, S(form), len, false);
  const flip = Math.cos(dir) < 0 ? -1 : 1;
  const tip = polar(from, dir, REAR + len);
  return {
    tip,
    set: (appear, kick, alpha, shake = 0) => {
      const s = 0.75 + 0.25 * ease.out(appear);
      const back = 10 * kick - (1 - ease.out(appear)) * 14;
      const centre = polar(from, dir, REAR + (len * s) / 2 - back);
      pose(p, shift(centre, (hash(kick, appear, 1) - 0.5) * shake, (hash(kick, appear, 2) - 0.5) * shake), dir, s, alpha * Math.min(1, appear * 4), s * flip);
    },
    done: () => drop(p),
  };
};

// ---- shots ----

/** Drum Shell: leaves the muzzle ON THE BARREL AXIS and flies straight to `to` (centre), a fire tail streaming behind. */
const flyShell = async (layer: Layer, tip: Pt, to: Pt, w: number, secs: number, width: number, gun?: Gun): Promise<void> => {
  const dir = angleOf(tip, to);
  const end = polar(to, dir, -w * 0.5);
  const len = Math.max(1, dist(tip, end));
  const shell = piece(layer, S("shell"), w, false);
  const tail = fireTrail(layer, [tip, end], { ramp: FIRE, width, turbulence: 0.9, embers: 0, heat: 1.1, additive: false });
  const m = motionTrail(layer, shell.node, { ramp: FIRE_RAMP, ghosts: 2, spacing: w * 0.35, stretch: 1.08, streak: 0.5, glint: 0 });
  void fireBurst(layer, tip, { ramp: FIRE, size: width * 1.1, secs: 0.22, embers: 2, additive: false }).play();
  await over(layer, secs, (t) => {
    const u = quad(t);
    const c = mix(tip, end, u);
    pose(shell, c, dir, 1, 1);
    m.update(c, dir, t);
    tail.set(u, Math.max(0, u - Math.min(0.5, (w * 3.2) / len)), t * secs, 1);
    gun?.set(1, 1 - t, 1);
  });
  m.done();
  tail.done();
  drop(shell);
};

/** Rattle Burst: one glowing teal tracer capsule fired from the muzzle along the barrel axis to `to`. */
const flyBullet = async (layer: Layer, gun: Gun, to: Pt, secs: number, thick: number): Promise<void> => {
  const dir = angleOf(gun.tip, to);
  const c = canvas(layer);
  c.g.lineCap = Graphics.LineCap.ROUND;
  void fireBurst(layer, gun.tip, { ramp: FIRE, size: 30 * thick, secs: 0.2, embers: 2, turbulence: 0.8, additive: false }).play();
  await over(layer, secs, (t) => {
    const head = mix(gun.tip, to, Math.min(1, quad(t) * 0.5 + t * 0.5));
    const tailLen = Math.min(32 * thick, dist(gun.tip, head) + 8);
    const tail = polar(head, dir, -tailLen);
    c.g.clear();
    for (const [w, cc, a] of [[14, TEAL, 0.25], [7, MINT, 0.7], [3, WHITE, 1]] as const) {
      c.g.lineWidth = w * thick;
      c.g.strokeColor = col(cc, a);
      c.g.moveTo(tail.x, tail.y);
      c.g.lineTo(head.x, head.y);
      c.g.stroke();
    }
    gun.set(1, 1 - t, 1, 2.5);
  });
  c.done();
};

/** The gun slides out of her card and shakes alive for `secs`, with a soft light at the muzzle (gather beat). */
const raise = async (layer: Layer, gun: Gun, form: Form, secs: number, hold = 0): Promise<void> => {
  const g = glow(layer, gun.tip, { ramp: form === "cannon" ? FLASH_FIRE : FLASH_TEAL, radius: 46, rays: 0, core: 0.5, soft: 0.6, intensity: 0.9 });
  await over(layer, secs + hold, (t) => {
    const k = ramp(t, 0, secs / (secs + hold));
    gun.set(k, 0, 1, t > 0.6 ? 2.5 : 0);
    g.set(0.8 * ramp(t, 0.2, 1), 0.5 + 0.7 * t, t);
  });
  g.done();
};

/** The gun fades away after the last shot. */
const lower = (layer: Layer, gun: Gun, secs = 0.18): Promise<void> => over(layer, secs, (t) => gun.set(1, 0, 1 - t)).then(() => gun.done());

/** Drum Shell splash: a small painted shell jumps from the first target to every other foe and bursts there. */
const splash = async (ctx: VfxCtx, hops: Hop[], first: number, k: number): Promise<void> => {
  const src = hops[0].to;
  await Promise.all(
    hops.slice(first).map(async (h, n) => {
      const i = first + n;
      await wait(ctx.layer, n * 0.05);
      await flyShell(ctx.layer, src, h.to, 34 * k, 0.22, 16 * k);
      blastFire(ctx.layer, h.to, src, 0.6 * k, 3);
      ctx.onBeat?.(i);
    }),
  );
};

// ---- basic (SMALL) ----

const basic = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const form = formOf(ctx);
  const h0 = hops[0];
  // the Drum Cannon's splash plays as its own group (hits on other foes from her card): small shells leave her card for each foe
  if (form === "cannon" && hops.length > 1 && isSplash(hops, 1)) {
    await Promise.all(
      hops.map(async (h, n) => {
        await wait(layer, n * 0.05);
        await flyShell(layer, polar(h.from, angleOf(h.from, h.to), 56), h.to, 34, 0.26, 16);
        blastFire(layer, h.to, h.from, 0.6, 3);
        ctx.onBeat?.(n);
      }),
    );
    await wait(layer, 0.12);
    return;
  }
  const dir = angleOf(h0.from, h0.to);
  const gun = holdGun(layer, form, h0.from, dir, form === "cannon" ? 86 : 80);
  await raise(layer, gun, form, 0.16);
  let i = 0;
  for (; i < hops.length && !isSplash(hops, i); i++) {
    const h = hops[i];
    if (form === "cannon") {
      await flyShell(layer, gun.tip, h.to, 40, 0.2, 22, gun);
      blastFire(layer, h.to, h.from, 0.65, 3);
    } else {
      await flyBullet(layer, gun, h.to, 0.1, 1.2);
      blastTeal(layer, h.to, h.from, 0.7);
    }
    ctx.onBeat?.(i);
  }
  void lower(layer, gun);
  if (i < hops.length) await splash(ctx, hops, i, 0.8);
  await wait(layer, 0.12);
};

// ---- Q: Rattle Burst / Drum Shell ----

const qSkill = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const form = formOf(ctx);
  const h0 = hops[0];
  const dir = angleOf(h0.from, h0.to);
  if (form === "cannon") {
    const gun = holdGun(layer, form, h0.from, dir, 112);
    await raise(layer, gun, form, 0.24, 0.1);
    await flyShell(layer, gun.tip, h0.to, 64, 0.26, 34, gun);
    blastFire(layer, h0.to, h0.from, 1.2, 7);
    ctx.onBeat?.(0);
    void lower(layer, gun, 0.2);
    if (hops.length > 1) await splash(ctx, hops, 1, 1);
    await wait(layer, 0.2);
    return;
  }
  const gun = holdGun(layer, form, h0.from, dir, 108);
  await raise(layer, gun, form, 0.24, 0.16);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    await flyBullet(layer, gun, h.to, 0.11, 1.5);
    blastTeal(layer, h.to, h.from, i === hops.length - 1 ? 1.15 : 0.9);
    ctx.onBeat?.(i);
    if (i < hops.length - 1) await wait(layer, 0.05);
  }
  await lower(layer, gun, 0.2);
  await wait(layer, 0.15);
};

// ---- E: Double Barrel (ONE straight teal laser) ----

const laser = async (ctx: VfxCtx, short = false): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  // the E link itself only guards her (its hop lands on her own card); the shot back at the shooter plays as the reflect key
  const h = hops.find((x) => dist(x.to, ctx.from) > 20);
  const to = h ? h.to : ctx.from;
  const dir = h ? angleOf(ctx.from, to) : Math.PI / 2;
  const a = polar(ctx.from, dir, 44);
  // gather: teal light pulled to the muzzle point, small and quick
  const lamp = glow(layer, a, { ramp: FLASH_TEAL, radius: 52, rays: 0, core: 0.5, soft: 0.6, intensity: 1 });
  await over(layer, short ? 0.12 : 0.24, (t) => {
    lamp.set(0.9 * ease.out(t), 0.3 + 0.8 * ease.out(t), t);
    if (t < 0.85) {
      const ang = hash(t * 91, a.x) * TAU;
      emit(layer, polar(a, ang, 64 * (1 - t) + 10), { color: [TEAL, MINT, WHITE], kind: "blade", life: [0.1, 0.14], size: [26, 3], alpha: 0.9, rotation: ang + Math.PI, stretch: 2 });
    }
  });
  if (!h) {
    lamp.done();
    tint(layer, ctx.from, TEAL, 0.4, 0.25);
    void flash(layer, ctx.from, { ramp: FLASH_TEAL, radius: 70, rays: 6, rayLen: 0.7, core: 0.5, secs: 0.22 }).play();
    ctx.onBeat?.(0);
    await wait(layer, 0.2);
    return;
  }
  // the shot: one straight line, a soft shaft under it, flares at both ends
  const shaft = godRays(layer, a, to, { ramp: FLASH_TEAL, width: 46, streaks: 0.5, speed: 1.4, intensity: 1 });
  const line = canvas(layer);
  line.g.lineCap = Graphics.LineCap.ROUND;
  const draw = (head: Pt, tail: Pt, k: number): void => {
    line.g.clear();
    for (const [w, c, al] of [[16, TEAL, 0.22], [7, MINT, 0.6], [3, WHITE, 1]] as const) {
      line.g.lineWidth = w * k;
      line.g.strokeColor = col(c, al);
      line.g.moveTo(tail.x, tail.y);
      line.g.lineTo(head.x, head.y);
      line.g.stroke();
    }
  };
  void flash(layer, a, { ramp: FLASH_TEAL, radius: 56, rays: 6, rayLen: 0.8, core: 0.5, secs: 0.2 }).play();
  await over(layer, 0.09, (t) => {
    draw(mix(a, to, ease.out(t)), a, 1);
    shaft.set(ease.out(t), 0, t * 0.09, 0.8);
  });
  lamp.done();
  blastTeal(layer, to, ctx.from, 1.2);
  ctx.onBeat?.(0);
  await over(layer, 0.1, () => draw(to, a, 1));
  await over(layer, 0.28, (t) => {
    draw(to, a, 1 - ease.out(t));
    shaft.set(1, 0, 0.1 + t * 0.28, 0.8 * (1 - t));
  });
  line.done();
  shaft.done();
  await wait(layer, 0.1);
};

// ---- R: Grand Finale ----

const grandFinale = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const hops = hopsOf(ctx);
  const k = ctx.power;
  const h0 = hops[0];
  const dir = angleOf(h0.from, h0.to);
  const s0 = polar(ctx.from, dir, 52);
  const end = polar(h0.to, dir, -26);
  // gather: the sticker rocket pops up at her card in orange and teal light, then the engine lights
  const rocket = piece(layer, S("rocket"), 104, false);
  const wing = glow(layer, s0, { ramp: FLASH_FIRE, radius: 56, rays: 0, core: 0.5, soft: 0.6, intensity: 0.9 });
  void twinkle(layer, s0, 5, 60, 0.5, 14, [WHITE, ORANGE, MINT, TEAL]);
  await over(layer, 0.4, (t) => {
    const f = ease.out(t);
    pose(rocket, polar(s0, dir, 6 * f), dir + Math.sin(t * 70) * 0.03 * t, 0.55 + 0.45 * f, Math.min(1, t * 4));
    wing.move(s0);
    wing.set(0.8 * ramp(t, 0.2, 1), 0.5 + 0.8 * t, t);
  });
  wing.done();
  // launch: straight to the target, a long fire tail
  const len = Math.max(1, dist(s0, end));
  const tail = fireTrail(layer, [s0, end], { ramp: FIRE, width: 54, turbulence: 1.1, embers: 2, heat: 1.2, additive: false });
  void fireBurst(layer, s0, { ramp: FIRE, size: 46, secs: 0.28, embers: 3, additive: false }).play();
  void flash(layer, s0, { ramp: FLASH_FIRE, radius: 60, rays: 6, secs: 0.2 }).play();
  await over(layer, 0.42, (t) => {
    const u = quad(t);
    pose(rocket, mix(s0, end, u), dir, 1, 1);
    tail.set(u, Math.max(0, u - Math.min(0.7, 230 / len)), t * 0.42, 1);
  });
  tail.done();
  drop(rocket);
  // the biggest blast of her kit: a lumpy ball of fire, two flashes, sticker stars in orange and teal
  const at = h0.to;
  blastFire(layer, at, ctx.from, k * 0.9, 9);
  void fireBurst(layer, shift(at, 34, 18), { ramp: FIRE, size: 70, secs: 0.45, embers: 2, additive: false }).play();
  void (async () => {
    await wait(layer, 0.06);
    await fireBurst(layer, shift(at, -32, 12), { ramp: FIRE, size: 74, secs: 0.45, embers: 2, additive: false }).play();
  })();
  void flash(layer, at, { ramp: FLASH_FIRE, radius: 150, rays: 10, rayLen: 0.8, core: 0.5, secs: 0.3, intensity: 1.1 }).play();
  void twinkle(layer, at, 6, 80, 0.5, 18, [WHITE, ORANGE, MINT]);
  ctx.onBeat?.(0);
  // Drum Cannon form: the other enemies burst too
  const rest = hops.slice(1);
  await Promise.all(
    rest.map(async (h, n) => {
      await wait(layer, 0.08 + n * 0.05);
      blastFire(layer, h.to, at, 0.7, 4);
      ctx.onBeat?.(1 + n);
    }),
  );
  await wait(layer, 0.3);
};

// ---- P: Frenzy ----

const frenzy = async (ctx: VfxCtx): Promise<void> => {
  const { layer } = ctx;
  const at = ctx.from;
  const go = glow(layer, at, { ramp: FLASH_FIRE, radius: 66, rays: 0, core: 0.5, soft: 0.7, intensity: 0.9 });
  const gt = glow(layer, at, { ramp: FLASH_TEAL, radius: 66, rays: 0, core: 0.5, soft: 0.7, intensity: 0.9 });
  void twinkle(layer, at, 6, 60, 0.7, 13, [WHITE, ORANGE, MINT, TEAL]);
  await over(layer, 0.5, (t) => {
    const a = t * TAU * 1.1;
    const r = 30 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.6);
    go.move(polar(at, a, r));
    gt.move(polar(at, a + Math.PI, r));
    const kk = Math.sin(Math.min(1, t * 1.05) * Math.PI);
    go.set(0.85 * kk, 0.6 + 0.6 * t, t * 0.5);
    gt.set(0.85 * kk, 0.6 + 0.6 * t, t * 0.5);
  });
  go.done();
  gt.done();
  // the pop: both lights meet in one flash, sticker stars scatter
  void flash(layer, at, { ramp: FLASH_FIRE, radius: 80, rays: 8, rayLen: 0.7, core: 0.5, secs: 0.22 }).play();
  void flash(layer, at, { ramp: FLASH_TEAL, radius: 66, rays: 6, rayLen: 0.7, core: 0.45, secs: 0.2 }).play();
  tint(layer, at, ORANGE, 0.28, 0.2);
  confetti(layer, at, -Math.PI / 2, 5, FIRE_RAMP, 0.9);
  confetti(layer, at, -Math.PI / 2 + 0.8, 4, TEAL_RAMP, 0.9);
  await wait(layer, 0.3);
};

defineVariant("pyrra-vc", "pyrra", "Concept: painted guns (cannon, minigun), shell, rocket and star stickers; fire, tracers, laser and light by code (look.md, split.md)", () => {
  preload(["cannon", "rattler", "shell", "rocket", "star"].map(S));
  registerSkillVfx(basicKey("pyrra"), basic, "Đánh thường");
  registerSkillVfx(skillKey("pyrra", "p"), frenzy, "Nội tại (Điên)");
  registerSkillVfx(skillKey("pyrra", "q"), qSkill, "Rattle Burst / Drum Shell (Q)");
  registerSkillVfx(skillKey("pyrra", "e"), (ctx) => laser(ctx),  "Double Barrel (E)");
  registerSkillVfx("pyrra_reflect", (ctx) => laser(ctx, true), "Bắn trả (E)");
  defineReactions({ "pyrra.e": "pyrra_reflect" });
  registerSkillVfx(skillKey("pyrra", "r"), grandFinale, "Grand Finale (R)");
  defineStackReactions({ "pyrra.frenzy": skillKey("pyrra", "p") });
});
