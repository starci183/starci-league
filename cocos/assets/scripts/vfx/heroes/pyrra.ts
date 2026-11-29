// VFX of Pyrra, the Mad Gunner (docs/VFX.md; kit in docs/heroes/pyrra.md). Palette: orange (Drum Cannon) / teal (Rattler).
// Traces only, no gun is drawn: bullet streaks, a cel rocket / shell (made by the spell, so it may be drawn), and a laser.
//
// basic_pyrra   (icon: card, both guns) Rattler: thin bullet streak per hit (a 2nd streak if the engine rolled a 2nd shot);
//                Cannon: a small shell on a short lob, then, for the splash hops, small bursts jumping from the main blast.
// pyrra_p       (p-frenzy.png: laughing face in an orange/teal mist) a small mad spiral of orange and teal motes round her,
//                a bubble-gum ring and a twinkle: Frenzy went up. Light, no target.
// pyrra_q       (q-rattle-burst.png / q-drum-shell.png) form "rattler": a dense burst of teal streaks, one per hit, with
//                muzzle flash and a small impact each; form "cannon": one orange shell, a big blast, then smaller blasts
//                jumping to each splashed enemy (hops 1..n).
// pyrra_e       (e-double-barrel.png: ONE teal laser) a shield ring closes on Pyrra (the shot is weakened), then one laser
//                from her to the shooter and the return impact. Quick: the chain ring is the caller's.
// pyrra_r       (r-grand-finale.png: big sticker rocket, long fire tail) a long charge, a big rocket in an arc, the biggest
//                blast of her kit; Cannon: a shock ring and one bolt to every other enemy (one beat each); Rattler: a
//                closing ring on the single target first (finisher).
// pyrra_swap    (gun-rattler.png / gun-cannon.png) Standby gun pick: motes gather, a click-flash and a ring in the new gun's colour.
// pyrra_reflect the E return shot with the shared reflectBack motif (gallery key for the bounce-back).
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { bolt, canvas, charge, col, impact, orb, seeded, softBeam, strip } from "../kit";
import {
  angleOf, bent, dist, ease, emit, fly, flash, gather, mix, over, polar, rise, ring, shift, sparks, star, UP, vortex, wait,
} from "../helpers";
import type { Path } from "../helpers";
import { reflectBack } from "../motifs";
import { paletteOf } from "../palettes";
import type { Hop, Palette, Pt, VfxCtx } from "../types";

const hopsOf = (ctx: VfxCtx): Hop[] => ctx.hops ?? (ctx.to.length ? ctx.to : [ctx.from]).map((to) => ({ from: ctx.from, to, kind: "damage" as const }));
/** A hop that goes to another enemy than the first one is a splash (Drum Cannon). */
const isSplash = (hops: Hop[], i: number): boolean => i > 0 && dist(hops[i].to, hops[0].to) > 20;

/** Muzzle flash just in front of the caster: a white pop and a few sparks thrown forward. */
const muzzle = (layer: VfxCtx["layer"], from: Pt, dir: number, p: Palette, k = 1): void => {
  const at = polar(from, dir, 44);
  flash(layer, at, [p.core], 20 * k, 70 * k, 0.1, 1);
  flash(layer, at, [p.main], 40 * k, 100 * k, 0.16, 0.6);
  sparks(layer, at, Math.round(6 * k), [p.core, p.accent, p.main], [200, 460], { angle: [dir - 0.3, dir + 0.3], size: [20, 5], life: [0.1, 0.22] });
};

/** A bullet streak a -> b: a short soft beam with a near-white head. Resolves on contact. */
const streak = async (layer: VfxCtx["layer"], a: Pt, b: Pt, p: Palette, secs: number, w: number, tail = 80): Promise<void> => {
  const c = canvas(layer);
  const len = Math.max(1, dist(a, b));
  await over(layer, secs, (t) => {
    const u = ease.out(t) * 0.85 + t * 0.15;
    const head = mix(a, b, u);
    const back = mix(a, b, Math.max(0, u - tail / len));
    c.g.clear();
    softBeam(c.g, back, head, p, w, 0.9);
    orb(c.g, head, p, w * 0.6);
  });
  c.done();
};

/** A cel rocket or shell: dark body, main body, thin accent rim, near-white nose. `s` = half length. */
const body = (g: ReturnType<typeof canvas>["g"], at: Pt, dir: number, p: Palette, s: number): void => {
  const nx = -Math.sin(dir) * s * 0.2;
  const ny = Math.cos(dir) * s * 0.2;
  strip(g, polar(at, dir + Math.PI, s * 1.1), polar(at, dir, s * 0.9), s * 0.95, col(p.deep, 1));
  strip(g, polar(at, dir + Math.PI, s * 0.8), polar(at, dir, s * 0.75), s * 0.6, col(p.main, 1));
  strip(g, shift(polar(at, dir + Math.PI, s * 0.6), nx, ny), shift(polar(at, dir, s * 0.5), nx, ny), 2, col(p.accent, 0.95));
  g.fillColor = col(p.core, 1);
  g.circle(polar(at, dir, s * 0.95).x, polar(at, dir, s * 0.95).y, s * 0.24);
  g.fill();
};

