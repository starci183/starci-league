// In-match VFX of the SPELL cards (batch 1: heal, flash, ignite, exhaust, barrier; batch 2: cleanse, smite, teleport, stealth, shroud; batch 3: true-sight, counterspell, silence, root, taunt; batch 4: blind, frost, stone-form, undying, frenzy; batch 5: haste, holy-light, mana-spring, foresight, switcheroo; batch 6: sacrifice, spike-trap, net-trap, sanctuary, blood-moon).
// Spec: art/vfx-posters/spells/spec.tsv, posters art/vfx-posters/spells/poster-1.png and poster-2.png. A spell has NO caster: every effect plays on its targets (ctx.to; the match
// passes the spell's chosen units) or above the board. Keys `spell_<id>` (screens/match-fx.ts: spellResolved).
// Every visual is a painted piece (kits in art/vfx-posters/spells/_work/kit1 and kit2, packed into resources/vfx/spells/<id>-1-spritesheet);
// code only moves, scales, rotates and fades them. Progress log: art/vfx-posters/spells/PROGRESS.md.
//   heal     normal 0.65  green light bloom at the target, drops + leaves swirl UP from the card centre (LIGHT)
//   flash    normal 0.7   yellow streaks along the line between the 2 allies, blurred ghost cards slide both ways (MEDIUM)
//   ignite   normal 0.6   orange fire spiral erupts from the card centre and climbs, a cut mark, embers (MEDIUM)
//   exhaust  quick  0.4   a heavy grey-violet haze drops on the card and presses it down; the card sags (LIGHT). NO chains.
//   barrier  quick  0.45  a golden hex dome forms outward from the card centre, cells light in sequence (MEDIUM)
//   cleanse  quick  0.45  a white-aqua water wave sweeps up through the card, the violet CC shackles crack and dissolve (LIGHT)
//   smite    normal 0.5   a golden lightning bolt falls from above onto the summon, impact ring, rocks, 0.12 s hit-stop (HEAVY)
//   teleport normal 0.8   a violet column of light stands on the dead ally's empty slot (no portal), the card rises back (MEDIUM)
//   stealth  quick  0.4   an arrow passes straight through the card, which goes smoky teal and translucent, then back (LIGHT)
//   shroud   normal 0.7   a dark purple cloak drops on the card, two eyes glow, the cloak melts into wisps (MEDIUM)
//   true-sight quick 0.5  a cyan eye opens above the enemy row, a beam sweeps the whole row, mist is torn off every card (HEAVY)
//   counterspell quick 0.4 a bright cut splits the enemy spell card in two, the halves slide apart and fizzle (MEDIUM)
//   silence  quick  0.4   a rune ribbon flies in and wraps the face of the card, tightens and stamps (LIGHT)
//   root     normal 0.6   violet chains of roots burst up from the ground and coil tight round the card (MEDIUM)
//   taunt    normal 0.6   two red-gold shields clash twice on the card, red sonic rings pulse out (MEDIUM)
//   blind    normal 0.6   a dazzling white-yellow starburst flashes in front of the card with glare rays, then the card dims grey a moment (MEDIUM)
//   frost    normal 0.7   a crystal snowflake blooms at the card centre, ice crawls outward over the card, then frosts and glitters out (MEDIUM)
//   stone-form quick 0.5  a cracked grey stone shell climbs from the feet up over the card, golden light glows in the cracks (MEDIUM)
//   undying  quick  0.5   a red cracked heart forms at the card centre, a golden chain wraps it, two heart beats (MEDIUM)
//   frenzy   normal 0.6   a crimson flame aura erupts round the card edges and pulls in to two red eyes, then settles to wisps (MEDIUM)
//   haste    normal 0.5   Lien Kich = ONE EXTRA ATTACK: two crossing green-yellow slash arcs drawn on the card, a short hit-stop each (MEDIUM)
//   holy-light normal 0.8 a white-gold light pillar falls onto every ally card (0.08 s apart) and leaves a golden dome (MEDIUM)
//   mana-spring normal 0.7 a blue fountain rises into our own mana bar and splashes (LIGHT)
//   foresight normal 0.7  three pale-gold cards fan up from our deck round a prophecy orb, two slide back, one rises out (LIGHT)
//   switcheroo normal 0.7 two bent orange arrows reverse between the two target cards, ghost cards slide across (MEDIUM)
//   sacrifice normal 0.8  our token shudders, cracks and crumbles to violet sand; two gold cards rise from our deck (MEDIUM)
//   spike-trap quick 0.4  steel spikes snap up under the ATTACKER card in a gold flash, 0.05 s hit-stop (MEDIUM)
//   net-trap quick 0.45   a glowing rope net with violet shine drops on the attacker card and tightens (root look) (MEDIUM)
//   sanctuary normal 0.7  a gentle green-gold dome pulses over every ally at cast, petals drift (the per-turn heal tick = card icon) (MEDIUM)
//   blood-moon normal 1.0 a huge red moon rises above the enemy row, red light washes down on every enemy together (HEAVY)
// Every spell holds a short hit-stop (`hs`) on its peak: 0.07 s normal, 0.04 s quick.
import { UIOpacity } from "cc";
import { boardCardAt } from "./swap";
import { registerSkillVfx } from "./registry";
import type { Pt, VfxCtx } from "./types";
import { preload } from "./variants/malus-common";
import { angleOf, clamp, dist, drop, ease, hash, lerp, makeKit, over, pose, shift, smooth, type Layer } from "./variants/sheetkit";

const SKILLS = ["heal", "flash", "ignite", "exhaust", "barrier", "cleanse", "smite", "teleport", "stealth", "shroud", "true-sight", "counterspell", "silence", "root", "taunt", "blind", "frost", "stone-form", "undying", "frenzy", "haste", "holy-light", "mana-spring", "foresight", "switcheroo", "sacrifice", "spike-trap", "net-trap", "sanctuary", "blood-moon"];
const KIT = makeKit("vfx/spells", SKILLS);
const { W, spr, bits, framesOf } = KIT;

let loaded = false;
/** Loads the sheets once (first play, or a moment after start); a piece made before they are ready fills in when they arrive. */
const ensure = (): void => {
  if (loaded) return;
  loaded = true;
  preload(SKILLS.map((k) => KIT.sheetPath(k)));
  KIT.loadSheets();
};
if (typeof setTimeout !== "undefined") setTimeout(() => { try { ensure(); } catch { loaded = false; } }, 2000);

/** The effect's anchor points: the spell's targets, or the board middle when it has none. */
const targetsOf = (ctx: VfxCtx): Pt[] => (ctx.to.length ? ctx.to : [ctx.rows.ally[2] ?? ctx.from]);
const at01 = (s: number, a: number, b: number): number => clamp((s - a) / (b - a), 0, 1);
/** Bell: up over [a, b], down over [c, d]. */
const bell = (s: number, a: number, b: number, c: number, d: number): number => smooth(s, a, b) * (1 - smooth(s, c, d));

/** Hit-stop: the effect clock `s` freezes for `hold` seconds at its peak `at`, then carries on (callers add `hold` to their total). */
const hs = (s: number, at: number, hold: number): number => (s < at ? s : s < at + hold ? at : s - hold);

/** Runs `main` on every target at once; resolves when all are done. */
const each = (ctx: VfxCtx, one: (t: Pt, i: number) => Promise<void>): Promise<void> => Promise.all(targetsOf(ctx).map(one)).then(() => undefined);

// ---- heal: green drop + leaves rise from the card centre (normal 0.65 s) ----
const heal = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const glow = spr(L, "heal", "glow", 0, true);
    const swirl = spr(L, "heal", "swirl", 0);
    const drops = [0, 1, 2].map(() => spr(L, "heal", "drop", 0));
    const dropGlow = [0, 1, 2].map(() => spr(L, "heal", "drop", 0, true));
    let beat = false;
    const total = 0.65 + 0.07;
    const run = over(L, total, (t) => {
      const s = hs(t * total, 0.3, 0.07); // hit-stop on the peak
      pose(glow, shift(T, 0, 4), 0, 0.7 + 0.45 * ease.out(at01(s, 0, 0.4)), bell(s, 0, 0.18, 0.4, 0.65) * 0.9);
      const sh = swirl.h * (0.75 + 0.3 * ease.out(at01(s, 0, 0.5)));
      pose(swirl, shift(T, 0, sh / 2 - 22), 0, 0.75 + 0.3 * ease.out(at01(s, 0, 0.5)), bell(s, 0.02, 0.2, 0.38, 0.65) * 0.9);
      drops.forEach((d, i) => {
        const k = at01(s, 0.05 + i * 0.09, 0.5 + i * 0.07);
        const q = shift(T, Math.sin(k * 5 + i * 2) * 14 * (i - 1) * k, 8 + ease.out(k) * (82 + i * 28));
        const sc = 0.4 + 0.65 * ease.out(k);
        const a = smooth(k, 0, 0.12) * (1 - smooth(k, 0.78, 1));
        pose(d, q, Math.sin(k * 4 + i) * 0.1, sc, a);
        pose(dropGlow[i], q, 0, sc * 1.15, a * 0.35);
      });
      if (!beat && s > 0.3) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    }).then(() => drop(glow, swirl, ...drops, ...dropGlow));
    void bits(L, "heal", shift(T, 0, 10), 9, { item: "leaf", dir: Math.PI / 2, cone: 2.6, speed: 150, life: 0.85, gravity: -70, delay: 0.25, radius: 22, additive: false, size: 0.9 });
    await run;
    if (!beat) ctx.onBeat?.(ti);
  });
};