/** A shell / rocket flying along `path`: body, a fire tail, ember motes. Resolves on arrival. */
const missile = async (layer: VfxCtx["layer"], path: Path, secs: number, p: Palette, s: number, tail: number): Promise<void> => {
  const cb = canvas(layer, false);
  const cg = canvas(layer);
  await fly(
    layer,
    path,
    secs,
    (pt, t, dir) => {
      cb.g.clear();
      cg.g.clear();
      softBeam(cg.g, path(Math.max(0, t - tail)), pt, p, s * 1.7, 0.7);
      orb(cg.g, polar(pt, dir + Math.PI, s * 1.1), p, s * 1.2, 0.8);
      body(cb.g, pt, dir, p, s);
      emit(layer, polar(pt, dir + Math.PI, s * 1.2), { color: [p.accent, p.main], kind: "dot", life: [0.2, 0.4], size: [6, 1], alpha: 0.9, speed: [20, 90], angle: [dir + Math.PI - 0.5, dir + Math.PI + 0.5], drag: 2 });
    },
    (t) => t * t * 0.7 + t * 0.3,
  );
  cb.done();
  cg.done();
};

/** Splash blasts: after the main blast at hops[0].to, a small bolt jumps to each other enemy; one beat each, in engine order. */
const splash = async (ctx: VfxCtx, hops: Hop[], first: number, p: Palette, k: number): Promise<void> => {
  const src = hops[0].to;
  await Promise.all(
    hops.slice(first).map(async (h, n) => {
      const i = first + n;
      await wait(ctx.layer, n * 0.04);
      await bolt(ctx.layer, src, h.to, p, 0.16, 9 * k, 0.12);
      impact(ctx.layer, h.to, p, 0.6 * k, src);
      ctx.onBeat?.(i);
    }),
  );
};

// ---- basic ----
registerSkillVfx(basicKey("pyrra"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const cannon = ctx.meta?.form === "cannon";
  const rand = seeded(hops.length * 17 + 3);
  let i = 0;
  for (; i < hops.length && !isSplash(hops, i); i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    muzzle(ctx.layer, h.from, dir, p, 0.6);
    if (cannon) {
      await missile(ctx.layer, bent(h.from, h.to, 18), 0.2, p, 9, 0.2);
      impact(ctx.layer, h.to, p, 0.85, h.from);
    } else {
      const to = shift(h.to, (rand() - 0.5) * 20, (rand() - 0.5) * 20);
      await streak(ctx.layer, polar(h.from, dir, 40), to, p, 0.1, 8, 60);
      impact(ctx.layer, to, p, 0.5, h.from);
    }
    ctx.onBeat?.(i);
  }
  if (i < hops.length) await splash(ctx, hops, i, p, 0.8);
});

// ---- P: Frenzy ----
registerSkillVfx(skillKey("pyrra", "p"), async (ctx) => {
  const p = ctx.palette;
  const at = ctx.from;
  void vortex(ctx.layer, at, 90, 0.26, 70, [p.main, p.accent, p.core], {}, 0.6);
  await wait(ctx.layer, 0.22);
  flash(ctx.layer, at, [p.core], 40, 120, 0.14, 0.9);
  flash(ctx.layer, at, [p.main], 80, 170, 0.3, 0.45);
  ring(ctx.layer, shift(at, 0, 8), [p.accent], 110, 30, 0.22, 0.9);
  star(ctx.layer, shift(at, 40, 60), 24, [p.core, p.accent], 0.26, 0.4);
  void rise(ctx.layer, shift(at, 0, -30), 90, 0.2, 60, [p.accent, p.main, p.core]);
  await wait(ctx.layer, 0.2);
});

// ---- Q: Rattle Burst / Drum Shell ----
registerSkillVfx(skillKey("pyrra", "q"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const from = ctx.from;
  if (ctx.meta?.form === "cannon") {
    const main = hops[0];
    const dir = angleOf(from, main.to);
    await charge(ctx.layer, polar(from, dir, 30), p, 0.16, 36);
    muzzle(ctx.layer, from, dir, p, 1);
    await missile(ctx.layer, bent(from, main.to, 40), 0.3, p, 12, 0.22);
    impact(ctx.layer, main.to, p, 1.2, from);
    flash(ctx.layer, main.to, [p.core], 60, 190, 0.12, 0.9);
    ctx.onBeat?.(0);
    if (hops.length > 1) await splash(ctx, hops, 1, p, 1);
    return;
  }
  const rand = seeded(hops.length * 31 + 7);
  await charge(ctx.layer, polar(from, angleOf(from, hops[0].to), 30), p, 0.14, 30);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const dir = angleOf(h.from, h.to);
    muzzle(ctx.layer, h.from, dir, p, 0.8);
    const to = shift(h.to, (rand() - 0.5) * 30, (rand() - 0.5) * 30);
    await streak(ctx.layer, polar(h.from, dir, 40), to, p, 0.11, 12, 100);
    impact(ctx.layer, to, p, 0.6, h.from);
    ctx.onBeat?.(i);
  }
});