// ---- flash: lightning streaks along the A-B line, ghost cards slide both ways (normal 0.7 s) ----
const flash = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const ts = targetsOf(ctx);
  const A = ts[0];
  const B = ts[1] ?? shift(A, 170, 0);
  const ang = angleOf(A, B);
  const len = dist(A, B);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  const pair = [{ from: A, to: B }, { from: B, to: A }];
  const flares = [A, B].map((p) => ({ p, f: spr(L, "flash", "flare", 0, true) }));
  const ghosts = pair.map(() => [0, 1, 2].map((i) => spr(L, "flash", "ghost", i % framesOf("flash", "ghost"))));
  const bolts = pair.map(() => spr(L, "flash", "bolt", 0, true));
  const total = 0.7 + 0.07;
  let beat = false;
  const sparksAt = (p: Pt): void => void bits(L, "flash", p, 8, { item: "spark", speed: 190, life: 0.35, gravity: 0, radius: 8, size: 0.9 });
  sparksAt(A);
  sparksAt(B);
  await over(L, total, (t) => {
    const s = hs(t * total, 0.5, 0.07); // hit-stop on the peak
    // the move accelerates (ease-in): ghosts trail behind and spread wider as it speeds up
    const k = ease.in(at01(s, 0.08, 0.5));
    flares.forEach(({ p, f }) => pose(f, p, 0, 0.6 + 0.5 * bell(s, 0, 0.12, 0.12, 0.3) + 0.5 * bell(s, 0.45, 0.52, 0.52, 0.7), (bell(s, 0, 0.08, 0.1, 0.3) + bell(s, 0.44, 0.52, 0.52, 0.7)) * 0.95));
    pair.forEach(({ from, to }, pi) => {
      ghosts[pi].forEach((g, i) => {
        const kk = clamp(k - (0.1 + 0.06 * k * 3) * (i + 1), 0, 1);
        const q = { x: lerp(from.x, to.x, kk), y: lerp(from.y, to.y, kk) + 10 * Math.sin(kk * Math.PI) * (pi ? -1 : 1) };
        pose(g, q, 0, 1 - 0.05 * i, (0.95 - 0.2 * i) * smooth(s, 0.06, 0.12) * (1 - smooth(s, 0.5, 0.68)) * (kk > 0.01 && kk < 0.99 ? 1 : 0.2));
      });
      const side = pi ? -1 : 1;
      const mid = { x: (A.x + B.x) / 2 + nx * 20 * side, y: (A.y + B.y) / 2 + ny * 20 * side };
      // the bolt is painted pointing +x: B-ward for pair 0, A-ward (rotated 180 deg) for pair 1
      pose(bolts[pi], mid, ang + (pi ? Math.PI : 0), Math.max(0.2, len / (1.5 * W)) * 1.05, bell(s, 0.1, 0.2, 0.34, 0.55), 0.8);
    });
    if (!beat && s > 0.5) {
      beat = true;
      ts.forEach((_, i) => ctx.onBeat?.(i));
    }
  });
  drop(...flares.map((f) => f.f), ...ghosts.flat(), ...bolts);
  if (!beat) ts.forEach((_, i) => ctx.onBeat?.(i));
};

// ---- ignite: fire spiral erupts from the card centre and climbs, cut mark, embers (normal 0.6 s) ----
const ignite = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const n = framesOf("ignite", "spiral");
    const sp = Array.from({ length: n }, (_, i) => spr(L, "ignite", "spiral", i));
    const flare = spr(L, "ignite", "flare", 0, true);
    const mark = spr(L, "ignite", "wound", 0);
    const total = 0.8 + 0.07;
    let beat = false;
    void bits(L, "ignite", shift(T, 0, 6), 12, { item: "ember", dir: Math.PI / 2, cone: 2.2, speed: 130, life: 0.8, gravity: -40, delay: 0.3, radius: 26, additive: false, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.16, 0.07); // hit-stop on the peak
      pose(flare, T, 0, 0.5 + 0.7 * ease.out(at01(s, 0, 0.2)), bell(s, 0, 0.06, 0.12, 0.34));
      // the spiral grows up from the centre: frames crossfade, scale and rise ease out, then it settles and fades
      const k = at01(s, 0.04, 0.5);
      const pos = Math.min(1, k * 1.25) * (n - 1);
      const sc = 0.45 + 0.6 * ease.out(k) + 0.04 * Math.sin(s * 14);
      sp.forEach((p, i) => {
        const a = clamp(1 - Math.abs(pos - i), 0, 1) * smooth(s, 0.04, 0.12) * (1 - smooth(s, 0.52, 0.8));
        pose(p, shift(T, Math.sin(s * 9) * 3, p.h * sc * 0.5 - 6), 0, sc, a);
      });
      pose(mark, shift(T, 46, -4), 0.2, 0.85 + 0.2 * ease.out(at01(s, 0.12, 0.3)), bell(s, 0.12, 0.2, 0.5, 0.8));
      if (!beat && s > 0.16) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(flare, mark, ...sp);
  });
};

// ---- exhaust: a grey-violet haze drops onto the card and presses it down (quick 0.4 s). NO chains. ----
const exhaust = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const shadow = spr(L, "exhaust", "shadow", 0);
    const n = framesOf("exhaust", "haze");
    const haze = Array.from({ length: n }, (_, i) => spr(L, "exhaust", "haze", i));
    const puffs = [0, 1, 2].map((i) => spr(L, "exhaust", "puff", i % framesOf("exhaust", "puff")));
    const card = boardCardAt(L, T);
    const cx = card?.position.x ?? T.x;
    const cy = card?.position.y ?? T.y;
    const sy0 = card?.scale.y ?? 1;
    const total = 0.45 + 0.04;
    let beat = false;
    void bits(L, "exhaust", shift(T, 0, 20), 8, { item: "mote", dir: -Math.PI / 2, cone: 2.4, speed: 70, life: 0.4, gravity: 160, delay: 0.16, radius: 40, additive: false, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.2, 0.04); // hit-stop on the peak
      // drops fast from above (ease-in), lands at 0.2 s, holds and presses
      const k = ease.in(at01(s, 0, 0.2));
      const y = lerp(120, 12, k);
      const press = at01(s, 0.2, 0.3) * (1 - at01(s, 0.34, 0.45));
      const a = smooth(s, 0, 0.06) * (1 - smooth(s, 0.34, 0.45));
      const pos = at01(s, 0.12, 0.3) * (n - 1);
      haze.forEach((h, i) => pose(h, shift(T, 0, y - 6 * press), 0, 1.25 + 0.12 * press, clamp(1 - Math.abs(pos - i), 0, 1) * a, 1.45 - 0.2 * press));
      pose(shadow, shift(T, 0, -14), 0, 0.9 + 0.15 * press, bell(s, 0.1, 0.22, 0.32, 0.45) * 0.9);
      puffs.forEach((p, i) => {
        const g = at01(s, 0.18, 0.43);
        pose(p, shift(T, (i - 1) * (30 + 46 * ease.out(g)), -18 + 6 * i + 14 * g), 0, 0.6 + 0.5 * g, bell(s, 0.18, 0.24, 0.3, 0.45) * 0.85);
      });
      if (card && card.isValid) {
        card.setPosition(cx, cy - 7 * press);
        card.setScale(card.scale.x, sy0 * (1 - 0.035 * press), card.scale.z);
      }
      if (!beat && s > 0.2) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    if (card && card.isValid) {
      card.setPosition(cx, cy);
      card.setScale(card.scale.x, sy0, card.scale.z);
    }
    drop(shadow, ...haze, ...puffs);
  });
};

// ---- barrier: a golden hex dome forms outward from the card centre, cells light in sequence (quick 0.45 s) ----
const barrier = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const dome = spr(L, "barrier", "dome", 0);
    const domeGlow = spr(L, "barrier", "dome", 0, true);
    const flare = spr(L, "barrier", "flare", 0, true);
    const cells = Array.from({ length: 7 }, () => spr(L, "barrier", "cell", 0, true));
    const total = 0.6 + 0.04;
    let beat = false;
    void bits(L, "barrier", shift(T, 0, 10), 10, { item: "sparkle", dir: Math.PI / 2, cone: 3, speed: 120, life: 0.35, gravity: 0, delay: 0.1, radius: 30, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.22, 0.04); // hit-stop on the peak
      // grows out of the centre with a small overshoot; the flat base rests on the card's lower edge
      const k = ease.out(at01(s, 0.02, 0.3));
      const sc = (0.25 + 0.75 * k + 0.06 * Math.sin(Math.PI * at01(s, 0.2, 0.4))) * 0.9;
      const a = smooth(s, 0.02, 0.1) * (1 - smooth(s, 0.4, 0.6));
      const base = shift(T, 0, -34);
      pose(dome, shift(base, 0, (dome.h * sc) / 2), 0, sc, a);
      pose(domeGlow, shift(base, 0, (dome.h * sc) / 2), 0, sc * 1.02, a * (0.25 + 0.4 * bell(s, 0.2, 0.3, 0.3, 0.5)));
      pose(flare, T, 0, 0.5 + 0.7 * ease.out(at01(s, 0, 0.18)), bell(s, 0, 0.05, 0.1, 0.3));
      // hex cells light in sequence from one side of the dome to the other
      cells.forEach((c, i) => {
        const ang = Math.PI * (0.12 + 0.76 * (i / (cells.length - 1)));
        const r = 0.8 * (dome.w * sc) / 2;
        const q = { x: base.x - Math.cos(ang) * r, y: base.y + Math.sin(ang) * r * 0.9 };
        const on = 0.12 + i * 0.045;
        pose(c, q, 0, sc * (0.9 + 0.3 * hash(i, 3)), bell(s, on, on + 0.04, on + 0.08, on + 0.2));
      });
      if (!beat && s > 0.22) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(dome, domeGlow, flare, ...cells);
  });
};