// ---- E: Double Barrel ----
const eLaser = (ctx: VfxCtx, a: Pt, b: Pt, p: Palette): { reach: Promise<void>; fade: Promise<void> } => {
  const c = canvas(ctx.layer);
  const reach = over(ctx.layer, 0.16, (t) => {
    c.g.clear();
    softBeam(c.g, a, mix(a, b, ease.out(t)), p, 24);
  });
  const fade = reach
    .then(() =>
      over(ctx.layer, 0.2, (t) => {
        c.g.clear();
        softBeam(c.g, a, b, p, 24 * (1 - 0.5 * t), 1 - t);
      }),
    )
    .then(() => c.done());
  return { reach, fade };
};

registerSkillVfx(skillKey("pyrra", "e"), async (ctx) => {
  const p = paletteOf("pyrra", "rattler");
  const hops = hopsOf(ctx);
  // the incoming shot is weakened: a shield ring closes on her
  ring(ctx.layer, ctx.from, [p.accent], 150, 50, 0.2, 0.9);
  flash(ctx.layer, ctx.from, [p.main], 60, 130, 0.2, 0.5);
  await wait(ctx.layer, 0.12);
  for (let i = 0; i < hops.length; i++) {
    const h = hops[i];
    const a = polar(h.from, angleOf(h.from, h.to), 40);
    flash(ctx.layer, a, [p.core], 20, 70, 0.1, 1);
    const { reach, fade } = eLaser(ctx, a, h.to, p);
    await reach;
    impact(ctx.layer, h.to, p, 1, h.from);
    ctx.onBeat?.(i);
    void fade;
  }
});

// ---- R: Grand Finale ----
registerSkillVfx(skillKey("pyrra", "r"), async (ctx) => {
  const hops = hopsOf(ctx);
  const p = ctx.palette;
  const k = ctx.power;
  const main = hops[0];
  const dir = angleOf(ctx.from, main.to);
  await charge(ctx.layer, polar(ctx.from, dir, 30), p, 0.28, 60);
  muzzle(ctx.layer, ctx.from, dir, p, 1.6);
  await missile(ctx.layer, bent(ctx.from, main.to, 70), 0.4, p, 20, 0.3);
  if (hops.length === 1) ring(ctx.layer, main.to, [p.accent], 180, 20, 0.16, 0.9);
  impact(ctx.layer, main.to, p, k, ctx.from);
  flash(ctx.layer, main.to, [p.core], 90, 280, 0.16, 1);
  flash(ctx.layer, main.to, [p.main], 150, 300, 0.4, 0.55);
  ring(ctx.layer, main.to, [p.main, p.core], 40, 330, 0.36, 0.8);
  void rise(ctx.layer, main.to, 70, 0.25, 70, [p.main, p.accent, p.core], { angle: [UP - 0.3, UP + 0.3] });
  ctx.onBeat?.(0);
  if (hops.length > 1) await splash(ctx, hops, 1, p, 1.4);
});

// ---- extra keys ----
registerSkillVfx(
  "pyrra_swap",
  async (ctx) => {
    const p = ctx.palette;
    const at = ctx.from;
    await gather(ctx.layer, at, 80, 0.2, 80, { color: [p.main, p.accent, p.core] });
    flash(ctx.layer, at, [p.core], 30, 110, 0.12, 1);
    flash(ctx.layer, at, [p.main], 70, 150, 0.3, 0.5);
    ring(ctx.layer, at, [p.accent], 40, 150, 0.28, 0.9);
    sparks(ctx.layer, at, 8, [p.core, p.accent, p.main], [160, 380], { angle: [UP - 0.8, UP + 0.8] });
    await wait(ctx.layer, 0.15);
  },
  "Chọn súng (Standby)",
);

registerSkillVfx(
  "pyrra_reflect",
  async (ctx) => {
    const p = paletteOf("pyrra", "rattler");
    const back = ctx.to[0] ?? ctx.rows.foe[2];
    await reflectBack(ctx.layer, ctx.from, back, p, 1);
    ctx.onBeat?.(0);
  },
  "Bắn trả (E)",
);