// ---- cleanse: a white-aqua wave rises through the card; the violet CC shackles crack apart and dissolve (quick 0.45 s) ----
const cleanse = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const wave = spr(L, "cleanse", "wave", 0, true);
    const flare = spr(L, "cleanse", "flare", 0, true);
    const shackles = [0, 1].map((i) => spr(L, "cleanse", "shackle", i));
    const total = 0.45 + 0.04;
    let beat = false;
    void bits(L, "cleanse", T, 12, { item: "bit", cone: Math.PI * 2, speed: 150, life: 0.4, gravity: 220, delay: 0.17, radius: 14, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.17, 0.04);
      // the wave climbs from below the card up to its top, then thins out
      const k = ease.out(at01(s, 0, 0.2));
      const sy = 0.3 + 0.8 * k;
      const wsx = 1.25 + 0.2 * k; // ~1.25-1.45 card widths: the wave clearly covers the card
      pose(wave, shift(T, 0, -66 + (wave.h * sy) / 2), 0, wsx, bell(s, 0, 0.06, 0.24, 0.4) * 0.95, sy / wsx);
      pose(flare, T, 0, 0.7 + 1.0 * ease.out(at01(s, 0.08, 0.3)), bell(s, 0.08, 0.17, 0.2, 0.36));
      // shackles meet on the card, crack at the peak, halves fly apart, fall and dissolve
      const hold = smooth(s, 0.02, 0.08);
      const br = ease.out(at01(s, 0.17, 0.42));
      shackles.forEach((sh, i) => {
        const side = i ? 1 : -1;
        pose(sh, shift(T, side * (0.4 * sh.w + 100 * br), 6 - 56 * br * br), side * 0.7 * br, 1.4, hold * (1 - smooth(s, 0.26, 0.42)));
      });
      if (!beat && s > 0.17) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(wave, flare, ...shackles);
  });
};

// ---- smite: a golden bolt falls onto the summon, impact ring + rocks, 0.12 s hit-stop (normal 0.5 s) ----
const smite = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const bolt = spr(L, "smite", "bolt", 0, true);
    const ring = spr(L, "smite", "ring", 0, true);
    const burst = spr(L, "smite", "burst", 0, true);
    const card = boardCardAt(L, T);
    const cx = card?.position.x ?? T.x;
    const cy = card?.position.y ?? T.y;
    const hold = 0.12;
    const total = 0.5 + hold;
    let beat = false;
    void bits(L, "smite", shift(T, 0, 10), 12, { item: "rock", dir: Math.PI / 2, cone: 2.6, speed: 230, life: 0.5, gravity: 520, delay: 0.06, radius: 12, additive: false, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.06, hold);
      // the bolt is instant: it is whole the first frame, flickers and thins out
      const flick = 0.75 + 0.25 * Math.sin(s * 120);
      const sy = 1.6;
      pose(bolt, shift(T, 0, 6 + (bolt.h * sy) / 2), 0, 1 - 0.5 * at01(s, 0.06, 0.24), bell(s, 0, 0.02, 0.1, 0.26) * flick, sy);
      const k = ease.out(at01(s, 0.06, 0.4));
      pose(ring, shift(T, 0, -22), 0, 0.2 + 0.85 * k, bell(s, 0.06, 0.1, 0.22, 0.5) * 0.95, 1);
      pose(burst, T, 0, 0.6 + 0.7 * ease.out(at01(s, 0.06, 0.3)), bell(s, 0.06, 0.09, 0.14, 0.36));
      // the target jolts while the impact holds
      if (card && card.isValid) {
        const j = bell(s, 0.06, 0.07, 0.1, 0.26);
        card.setPosition(cx + Math.sin(s * 160) * 4 * j, cy - 3 * j);
      }
      if (!beat && s > 0.06) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    if (card && card.isValid) card.setPosition(cx, cy);
    drop(bolt, ring, burst);
  });
};

// ---- teleport (Hồi Sinh, revive): a violet-white column of light falls on the dead ally's slot; the card rises and brightens back (normal 0.8 s). NO portal ring. ----
const teleport = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const column = spr(L, "teleport", "column", 0, true);
    const flare = spr(L, "teleport", "flare", 0, true);
    const card = boardCardAt(L, T);
    const cx = card?.position.x ?? T.x;
    const cy = card?.position.y ?? T.y;
    const op = card && card.isValid ? card.getComponent(UIOpacity) ?? card.addComponent(UIOpacity) : null;
    const op0 = op?.opacity ?? 255;
    const total = 0.8 + 0.07;
    let beat = false;
    void bits(L, "teleport", shift(T, 0, -30), 14, { item: "mote", dir: Math.PI / 2, cone: 1.6, speed: 170, life: 0.7, gravity: -30, delay: 0.1, radius: 26, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.3, 0.07);
      // the column drops from above onto the slot (its bottom edge lands on the slot centre), holds, then thins out and rises away
      const fall = ease.in(at01(s, 0, 0.24));
      const thin = 1 - 0.7 * ease.in(at01(s, 0.5, 0.8));
      const sx = (1.8 + 0.3 * bell(s, 0.24, 0.32, 0.32, 0.5)) * thin;
      pose(column, shift(T, 0, (column.h * 0.5) * 0.85 - 30 + lerp(220, 0, fall)), 0, sx, smooth(s, 0, 0.1) * (1 - smooth(s, 0.6, 0.8)), 0.85 / sx);
      pose(flare, shift(T, 0, 6), 0, 0.7 + 0.9 * ease.out(at01(s, 0.22, 0.4)), bell(s, 0.22, 0.3, 0.32, 0.55));
      // the card rises back and brightens inside the light
      if (card && card.isValid && op && op.isValid) {
        const k = ease.out(at01(s, 0.28, 0.62));
        op.opacity = Math.round(op0 * (0.3 + 0.7 * k));
        card.setPosition(cx, cy - 16 * (1 - k));
      }
      if (!beat && s > 0.3) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    if (card && card.isValid) {
      card.setPosition(cx, cy);
      if (op && op.isValid) op.opacity = op0;
    }
    drop(column, flare);
  });
};

// ---- stealth: an arrow passes straight through the card, which turns smoky teal and translucent, then back (quick 0.4 s) ----
const stealth = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const arrow = spr(L, "stealth", "arrow", 0, true);
    const flare = spr(L, "stealth", "flare", 0, true);
    const n = framesOf("stealth", "smoke");
    const smoke = Array.from({ length: n }, (_, i) => spr(L, "stealth", "smoke", i));
    const card = boardCardAt(L, T);
    const op = card && card.isValid ? card.getComponent(UIOpacity) ?? card.addComponent(UIOpacity) : null;
    const op0 = op?.opacity ?? 255;
    // the attacker's side: the match gives a spell no attacker, so the arrow comes from the OPPOSITE row (same lane) toward the card
    const mine = ctx.rows.ally.reduce((m, p) => Math.min(m, dist(p, T)), 1e9) <= ctx.rows.foe.reduce((m, p) => Math.min(m, dist(p, T)), 1e9);
    const opp = mine ? ctx.rows.foe : ctx.rows.ally;
    const src = opp.reduce((b, p) => (Math.abs(p.x - T.x) < Math.abs(b.x - T.x) ? p : b), opp[0] ?? shift(T, 0, mine ? 300 : -300));
    const dir = angleOf(src, T);
    const total = 0.4 + 0.04;
    let beat = false;
    void bits(L, "stealth", T, 8, { item: "wisp", dir: Math.PI / 2, cone: 3, speed: 60, life: 0.4, gravity: -50, delay: 0.1, radius: 34, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.16, 0.04);
      // the arrow crosses from the attacker's side in 0.22 s, straight through the card centre
      const k = at01(s, 0.02, 0.24);
      const d = lerp(-300, 300, ease.in(k) * 0.35 + k * 0.65);
      pose(arrow, shift(T, Math.cos(dir) * d, Math.sin(dir) * d), dir, 1.25, bell(s, 0.02, 0.06, 0.2, 0.26));
      pose(flare, T, 0, 0.5 + 0.5 * bell(s, 0.1, 0.16, 0.16, 0.3), bell(s, 0.1, 0.15, 0.18, 0.32) * 0.9);
      // card goes to 40% and smoky teal, then returns
      const fade = bell(s, 0.08, 0.16, 0.26, 0.4);
      if (op && op.isValid) op.opacity = Math.round(op0 * (1 - 0.6 * fade));
      const pos = (0.5 + 0.5 * Math.sin(s * 22)) * (n - 1);
      smoke.forEach((m, i) => pose(m, shift(T, 0, 4), 0, 0.85 + 0.1 * fade, clamp(1 - Math.abs(pos - i), 0, 1) * fade * 0.8));
      if (!beat && s > 0.16) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    if (op && op.isValid) op.opacity = op0;
    drop(arrow, flare, ...smoke);
  });
};

// ---- shroud: a dark purple cloak drops on the card, two eyes glow, the cloak melts into wisps (normal 0.7 s) ----
const shroud = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const cloak = spr(L, "shroud", "cloak", 0);
    const eyes = spr(L, "shroud", "eyes", 0, true);
    const n = framesOf("shroud", "mist");
    const mist = [0, 1].map((i) => spr(L, "shroud", "mist", i % n));
    const total = 0.7 + 0.07;
    let beat = false;
    void bits(L, "shroud", shift(T, 0, -10), 12, { item: "wisp", dir: Math.PI / 2, cone: 2.8, speed: 70, life: 0.6, gravity: -45, delay: 0.38, radius: 40, size: 0.9 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.3, 0.07);
      // drops from above (ease-in) and settles on the card at 0.3 s, then melts: it sags, thins and dissolves
      const fall = ease.in(at01(s, 0, 0.25));
      const melt = ease.in(at01(s, 0.34, 0.7));
      const sy = 1.3 - 0.7 * melt;
      pose(cloak, shift(T, 0, 6 + lerp(150, 0, fall) + (cloak.h * sy) / 2 - cloak.h * 0.5 * 1.0 - 14 * melt), 0, 1.3 + 0.1 * melt, smooth(s, 0, 0.1) * (1 - smooth(s, 0.46, 0.7)) * 0.95, sy / (1.3 + 0.1 * melt));
      mist.forEach((m, i) => {
        const side = i ? 1 : -1;
        const g = ease.out(at01(s, 0.2, 0.55));
        pose(m, shift(T, side * (30 + 46 * g), -34 + 20 * g), side * -0.06, 0.7 + 0.35 * g, bell(s, 0.2, 0.3, 0.42, 0.72) * 0.85);
      });
      // only two eyes glow while the cloak is on, and they go out last
      pose(eyes, shift(T, 0, 30), 0, 0.9 + 0.2 * bell(s, 0.26, 0.32, 0.32, 0.4), bell(s, 0.24, 0.3, 0.5, 0.68));
      if (!beat && s > 0.3) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(cloak, eyes, ...mist);
  });
};

// ---- true-sight: a cyan eye opens above the enemy row, a beam sweeps the whole row, mist is torn off every card (quick 0.5 s) ----
const trueSight = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const row = ctx.rows.foe.length ? ctx.rows.foe : targetsOf(ctx);
  const xs = row.map((p) => p.x);
  const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: row[0].y };
  const up = mid.y >= ctx.rows.ally[0].y ? 1 : -1; // "above" the enemy row = away from our side
  const eyeP = shift(mid, 0, up * 100);
  const eye = spr(L, "true-sight", "eye", 0, true);
  const beam = spr(L, "true-sight", "beam", 0, true);
  const flares = row.map(() => spr(L, "true-sight", "flare", 0, true));
  const half = (Math.max(...xs) - Math.min(...xs)) / 2 + 60;
  const reach = Math.hypot(half, 120) * 1.05;
  const bs = reach / (beam.w || 193);
  const total = 0.5 + 0.04;
  let beat = false;
  row.forEach((p, i) => void bits(L, "true-sight", shift(p, 0, 6), 5, { item: "wisp", dir: up * Math.PI / 2, cone: 3, speed: 120, life: 0.4, gravity: 0, delay: 0.12 + 0.025 * i, radius: 30, size: 0.9 }));
  await over(L, total, (t) => {
    const s = hs(t * total, 0.2, 0.04); // hit-stop on the reveal
    // the eye snaps open (vertical squash to full), holds, then closes
    const open = ease.out(at01(s, 0, 0.07));
    const es = 1.7 + 0.15 * bell(s, 0.05, 0.1, 0.1, 0.3);
    pose(eye, eyeP, 0, es, bell(s, 0, 0.05, 0.36, 0.5), es * Math.max(0.05, open));
    // the beam hangs from the eye and sweeps from one end of the row to the other
    const sweep = smooth(at01(s, 0.07, 0.3), 0, 1);
    const ang = (-up * Math.PI) / 2 + lerp(-1, 1, sweep) * Math.atan2(half, 120);
    // the beam is painted pointing +x from its tip on the left: place its middle half a length along the sweep direction
    const L2 = beam.w * bs;
    pose(beam, shift(eyeP, Math.cos(ang) * L2 / 2, Math.sin(ang) * L2 / 2), ang, bs, bell(s, 0.07, 0.12, 0.28, 0.4) * 0.95, 2.0);
    // every card in the row lights as the beam passes it
    flares.forEach((f, i) => {
      const k = (xs[i] - Math.min(...xs)) / Math.max(1, Math.max(...xs) - Math.min(...xs));
      const on = 0.07 + 0.23 * k;
      pose(f, row[i], 0, 1.0 + 0.7 * bell(s, on, on + 0.04, on + 0.04, on + 0.14), bell(s, on, on + 0.04, on + 0.06, on + 0.2) * 0.95);
    });
    if (!beat && s > 0.2) {
      beat = true;
      (ctx.to.length ? ctx.to : [mid]).forEach((_, i) => ctx.onBeat?.(i));
    }
  });
  drop(eye, beam, ...flares);
  if (!beat) (ctx.to.length ? ctx.to : [mid]).forEach((_, i) => ctx.onBeat?.(i));
};

// ---- counterspell: a bright cut splits the spell card in two, the halves slide apart and fizzle out (quick 0.4 s) ----
const counterspell = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    // TWO painted halves of ONE card (frame 0 = top half, frame 1 = bottom half): their diagonal cut edges abut, so at the start they read as one whole card.
    const halves = [0, 1].map((i) => spr(L, "counterspell", "half", i));
    const cut = spr(L, "counterspell", "cut", 0, true);
    const flare = spr(L, "counterspell", "flare", 0, true);
    const total = 0.4 + 0.04;
    let beat = false;
    void bits(L, "counterspell", T, 12, { item: "spark", cone: Math.PI * 2, speed: 160, life: 0.35, gravity: 120, delay: 0.14, radius: 20, size: 1 });
    // seam geometry in sheet px (256 px = 1 W): the bottom half sits 147 px below the top one, centres differ so both halves are centred on the card middle
    const px = W / 256;
    const SLOPE = 0.16; // the cut rises to the right
    await over(L, total, (t) => {
      const s = hs(t * total, 0.12, 0.04); // hit-stop on the cut
      // 0..0.12 s the card stands whole; then the halves slide apart along the cut normal, tilt and fizzle
      const split = ease.out(at01(s, 0.12, 0.38));
      const fade = 1 - smooth(s, 0.2, 0.4);
      const sc = 1.15 - 0.15 * split;
      const nx = -Math.sin(SLOPE);
      const ny = Math.cos(SLOPE);
      halves.forEach((h, i) => {
        const side = i ? -1 : 1; // top half goes up-left of the cut, bottom half down-right
        const base = { x: 0, y: (i ? -73.5 : 69.5) * px * sc };
        const d = 4 + 62 * split;
        pose(h, { x: T.x + base.x + side * nx * d, y: T.y + 8 + base.y + side * ny * d }, side * 0.22 * split, sc, smooth(s, 0, 0.03) * fade);
      });
      const cl = ease.out(at01(s, 0, 0.1));
      pose(cut, shift(T, 0, 8), SLOPE, 0.3 + 0.6 * cl, bell(s, 0, 0.06, 0.14, 0.3), 1.3);
      pose(flare, T, 0, 0.6 + 0.8 * ease.out(at01(s, 0.1, 0.28)), bell(s, 0.1, 0.14, 0.16, 0.32));
      if (!beat && s > 0.12) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(...halves, cut, flare);
  });
};

// ---- silence: a rune ribbon flies in, wraps the face of the card, tightens and stamps (quick 0.4 s) ----
const silence = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const streak = spr(L, "silence", "streak", 0, true);
    const band = spr(L, "silence", "band", 0);
    const bandGlow = spr(L, "silence", "band", 0, true);
    const stamp = spr(L, "silence", "stamp", 0, true);
    const total = 0.4 + 0.04;
    let beat = false;
    void bits(L, "silence", shift(T, 0, 14), 8, { item: "spark", cone: Math.PI * 2, speed: 110, life: 0.3, gravity: 0, delay: 0.2, radius: 14, size: 1.1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.2, 0.04); // hit-stop on the stamp
      const face = shift(T, 0, 16);
      // the ribbon streaks in from the left and curls round the face (0..0.18)
      const k = ease.out(at01(s, 0, 0.16));
      pose(streak, shift(face, lerp(-230, -20, k), 10 * (1 - k)), 0.25 * (1 - k), 1.5, bell(s, 0, 0.03, 0.12, 0.2) * 0.9);
      // the band wraps and tightens: wide and loose, then snug
      const snug = ease.in(at01(s, 0.12, 0.22));
      const ba = smooth(s, 0.1, 0.16) * (1 - smooth(s, 0.3, 0.42));
      pose(band, face, 0.06 * (1 - snug), 1.5 - 0.2 * snug, Math.min(1, ba * 1.2), 2.7 + 0.4 * (1 - snug));
      pose(bandGlow, face, 0.06 * (1 - snug), 1.5 - 0.2 * snug, ba * 1.0, 2.7 + 0.4 * (1 - snug));
      pose(stamp, face, 0, 1.0 + 1.1 * bell(s, 0.2, 0.25, 0.25, 0.34), bell(s, 0.2, 0.23, 0.25, 0.4) * 0.95);
      if (!beat && s > 0.2) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(streak, band, bandGlow, stamp);
  });
};

// ---- root: violet chains of roots burst up from the ground and coil tight round the card (normal 0.6 s) ----
const root = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const roots = spr(L, "root", "roots", 0);
    const coil = spr(L, "root", "coil", 0);
    const coilGlow = spr(L, "root", "coil", 0, true);
    const flare = spr(L, "root", "flare", 0, true);
    const foot = shift(T, 0, -44);
    const total = 0.6 + 0.07;
    let beat = false;
    void bits(L, "root", foot, 10, { item: "chip", dir: Math.PI / 2, cone: 2.2, speed: 200, life: 0.5, gravity: 420, delay: 0.04, radius: 30, additive: false, size: 1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.2, 0.07); // hit-stop when the chains lock
      // the ground roots spread flat first, the coil shoots up fast from the feet and tightens
      const spread = ease.out(at01(s, 0, 0.14));
      pose(roots, shift(foot, 0, 4), 0, 0.6 + 0.8 * spread, smooth(s, 0, 0.05) * (1 - smooth(s, 0.45, 0.62)), 0.9);
      const up = ease.out(at01(s, 0.02, 0.2));
      const tight = ease.in(at01(s, 0.2, 0.34));
      const sx = 2.0 - 0.4 * tight;
      const sy = Math.max(0.05, up) * 1.8;
      const a = smooth(s, 0.02, 0.08) * (1 - smooth(s, 0.46, 0.62));
      pose(coil, shift(foot, 0, (coil.h * sy) / 2), 0.04 * Math.sin(s * 30) * (1 - tight), sx, a, sy / sx);
      pose(coilGlow, shift(foot, 0, (coil.h * sy) / 2), 0, sx, a * 0.45 * bell(s, 0.1, 0.2, 0.3, 0.5), sy / sx);
      pose(flare, shift(foot, 0, 20), 0, 0.5 + 0.9 * ease.out(at01(s, 0, 0.18)), bell(s, 0, 0.05, 0.08, 0.28));
      if (!beat && s > 0.2) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(roots, coil, coilGlow, flare);
  });
};

// ---- taunt: two red-gold shields clash twice on the card, red sonic rings pulse out (normal 0.6 s) ----
const taunt = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const shields = [0, 1].map((i) => spr(L, "taunt", "shield", i));
    const glows = [0, 1].map((i) => spr(L, "taunt", "shield", i, true));
    const rings = [0, 1].map(() => spr(L, "taunt", "ring", 0, true));
    const flash = spr(L, "taunt", "flare", 0, true);
    const total = 0.6 + 0.07;
    let beat = false;
    // yellow-gold sparks from the flash kit fly off at each clash
    [0.16, 0.31].forEach((c) => void bits(L, "flash", shift(T, 0, 4), 16, { item: "spark", cone: Math.PI * 2, speed: 260, life: 0.45, gravity: 160, delay: c, radius: 10, size: 1.7 }));
    await over(L, total, (t) => {
      const s = hs(t * total, 0.16, 0.07); // hit-stop on the first clash
      // the shields fly in from both sides, meet (0.16 s), rebound and meet again (0.32 s)
      const approach = ease.in(at01(s, 0, 0.16));
      const rebound = ease.out(at01(s, 0.16, 0.24)) * (1 - ease.in(at01(s, 0.24, 0.32)));
      const gap = lerp(150, 24, approach) + 36 * rebound;
      const fade = 1 - smooth(s, 0.38, 0.52);
      shields.forEach((sh, i) => {
        const side = i ? 1 : -1;
        const q = shift(T, side * gap, 4);
        pose(sh, q, side * 0.12 * (1 - approach), 1.55, smooth(s, 0, 0.04) * fade);
        pose(glows[i], q, 0, 1.6, bell(s, 0.14, 0.17, 0.2, 0.3) * 0.7 + bell(s, 0.3, 0.33, 0.35, 0.44) * 0.7);
      });
      // a sonic ring leaves on each clash; the ring is hollow so it reads as a pulse, not a disc
      [0.16, 0.31].forEach((c, i) => {
        const k = ease.out(at01(s, c, c + 0.26));
        pose(rings[i], T, 0, 0.3 + 0.75 * k, bell(s, c, c + 0.03, c + 0.06, c + 0.28) * 0.9);
      });
      pose(flash, T, 0, 0.6 + 0.5 * bell(s, 0.14, 0.18, 0.18, 0.3) + 0.4 * bell(s, 0.3, 0.33, 0.33, 0.4), (bell(s, 0.14, 0.17, 0.18, 0.3) + bell(s, 0.3, 0.33, 0.33, 0.4)) * 0.9);
      if (!beat && s > 0.16) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(...shields, ...glows, ...rings, flash);
  });
};

// ---- blind: a dazzling white-yellow starburst flashes in front of the card with glare rays, then the card dims grey (normal 0.6 s) ----
const blind = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const burst = spr(L, "blind", "burst", 0, true);
    const burst2 = spr(L, "blind", "burst", 0, true);
    const streak = spr(L, "blind", "streak", 0, true);
    const streakV = spr(L, "blind", "streak", 0, true);
    const dim = spr(L, "blind", "dim", 0);
    const total = 0.6 + 0.07;
    let beat = false;
    void bits(L, "blind", T, 10, { item: "spark", cone: Math.PI * 2, speed: 150, life: 0.4, gravity: 0, delay: 0.1, radius: 8, size: 1.1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.14, 0.07); // hit-stop on the brightest point of the flash
      // the burst snaps open (ease-out), its rays turn a little; stays inside ~1.2 card widths, then the card dims grey and recovers
      const open = ease.out(at01(s, 0, 0.14));
      const fl = bell(s, 0, 0.05, 0.2, 0.4);
      pose(burst, shift(T, 0, 10), 0.5 * (1 - open), 0.55 + 0.65 * open, fl);
      pose(burst2, shift(T, 0, 10), 0.8 - 0.8 * open, 0.35 + 0.45 * open, fl * 0.8);
      pose(streak, shift(T, 0, 10), 0.4 * open, 1.0 + 0.5 * open, bell(s, 0, 0.07, 0.14, 0.34) * 0.9, 0.55);
      pose(streakV, shift(T, 0, 10), Math.PI / 2 + 0.4 * open, 0.9 + 0.4 * open, bell(s, 0, 0.07, 0.14, 0.34) * 0.8, 0.55);
      pose(dim, shift(T, 0, 6), 0, 1.0, bell(s, 0.2, 0.3, 0.44, 0.62) * 0.75);
      if (!beat && s > 0.14) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(burst, burst2, streak, streakV, dim);
  });
};

// ---- frost: a crystal snowflake blooms at the card centre, ice crawls outward, then frosts and glitters out (normal 0.7 s) ----
const frost = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const flake = spr(L, "frost", "flake", 0);
    const flakeGlow = spr(L, "frost", "flake", 0, true);
    const spread = spr(L, "frost", "spread", 0);
    const spread2 = spr(L, "frost", "spread", 0, true);
    const flare = spr(L, "frost", "flare", 0, true);
    const total = 0.7 + 0.07;
    let beat = false;
    void bits(L, "frost", T, 16, { item: "glint", cone: Math.PI * 2, speed: 90, life: 0.8, gravity: -20, delay: 0.3, radius: 50, size: 1.1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.2, 0.07); // hit-stop when the flake lands
      const bloom = ease.out(at01(s, 0, 0.2));
      const crawl = ease.out(at01(s, 0.1, 0.5));
      const fade = 1 - smooth(s, 0.5, 0.7);
      pose(flake, T, 0.35 * (1 - bloom), 0.2 + 1.05 * bloom + 0.1 * crawl, smooth(s, 0, 0.06) * fade, 1);
      pose(flakeGlow, T, 0, 0.3 + 1.0 * bloom, bell(s, 0.05, 0.2, 0.3, 0.5) * 0.6);
      // ice crawls outward over the card, wider than tall, then frosts (stays a beat) and fades
      pose(spread, T, 0, 0.25 + 0.95 * crawl, smooth(s, 0.1, 0.2) * fade * 0.95);
      pose(spread2, T, 0, 0.25 + 0.95 * crawl, smooth(s, 0.1, 0.22) * fade * 0.4);
      pose(flare, T, 0, 0.5 + 0.7 * bloom, bell(s, 0.0, 0.1, 0.16, 0.36));
      if (!beat && s > 0.2) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(flake, flakeGlow, spread, spread2, flare);
  });
};

// ---- stone-form: a cracked stone shell climbs from the feet over the card, golden light in the cracks (quick 0.5 s) ----
const stoneForm = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const shell = spr(L, "stone-form", "shell", 0);
    const glow = spr(L, "stone-form", "shell", 0, true);
    const dust = spr(L, "stone-form", "dust", 0);
    const flare = spr(L, "stone-form", "flare", 0, true);
    const foot = shift(T, 0, -62);
    const total = 0.5 + 0.04;
    let beat = false;
    void bits(L, "stone-form", foot, 12, { item: "chip", dir: Math.PI / 2, cone: 2.6, speed: 190, life: 0.5, gravity: 380, delay: 0.12, radius: 40, additive: false, size: 1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.22, 0.04); // hit-stop when the shell closes
      // the shell grows from the feet up (scaleY from the bottom edge), then the cracks flare gold and it fades
      const up = ease.out(at01(s, 0, 0.22));
      const sy = Math.max(0.08, up);
      const sx = 1.3;
      const ay = sy * 1.4; // taller than wide so the shell covers the whole card
      const a = smooth(s, 0, 0.05) * (1 - smooth(s, 0.38, 0.52));
      pose(shell, shift(foot, 0, (shell.h * sx * ay) / 2), 0, sx, a, ay);
      pose(glow, shift(foot, 0, (shell.h * sx * ay) / 2), 0, sx, bell(s, 0.2, 0.28, 0.3, 0.46) * 0.55, ay);
      pose(dust, shift(foot, 0, 10), 0, 0.8 + 0.8 * ease.out(at01(s, 0, 0.3)), bell(s, 0, 0.08, 0.14, 0.36) * 0.85);
      pose(flare, shift(T, 0, -6), 0, 0.6 + 0.9 * ease.out(at01(s, 0.2, 0.34)), bell(s, 0.2, 0.24, 0.26, 0.42));
      if (!beat && s > 0.22) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(shell, glow, dust, flare);
  });
};

// ---- undying: a cracked red heart forms at the card centre, a golden chain wraps it, two beats (quick 0.5 s) ----
const undying = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const heart = spr(L, "undying", "heart", 0);
    const heartGlow = spr(L, "undying", "heart", 0, true);
    const chains = [0, 1].map(() => spr(L, "undying", "chain", 0));
    const flare = spr(L, "undying", "flare", 0, true);
    const total = 0.5 + 0.04;
    let beat = false;
    void bits(L, "undying", T, 8, { item: "link", cone: Math.PI * 2, speed: 120, life: 0.5, gravity: 200, delay: 0.3, radius: 30, additive: false, size: 1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.2, 0.04); // hit-stop when the chain locks
      const form = ease.out(at01(s, 0, 0.14));
      // two heart beats at 0.2 and 0.34 s
      const pulse = bell(s, 0.16, 0.2, 0.2, 0.26) + bell(s, 0.3, 0.34, 0.34, 0.4);
      const fade = 1 - smooth(s, 0.38, 0.5);
      pose(heart, shift(T, 0, 6), 0, (0.5 + 0.7 * form) * (1 + 0.12 * pulse), smooth(s, 0, 0.06) * fade);
      pose(heartGlow, shift(T, 0, 6), 0, (0.6 + 0.8 * form) * (1 + 0.12 * pulse), (0.25 + 0.6 * pulse) * smooth(s, 0, 0.08) * fade);
      // the chain loop (an oval seen from the side) tilts both ways round the heart, spins in and tightens
      const wrap = ease.out(at01(s, 0.06, 0.2));
      chains.forEach((c, i) => {
        const side = i ? 1 : -1;
        pose(c, shift(T, 0, 6), side * (0.32 - 0.16 * wrap), (1.9 - 0.5 * wrap) * (1 - 0.1 * pulse), smooth(s, 0.05, 0.12) * fade * 0.97, 1);
      });
      pose(flare, shift(T, 0, 6), 0, 0.6 + 0.8 * pulse, pulse * 0.8 * fade);
      if (!beat && s > 0.2) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(heart, heartGlow, ...chains, flare);
  });
};

// ---- frenzy: a crimson flame aura erupts round the card edges and pulls in to two red eyes, settles to wisps (normal 0.6 s) ----
const frenzy = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const wreath = spr(L, "frenzy", "wreath", 0);
    const wreath2 = spr(L, "frenzy", "wreath", 0, true);
    const eyes = spr(L, "frenzy", "eyes", 0, true);
    const flare = spr(L, "frenzy", "flare", 0, true);
    const total = 0.6 + 0.07;
    let beat = false;
    void bits(L, "frenzy", T, 14, { item: "wisp", dir: Math.PI / 2, cone: 3.2, speed: 100, life: 0.7, gravity: -60, delay: 0.2, radius: 55, size: 1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.22, 0.07); // hit-stop when the flames reach the eyes
      // erupts wide at the card edges, then pulls inward to the eyes and flares, then thins to a settled aura
      const burst = ease.out(at01(s, 0, 0.12));
      const inward = ease.in(at01(s, 0.12, 0.26));
      const sc = (0.7 + 0.7 * burst) * (1 - 0.35 * inward) + 0.1 * bell(s, 0.3, 0.36, 0.4, 0.6);
      const a = smooth(s, 0, 0.06) * (1 - 0.5 * smooth(s, 0.5, 0.67));
      pose(wreath, shift(T, 0, 6), 0.03 * Math.sin(s * 22), sc, a * 0.95);
      pose(wreath2, shift(T, 0, 6), -0.03 * Math.sin(s * 22), sc * 1.03, a * 0.45);
      pose(eyes, shift(T, 0, 26), 0, 1.25 + 0.4 * bell(s, 0.18, 0.26, 0.26, 0.4), Math.min(1, bell(s, 0.14, 0.24, 0.5, 0.67) * 1.3));
      pose(flare, shift(T, 0, 26), 0, 0.6 + 0.8 * bell(s, 0.2, 0.25, 0.25, 0.4), bell(s, 0.2, 0.24, 0.26, 0.4) * 0.85);
      if (!beat && s > 0.22) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(wreath, wreath2, eyes, flare);
  });
};

// ---- haste: Lien Kich = ONE extra attack: two crossing green-yellow slash arcs on the card, hit-stop each (normal 0.5 s) ----
const haste = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const arcs = [0, 1].map(() => spr(L, "haste", "arc", 0, true));
    const cores = [0, 1].map(() => spr(L, "haste", "arc", 0, true));
    const flares = [0, 1].map(() => spr(L, "haste", "flare", 0, true));
    const total = 0.5 + 0.1;
    let beat = false;
    [0.14, 0.34].forEach((c) => void bits(L, "haste", shift(T, 0, 6), 8, { item: "spark", cone: Math.PI * 2, speed: 200, life: 0.3, gravity: 0, delay: c, radius: 14, size: 1.2 }));
    await over(L, total, (t) => {
      const s = hs(hs(t * total, 0.14, 0.05), 0.34, 0.05); // hit-stop on each cut
      [0.06, 0.26].forEach((c, i) => {
        // slash i: the arc sweeps across the card along its diagonal (ease-out) while it widens, then fades
        const k = ease.out(at01(s, c, c + 0.1));
        const side = i ? -1 : 1;
        const ang = side * 0.62;
        const q = shift(T, -side * 0 + (k - 0.5) * 70 * side, 6 + (0.5 - k) * 46);
        const a = smooth(s, c, c + 0.025) * (1 - smooth(s, c + 0.16, c + 0.3));
        pose(arcs[i], q, ang, 1.35 + 0.35 * k, a, i ? -1.3 : 1.3);
        pose(cores[i], q, ang, 1.4 + 0.35 * k, a * 0.5, i ? -1.3 : 1.3);
        pose(flares[i], shift(T, 0, 6), 0, 0.6 + 0.8 * bell(s, c + 0.08, c + 0.12, c + 0.12, c + 0.24), bell(s, c + 0.08, c + 0.11, c + 0.12, c + 0.24) * 0.9);
      });
      if (!beat && s > 0.14) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(...arcs, ...cores, ...flares);
  });
};

// ---- holy-light: a white-gold pillar falls onto every ally card, 0.08 s apart, and leaves a golden dome (normal 0.8 s) ----
const holyLight = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const pillar = spr(L, "holy-light", "pillar", 0, true);
    const dome = spr(L, "holy-light", "dome", 0, true);
    const dome2 = spr(L, "holy-light", "dome", 0, true);
    const flare = spr(L, "holy-light", "flare", 0, true);
    const total = 0.8 + 0.07;
    let beat = false;
    const d = ti * 0.08;
    void bits(L, "holy-light", shift(T, 0, 10), 10, { item: "mote", dir: Math.PI / 2, cone: 2.6, speed: 90, life: 0.6, gravity: -30, delay: 0.26 + d, radius: 36, size: 1.2 });
    await over(L, total, (t) => {
      const s0 = hs(t * total - d, 0.26, 0.07); // staggered start, hit-stop when the pillar lands
      const s = t * total < d ? 0 : s0;
      const fall = ease.in(at01(s, 0, 0.26));
      const sy = 2.2; // the painted pillar is ~3.4 cards tall: it stands above the card and the top fades out of the screen
      const top = pillar.h * sy;
      pose(pillar, shift(T, 0, top / 2 + 6 + lerp(120, 0, fall)), 0, 1.5 - 0.5 * smooth(s, 0.3, 0.5), smooth(s, 0, 0.1) * (1 - smooth(s, 0.34, 0.54)), sy / 1.5 * (1 + 0 * fall));
      const grow = ease.out(at01(s, 0.26, 0.42));
      const da = smooth(s, 0.26, 0.34) * (1 - smooth(s, 0.52, 0.72));
      pose(dome, shift(T, 0, 14 + (dome.h * 0.9) / 2 * 0.6), 0, 0.55 + 0.5 * grow, Math.min(1, da * 1.15), (0.55 + 0.5 * grow) * 0.9);
      pose(dome2, shift(T, 0, 14 + (dome.h * 0.9) / 2 * 0.6), 0, 0.6 + 0.5 * grow, da * 0.75, (0.6 + 0.5 * grow) * 0.9);
      pose(flare, shift(T, 0, 12), 0, 0.5 + 0.8 * bell(s, 0.24, 0.3, 0.3, 0.5), bell(s, 0.24, 0.28, 0.3, 0.5) * 0.9);
      if (!beat && s > 0.26) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(pillar, dome, dome2, flare);
  });
};

/** True when the caster stands in the bottom row (the viewer's side): the hand anchor sits low. */
const bottomOf = (ctx: VfxCtx): boolean => ctx.anchors.handAlly.y < 0;

// ---- mana-spring: a blue fountain rises into our own mana bar and splashes (normal 0.7 s) ----
const manaSpring = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  // our team's mana bar (screens/match.ts: x 310 for the viewer, -370 for the opponent, y 457), the fountain stands just under it
  const bar: Pt = { x: bottomOf(ctx) ? 310 : -370, y: 457 };
  const jet = spr(L, "mana-spring", "jet", 0, true);
  const jet2 = spr(L, "mana-spring", "jet", 0, true);
  const ripple = spr(L, "mana-spring", "ripple", 0, true);
  const flare = spr(L, "mana-spring", "flare", 0, true);
  const total = 0.7 + 0.07;
  const sc = 1.0;
  const base: Pt = shift(bar, 0, -jet.h * sc - 8);
  void bits(L, "mana-spring", shift(bar, 0, -10), 12, { item: "drop", dir: -Math.PI / 2, cone: 3, speed: 150, life: 0.5, gravity: 220, delay: 0.3, radius: 24, size: 1.2 });
  let beat = false;
  await over(L, total, (t) => {
    const s = hs(t * total, 0.32, 0.07); // hit-stop when the water meets the bar
    const rise = ease.out(at01(s, 0.04, 0.32));
    const a = smooth(s, 0.04, 0.12) * (1 - smooth(s, 0.5, 0.7));
    pose(jet, shift(base, 0, (jet.h * sc * rise) / 2), 0, sc, a, sc * Math.max(0.05, rise) / sc);
    pose(jet2, shift(base, 0, (jet.h * sc * rise) / 2), 0, sc * 1.05, a * 0.4, sc * Math.max(0.05, rise) / sc);
    pose(ripple, shift(base, 0, 2), 0, 0.5 + 0.7 * ease.out(at01(s, 0, 0.5)), bell(s, 0.02, 0.14, 0.4, 0.7) * 0.9, 0.6 + 0.2 * ease.out(at01(s, 0, 0.5)));
    pose(flare, shift(bar, 0, -8), 0, 0.5 + 1.0 * bell(s, 0.3, 0.36, 0.36, 0.55), bell(s, 0.3, 0.34, 0.36, 0.55) * 0.95);
    if (!beat && s > 0.32) {
      beat = true;
      ctx.onBeat?.(0);
    }
  });
  drop(jet, jet2, ripple, flare);
};

// ---- foresight: three pale-gold cards fan up from our deck round a prophecy orb, two slide back, one rises out (normal 0.7 s) ----
const foresight = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const dirY = bottomOf(ctx) ? 1 : -1;
  const deck: Pt = { x: 560, y: bottomOf(ctx) ? -230 : 320 }; // screens/match.ts: PILE_X, our deck pile
  const cards = [0, 1, 2].map(() => spr(L, "foresight", "card", 0, true));
  const cardsBody = [0, 1, 2].map(() => spr(L, "foresight", "card", 0));
  const orb = spr(L, "foresight", "orb", 0, true);
  const flare = spr(L, "foresight", "flare", 0, true);
  const swirl = spr(L, "foresight", "swirl", 0, true);
  const total = 0.7 + 0.07;
  const centre: Pt = shift(deck, -70, dirY * 150);
  void bits(L, "foresight", centre, 12, { item: "spark", cone: Math.PI * 2, speed: 80, life: 0.6, gravity: -20, delay: 0.2, radius: 50, size: 1.1 });
  let beat = false;
  await over(L, total, (t) => {
    const s = hs(t * total, 0.3, 0.07); // hit-stop when the fan is open
    const up = ease.out(at01(s, 0, 0.3));
    pose(swirl, centre, 0, (0.4 + 0.5 * up) * (1 + 0.02 * Math.sin(s * 14)), bell(s, 0.02, 0.2, 0.5, 0.7) * 0.85, 0.5 + 0.3 * up);
    pose(orb, shift(centre, 0, -6), 0, 0.5 + 0.6 * up, smooth(s, 0.05, 0.2) * (1 - smooth(s, 0.52, 0.7)));
    pose(flare, centre, 0, 0.6 + 0.9 * bell(s, 0.24, 0.32, 0.32, 0.5), bell(s, 0.24, 0.3, 0.32, 0.5) * 0.9);
    cards.forEach((c, i) => {
      // card i leaves the deck and fans to angle (i-1)*0.4 round the orb; cards 0 and 2 slide back to the deck, card 1 rises out
      const fan = (i - 1) * 0.42;
      const k = ease.out(at01(s, 0.02 + i * 0.03, 0.3));
      const back = ease.in(at01(s, 0.4, 0.62));
      const out = ease.out(at01(s, 0.4, 0.66));
      const home = shift(centre, (i - 1) * 84, dirY * (20 + 8 * (i === 1 ? 1 : 0)));
      let pos: Pt = { x: lerp(deck.x, home.x, k), y: lerp(deck.y, home.y, k) };
      let a = smooth(s, 0.02, 0.1);
      if (i === 1) {
        pos = shift(pos, 0, dirY * 90 * out);
        a *= 1 - smooth(s, 0.58, 0.7);
      } else {
        pos = { x: lerp(pos.x, deck.x, back), y: lerp(pos.y, deck.y, back) };
        a *= 1 - smooth(s, 0.56, 0.66);
      }
      const sc = 0.45 + 0.4 * k;
      pose(cardsBody[i], pos, fan * k, sc, a * 0.7);
      pose(c, pos, fan * k, sc * 1.02, a * 0.6);
    });
    if (!beat && s > 0.3) {
      beat = true;
      ctx.onBeat?.(0);
    }
  });
  drop(...cards, ...cardsBody, orb, flare, swirl);
};

// ---- switcheroo: two bent orange arrows reverse between the two target cards, ghost cards slide across (normal 0.7 s) ----
const switcheroo = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const ts = targetsOf(ctx);
  const A = ts[0];
  const B = ts[1] ?? shift(A, 170, 0);
  const ang = angleOf(A, B);
  const len = dist(A, B);
  const arrows = [0, 1].map(() => spr(L, "switcheroo", "arrow", 0, true));
  const glows = [0, 1].map(() => spr(L, "switcheroo", "arrow", 0, true));
  const ghosts = [0, 1].map(() => [0, 1, 2].map(() => spr(L, "switcheroo", "ghost", 0, true)));
  const flares = [A, B].map(() => spr(L, "switcheroo", "flare", 0, true));
  const total = 0.7 + 0.07;
  let beat = false;
  [A, B].forEach((p) => void bits(L, "switcheroo", p, 8, { item: "spark", cone: Math.PI * 2, speed: 170, life: 0.35, gravity: 0, delay: 0.34, radius: 10, size: 1.2 }));
  await over(L, total, (t) => {
    const s = hs(t * total, 0.34, 0.07); // hit-stop when the cards meet in the middle
    const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    // the arrows are painted as an arc bulging up with the head on the right: arrow 0 runs A->B bulging to one side, arrow 1 B->A bulging to the other
    const sx = Math.max(0.3, len / (arrows[0].w * 0.9));
    [0, 1].forEach((i) => {
      const k = ease.out(at01(s, 0.04, 0.3));
      const a = smooth(s, 0.04, 0.12) * (1 - smooth(s, 0.46, 0.64));
      const rot = ang + (i ? Math.PI : 0);
      const place = shift(mid, -Math.sin(ang) * (i ? -1 : 1) * 26, Math.cos(ang) * (i ? -1 : 1) * 26);
      // the arrow stretches out from its start as it draws: scale-x grows from the tail side
      pose(arrows[i], place, rot, sx * (0.35 + 0.65 * k), a, i ? sx * 0.9 : -sx * 0.9);
      pose(glows[i], place, rot, sx * (0.35 + 0.65 * k), a * 0.4, i ? sx : -sx);
      ghosts[i].forEach((g, j) => {
        const from = i ? B : A;
        const to = i ? A : B;
        const kk = clamp(ease.in(at01(s, 0.1, 0.34)) - 0.12 * j, 0, 1);
        const q = { x: lerp(from.x, to.x, kk), y: lerp(from.y, to.y, kk) + 26 * Math.sin(kk * Math.PI) * (i ? -1 : 1) };
        pose(g, q, 0, 1.55 - 0.08 * j, (0.7 - 0.2 * j) * smooth(s, 0.08, 0.14) * (1 - smooth(s, 0.34, 0.5)) * (kk > 0.01 && kk < 0.99 ? 1 : 0.25));
      });
    });
    flares.forEach((f, i) => pose(f, i ? B : A, 0, 0.6 + 0.8 * bell(s, 0.3, 0.36, 0.36, 0.56), bell(s, 0.3, 0.35, 0.36, 0.56) * 0.9));
    if (!beat && s > 0.34) {
      beat = true;
      ts.forEach((_, i) => ctx.onBeat?.(i));
    }
  });
  drop(...arrows, ...glows, ...ghosts.flat(), ...flares);
};

// ---- sacrifice: our token cracks and crumbles to violet sand, two gold cards rise from our deck (normal 0.8 s) ----
const sacrifice = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const T = targetsOf(ctx)[0];
  const dirY = bottomOf(ctx) ? 1 : -1;
  const deck: Pt = { x: 560, y: bottomOf(ctx) ? -230 : 320 };
  const token = spr(L, "sacrifice", "token", 0);
  const sand = spr(L, "sacrifice", "sand", 0, true);
  const flare = spr(L, "sacrifice", "flare", 0, true);
  const cards = [0, 1].map(() => spr(L, "sacrifice", "card", 0, true));
  const total = 0.8 + 0.07;
  void bits(L, "sacrifice", T, 16, { item: "grain", cone: Math.PI * 2, speed: 150, life: 0.6, gravity: 160, delay: 0.1, radius: 24, size: 1.3 });
  let beat = false;
  await over(L, total, (t) => {
    const s = hs(t * total, 0.3, 0.07); // hit-stop when the token bursts
    const shake = Math.sin(s * 90) * 5 * (1 - smooth(s, 0.18, 0.3)) * smooth(s, 0, 0.06);
    const crumble = smooth(s, 0.28, 0.42);
    pose(token, shift(T, shake, -crumble * 18), 0.08 * shake, 1.5 * (1 - 0.5 * crumble), smooth(s, 0, 0.04) * (1 - crumble));
    pose(sand, shift(T, 0, -20 + 10 * crumble), 0, 0.6 + 0.8 * ease.out(at01(s, 0.28, 0.5)), bell(s, 0.28, 0.34, 0.42, 0.66) * 0.95, 0.7);
    pose(flare, shift(T, 0, 10), 0, 0.6 + 1.0 * bell(s, 0.26, 0.32, 0.32, 0.5), bell(s, 0.26, 0.3, 0.32, 0.5) * 0.9);
    cards.forEach((c, i) => {
      const k = ease.out(at01(s, 0.4 + i * 0.06, 0.78));
      const side = i === 0 ? -1 : 1;
      const pos: Pt = { x: deck.x + side * 40 * k - 20, y: deck.y + dirY * (30 + 150 * k) };
      pose(c, pos, side * 0.15 * k, 0.5 + 0.25 * k, smooth(s, 0.4 + i * 0.06, 0.5) * (1 - smooth(s, 0.68, 0.8)) * 0.95);
    });
    if (!beat && s > 0.3) {
      beat = true;
      ctx.onBeat?.(0);
    }
  });
  drop(token, sand, flare, ...cards);
};

// ---- spike-trap: steel spikes burst up under the attacker card (quick 0.4 s) ----
const spikeTrap = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const ring = spr(L, "spike-trap", "ring", 0, true);
    const spikes = spr(L, "spike-trap", "spikes", 0);
    const flare = spr(L, "spike-trap", "flare", 0, true);
    const flare2 = spr(L, "spike-trap", "flare", 0, true);
    const foot = shift(T, 0, -50);
    const total = 0.4 + 0.05;
    let beat = false;
    void bits(L, "spike-trap", foot, 8, { item: "shard", dir: Math.PI / 2, cone: 2.4, speed: 260, life: 0.4, gravity: 600, delay: 0.02, radius: 40, additive: false, size: 1.1 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.1, 0.05); // hit-stop when the spikes snap up
      const up = ease.out(at01(s, 0, 0.1));
      const sink = smooth(s, 0.24, 0.38);
      const sy = Math.max(0.05, up * (1 - 0.6 * sink)) * 1.0;
      const a = smooth(s, 0, 0.03) * (1 - smooth(s, 0.26, 0.38));
      pose(spikes, shift(foot, 0, (spikes.h * sy) / 2), 0, 1.0, a, sy);
      pose(ring, shift(foot, 0, 2), 0, 0.5 + 0.8 * ease.out(at01(s, 0, 0.2)), bell(s, 0, 0.04, 0.08, 0.28) * 0.9, 0.5);
      pose(flare, shift(foot, 0, 40), 0, 0.5 + 0.8 * bell(s, 0.06, 0.12, 0.12, 0.24), bell(s, 0.05, 0.1, 0.12, 0.26));
      pose(flare2, shift(foot, 0, 70), 0, 0.4 + 0.6 * bell(s, 0.08, 0.12, 0.12, 0.22), bell(s, 0.08, 0.11, 0.12, 0.22) * 0.7);
      if (!beat && s > 0.1) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(ring, spikes, flare, flare2);
  });
};

// ---- net-trap: a glowing rope net with violet shine drops on the attacker card and tightens (quick 0.45 s) ----
const netTrap = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  await each(ctx, async (T, ti) => {
    const streak = spr(L, "net-trap", "streak", 0, true);
    const net = spr(L, "net-trap", "net", 0);
    const glow = spr(L, "net-trap", "netglow", 0, true);
    const glow2 = spr(L, "net-trap", "netglow", 0, true);
    const flare = spr(L, "net-trap", "flare", 0, true);
    const total = 0.45 + 0.05;
    let beat = false;
    void bits(L, "net-trap", T, 8, { item: "spark", cone: Math.PI * 2, speed: 110, life: 0.4, delay: 0.14, radius: 40, size: 1.2 });
    await over(L, total, (t) => {
      const s = hs(t * total, 0.16, 0.05); // hit-stop when the net lands
      const fall = ease.in(at01(s, 0, 0.16));
      const tight = ease.out(at01(s, 0.16, 0.3));
      const sc = lerp(1.7, 1.3, fall) - 0.3 * tight;
      const pos = shift(T, 0, lerp(260, 0, fall));
      const a = smooth(s, 0, 0.05) * (1 - smooth(s, 0.34, 0.45));
      pose(streak, shift(T, 0, 120), 0, 1.4, smooth(s, 0, 0.05) * (1 - smooth(s, 0.14, 0.26)) * 0.85, 1.3);
      pose(net, pos, 0, sc, a, 0.85);
      pose(glow, pos, 0, sc * 1.02, a * (0.35 + 0.15 * Math.sin(s * 40)), 0.85);
      pose(glow2, pos, 0, sc * 1.12, a * 0.5 * bell(s, 0.14, 0.2, 0.26, 0.4), 0.85);
      pose(flare, shift(T, 0, 6), 0, 0.5 + 0.9 * bell(s, 0.14, 0.18, 0.18, 0.34), bell(s, 0.14, 0.17, 0.18, 0.34) * 0.9);
      if (!beat && s > 0.16) {
        beat = true;
        ctx.onBeat?.(ti);
      }
    });
    drop(streak, net, glow, glow2, flare);
  });
};

// ---- sanctuary: a gentle green-gold dome pulses over every ally at cast (normal 0.7 s) ----
const sanctuary = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const ts = targetsOf(ctx);
  const xs = ts.map((p) => p.x);
  const mid: Pt = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: ts.reduce((a, p) => a + p.y, 0) / ts.length };
  const span = Math.max(...xs) - Math.min(...xs) + 250;
  const dome = spr(L, "sanctuary", "dome", 0, true);
  const dome2 = spr(L, "sanctuary", "dome", 0, true);
  const ring = spr(L, "sanctuary", "ring", 0, true);
  const flares = ts.map(() => spr(L, "sanctuary", "flare", 0, true));
  const total = 0.7 + 0.07;
  void bits(L, "sanctuary", mid, 14, { item: "petal", dir: Math.PI / 2, cone: 3.2, speed: 70, life: 0.8, gravity: -10, delay: 0.3, radius: span / 2.2, size: 1.1 });
  let beat = false;
  await over(L, total, (t) => {
    const s = hs(t * total, 0.3, 0.07); // hit-stop at the full pulse
    const grow = ease.out(at01(s, 0, 0.3));
    const k = span / dome.w;
    const a = smooth(s, 0, 0.12) * (1 - smooth(s, 0.5, 0.8));
    pose(dome, shift(mid, 0, -30 + dome.h * k * 0.3), 0, k * (0.6 + 0.4 * grow), a * 0.9, 0.9);
    pose(dome2, shift(mid, 0, -30 + dome.h * k * 0.3), 0, k * (0.55 + 0.55 * grow), a * 0.35 * bell(s, 0.2, 0.3, 0.3, 0.6), 0.9);
    pose(ring, shift(mid, 0, -20), 0, (span / ring.w) * (0.5 + 0.6 * grow), bell(s, 0.02, 0.15, 0.34, 0.7) * 0.85, 0.55);
    ts.forEach((p, i) => pose(flares[i], shift(p, 0, 6), 0, 0.5 + 0.8 * bell(s, 0.2, 0.3, 0.3, 0.5), bell(s, 0.2, 0.28, 0.3, 0.52) * 0.9));
    if (!beat && s > 0.3) {
      beat = true;
      ts.forEach((_, i) => ctx.onBeat?.(i));
    }
  });
  drop(dome, dome2, ring, ...flares);
};

// ---- blood-moon: a huge red moon rises above the enemy row, red light washes down on every enemy (normal 1.0 s) ----
const bloodMoon = async (ctx: VfxCtx): Promise<void> => {
  ensure();
  const L: Layer = ctx.layer;
  const ts = targetsOf(ctx);
  const xs = ts.map((p) => p.x);
  const mid: Pt = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: ts.reduce((a, p) => a + p.y, 0) / ts.length };
  const out = (ctx.rows.ally[2]?.y ?? 0) < mid.y ? 1 : -1; // away from our row: the moon hangs behind the enemy row
  const span = Math.max(...xs) - Math.min(...xs) + 260;
  const moon = spr(L, "blood-moon", "moon", 0);
  const halo = spr(L, "blood-moon", "moon", 0, true);
  const rays = spr(L, "blood-moon", "rays", 0, true);
  const mist = spr(L, "blood-moon", "mist", 0, true);
  const flares = ts.map(() => spr(L, "blood-moon", "flare", 0, true));
  const total = 1.0 + 0.07;
  void bits(L, "blood-moon", mid, 16, { item: "ember", dir: -Math.PI / 2 * out, cone: 2.6, speed: 80, life: 0.7, gravity: 0, delay: 0.5, radius: span / 2.2, size: 1.2 });
  let beat = false;
  await over(L, total, (t) => {
    const s = hs(t * total, 0.5, 0.07); // hit-stop when the red wash lands
    const rise = ease.out(at01(s, 0, 0.5));
    const my = mid.y + out * (200 + 40 * rise - 90 * (1 - rise));
    const a = smooth(s, 0, 0.2) * (1 - smooth(s, 0.74, 1.0));
    const msc = 2.0 + 0.5 * rise;
    pose(moon, { x: mid.x, y: my }, 0, msc, a);
    pose(halo, { x: mid.x, y: my }, 0, msc * 1.25, a * 0.5, 1);
    const wash = bell(s, 0.44, 0.52, 0.6, 0.86);
    pose(rays, { x: mid.x, y: lerp(my, mid.y, 0.5) }, out > 0 ? Math.PI : 0, (span * 1.1) / rays.w, wash * 0.9, (Math.abs(my - mid.y) * 1.6) / ((span * 1.1) / rays.w * rays.h));
    pose(mist, shift(mid, 0, -20), 0, (span / mist.w) * (0.8 + 0.3 * ease.out(at01(s, 0.3, 0.8))), bell(s, 0.3, 0.5, 0.62, 0.95) * 0.7, 0.5);
    ts.forEach((p, i) => pose(flares[i], shift(p, 0, 6), 0, 0.6 + 1.0 * bell(s, 0.46, 0.54, 0.54, 0.74), bell(s, 0.46, 0.52, 0.54, 0.76) * 0.95));
    if (!beat && s > 0.5) {
      beat = true;
      ts.forEach((_, i) => ctx.onBeat?.(i));
    }
  });
  drop(moon, halo, rays, mist, ...flares);
};

registerSkillVfx("spell_heal", heal, "Hồi Máu");
registerSkillVfx("spell_flash", flash, "Tốc Biến");
registerSkillVfx("spell_ignite", ignite, "Thiêu Đốt");
registerSkillVfx("spell_exhaust", exhaust, "Kiệt Sức");
registerSkillVfx("spell_barrier", barrier, "Lá Chắn");
registerSkillVfx("spell_cleanse", cleanse, "Thanh Tẩy");
registerSkillVfx("spell_smite", smite, "Trừng Phạt");
registerSkillVfx("spell_teleport", teleport, "Hồi Sinh");
registerSkillVfx("spell_stealth", stealth, "Tàng Hình");
registerSkillVfx("spell_shroud", shroud, "Ẩn Thân");
registerSkillVfx("spell_true-sight", trueSight, "Mắt Thần");
registerSkillVfx("spell_counterspell", counterspell, "Phá Phép");
registerSkillVfx("spell_silence", silence, "Câm Lặng");
registerSkillVfx("spell_root", root, "Xích Chân");
registerSkillVfx("spell_taunt", taunt, "Khiêu Khích");
registerSkillVfx("spell_blind", blind, "Mù Lòa");
registerSkillVfx("spell_frost", frost, "Băng Giá");
registerSkillVfx("spell_stone-form", stoneForm, "Hóa Đá");
registerSkillVfx("spell_undying", undying, "Bất Khuất");
registerSkillVfx("spell_frenzy", frenzy, "Cuồng Nộ");
registerSkillVfx("spell_haste", haste, "Liên Kích");
registerSkillVfx("spell_holy-light", holyLight, "Thánh Quang");
registerSkillVfx("spell_mana-spring", manaSpring, "Suối Mana");
registerSkillVfx("spell_foresight", foresight, "Tiên Tri");
registerSkillVfx("spell_switcheroo", switcheroo, "Đánh Tráo");
registerSkillVfx("spell_sacrifice", sacrifice, "Hiến Tế");
registerSkillVfx("spell_spike-trap", spikeTrap, "Phản Gai");
registerSkillVfx("spell_net-trap", netTrap, "Lưới Bắt");
registerSkillVfx("spell_sanctuary", sanctuary, "Thánh Địa");
registerSkillVfx("spell_blood-moon", bloodMoon, "Trăng Máu");
