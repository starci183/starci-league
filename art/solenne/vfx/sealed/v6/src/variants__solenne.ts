// Variant "solenne" (painted-only, 2026-12-05): every image comes from resources/vfx/solenne/<skill>-<n>-spritesheet (art/solenne/vfx:
// mockups fx-*.png on the real board, layers separated from them, Blender-locked solids for the sword and the shield, kit rows for the
// small bits). Code only MOVES, SCALES, ROTATES, FADES and REPEATS the painted pieces: no Graphics drawing.
// Solenne is a melee tank: every strike is painted AT the target card (nothing crosses the river from her card). Three beats each:
// short anticipation, a bright HIT (hit-stop + jolt of the target card), a soft fade; nothing stays on the board.
// Positions always come from the CURRENT card of the unit (centreOf at the moment the piece plays), never a cached slot.
// Keys: basic, P, Q, E, R (P = reaction "solenne.p", plays once per action). Not the default variant (heroes/solenne.ts stays as is).
import { basicKey, registerSkillVfx, skillKey } from "../registry";
import { defineReactions } from "../reactions";
import type { Hop, Pt, VfxCtx } from "../types";
import { defineVariant } from "./index";
import { dist, drop, ease, lerp, makeKit, over, pose, shift, smooth, wait } from "./sheetkit";

const KIT = makeKit("vfx/solenne", ["basic", "p", "q", "e", "r"]);
const { spr, centreOf, jolt, strip, bits, hopsOf, W } = KIT;

/** The board frame (match.ts: board image 1050 x 700 at BOARD_X -33, BOARD_Y 35). It is NOT centred at x 0: pieces slide inside it. */
const BOARD = { x0: -558, x1: 492, y0: -315, y1: 385 };
// ---- impact framework (look.md, owner lock 2026-12-05): the HIT is sized by its KIND, measured on the hit frame in card widths W ----
// Solenne: basic + E = Pierce (tip 0.5 W + one afterimage ~0.6 W, flash 0.7 W, hit-stop 3 frames, life 0.3 s); P = Magic burst (1.0 W, 4 frames, 0.45 s);
// Q = On self (1.1 W, no hit-stop, 0.5 s); R = row of light = Magic burst per card, the chosen card +15% (1.15 W), life 0.9 s.
/** Visible share (alpha > 25%) of each piece's width, measured on the cut images: the size counts what you see, not the soft rim. */
const VIS: Record<string, number> = {
  "b-flash": 0.92, "b-smear": 0.97, "b-star": 0.96, "e-flash": 0.93, "e-parry": 0.91, "q-shield": 0.84, "q-burst": 0.91,
  "r-crown": 0.97, "r-side": 0.9, "r-beam": 0.92, "r-flash": 0.99, "p-burst": 0.9,
};
/** Scale that makes `name` (a piece of true width `w` design units) show `want` card widths wide. */
const wide = (name: string, w: number, want: number): number => (want * W) / Math.max(1, (VIS[name] ?? 1) * w);
/** Hit-stop frames at 60 fps (look.md). */
const FRAMES = (n: number): number => n / 60;
/** The sword tips: where the point sits in the box (fractions from the top-left) and the blade length as a share of the box height. */
const TIP: Record<string, { fx: number; fy: number; len: number }> = {
  "b-tip": { fx: 0.178, fy: 0.847, len: 0.652 },
  "e-tip": { fx: 0.467, fy: 0.84, len: 0.75 },
};

const mixPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
/** A piece that is not a hit on a target (heal / shield / status hops) never gets an offensive impact. */
const damageHops = (ctx: VfxCtx): { h: Hop; i: number }[] =>
  hopsOf(ctx).map((h, i) => ({ h, i })).filter(({ h }) => h.kind === "damage");

// ---- a prop carries the hero's energy: the painted solid + its additive aura, same pose, with afterimages ----

interface Pose {
  p: Pt;
  rot: number;
}

/** A solid prop + its aura drawn at the SAME pose (the aura is additive and brightens by `flare`), with fading copies of both behind it. */
const carry = (layer: Layer, skill: string, solid: string, aura: string, path: (u: number) => Pose, ghosts: number, flip = 1) => {
  const gs = Array.from({ length: ghosts }, () => ({ s: spr(layer, skill, solid), a: spr(layer, skill, aura) }));
  const main = spr(layer, skill, solid);
  const glow = spr(layer, skill, aura);
  return {
    /** u = place along the path; a = overall alpha; speed 0..1 = how wide the ghosts are spaced; flare = aura strength (1 = normal, >1 at contact). */
    set: (u: number, a: number, speed: number, scale = 1, flare = 1): void => {
      gs.forEach((g, i) => {
        const uu = Math.max(0, u - (0.012 + 0.1 * speed) * (i + 1));
        const q = path(uu);
        const ga = a * (0.1 + 0.32 * speed) * 0.7 ** i * smooth(uu, -0.001, 0.04);
        pose(g.s, q.p, q.rot, flip * scale * (1 - 0.04 * (i + 1)), ga, scale * (1 - 0.04 * (i + 1)));
        pose(g.a, q.p, q.rot, flip * scale * (1 - 0.04 * (i + 1)), ga, scale * (1 - 0.04 * (i + 1)));
      });
      const q = path(u);
      pose(main, q.p, q.rot, flip * scale, a, scale);
      pose(glow, q.p, q.rot, flip * scale, Math.min(1, a * 0.75 * flare), scale);
    },
    done: (): void => gs.forEach((g) => drop(g.s, g.a)),
    drop: (): void => drop(main, glow),
    main,
  };
};
type Layer = VfxCtx["layer"];

// ---- basic: the sword swings down-left into the target card, a star flash at contact ----

const slash = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  const layer = ctx.layer;
  const tgt = centreOf(ctx, h.to);
  // Pierce: only the sword TIP (0.6 W long) comes in on the smear's arc from the upper right (mirrored near the right board edge)
  // and its point lands on the target card CENTRE; a 0.7 W star flash there; short smear behind the tip; life 0.3 s
  const sg = tgt.x + 0.8 * W > BOARD.x1 ? -1 : 1;
  const probe = spr(layer, "basic", "b-tip");
  const k = (0.5 * W) / Math.max(1, TIP["b-tip"].len * probe.h);
  const tipOff = { x: sg * (TIP["b-tip"].fx - 0.5) * probe.w * k, y: (0.5 - TIP["b-tip"].fy) * probe.h * k };
  drop(probe);
  // the point travels from 0.55 W up-right of the centre to the centre; the piece centre = point - its offset in the box
  const from = shift(tgt, sg * 0.55 * W, 0.55 * W);
  const at = (u: number): Pt => ({ x: lerp(from.x, tgt.x, u) - tipOff.x, y: lerp(from.y, tgt.y, u) - tipOff.y });
  const smearAt = shift(tgt, sg * 0.18 * W, 0.12 * W);
  const flash = spr(layer, "basic", "b-flash");
  const kf = wide("b-flash", flash.w, 0.7);
  const smear = spr(layer, "basic", "b-smear");
  const ks = wide("b-smear", smear.w, 0.7);
  const tip = carry(layer, "basic", "b-tip", "b-tipaura", (u) => ({ p: at(u), rot: 0 }), 1, sg);
  // anticipation 0.08 s: the tip appears and pulls back a hair
  await over(layer, 0.08, (t) => tip.set(-0.08 * ease.out(t), ease.out(t), 0, k));
  // the thrust 0.1 s: accelerates in, the smear trails it (low opacity, secondary)
  await over(layer, 0.1, (t) => {
    tip.set(-0.08 + 1.08 * ease.in(t), 1, t, k, 0.8 + 0.5 * t);
    pose(smear, smearAt, sg * 0.75, sg * ks, 0.5 * smooth(t, 0.2, 1), ks * 0.8);
  });
  // HIT: 0.7 W flash at the centre (peak at once), hit-stop 3 frames, small jolt, sparks
  const hotF = spr(layer, "basic", "b-flash");
  pose(flash, tgt, 0, kf, 1);
  pose(hotF, tgt, 0, kf * 0.7, 1);
  void strip(layer, "basic", "b-star", tgt, { secs: 0.25, scale: wide("b-star", 0.9 * W, 0.6) * 0.9, hot: 0.25 });
  jolt(layer, tgt, 7, sg > 0 ? -Math.PI * 0.75 : -Math.PI * 0.25, 0.18);
  void bits(layer, "basic", tgt, 6, { item: "b-sparks", speed: 120, life: 0.3, gravity: 200, radius: 4, size: 0.7 });
  tip.set(1, 1, 0, k, 1.5);
  ctx.onBeat?.(i);
  await wait(layer, FRAMES(3));
  // quick fade: the hit is gone 0.3 s after contact
  await over(layer, 0.25, (t) => {
    const f = 1 - ease.out(t);
    tip.set(1 + 0.02 * t, f, 0, k, 1.5 - 0.8 * t);
    pose(smear, smearAt, sg * 0.75, sg * ks, f * 0.45, ks * 0.8);
    pose(flash, tgt, 0, kf * (1 + 0.1 * t), f);
    pose(hotF, tgt, 0, kf * 0.7, f * f);
  });
  tip.done();
  tip.drop();
  drop(smear, flash, hotF);
};

const basic = async (ctx: VfxCtx): Promise<void> => {
  for (const { h, i } of damageHops(ctx)) await slash(ctx, h, i);
};

// ---- Q: the sun shield rams up from under the target card, the sunburst flares BEHIND it ----

const bash = async (ctx: VfxCtx, h: Hop, i: number): Promise<void> => {
  const layer = ctx.layer;
  const tgt = centreOf(ctx, h.to);
  // On self kind (impact framework): the sun shield (0.8 W) rams up onto the card it bashes, the sunburst behind it hugs the card at
  // 1.1 W; no hit-stop; the hit is gone 0.5 s after contact
  const burst = spr(layer, "q", "q-burst");
  const kb = wide("q-burst", burst.w, 1.25); // soft rim: 1.25 nominal measures ~1.1-1.2 W lit (with its sparks) on the board
  const probe = spr(layer, "q", "q-shield");
  const kq = wide("q-shield", probe.w, 0.8);
  drop(probe);
  const rest = shift(tgt, 0, -0.05 * W);
  const low = shift(rest, 0, -0.5 * W);
  // depth order: burst (additive) first, then the shield, its aura, then the sparks and petals
  const shield = carry(layer, "q", "q-shield", "q-aura", (u) => ({ p: mixPt(low, rest, u), rot: 0 }), 2);
  await over(layer, 0.08, (t) => shield.set(-0.08 * ease.out(t), ease.out(t), 0, kq * 0.9));
  await over(layer, 0.14, (t) => {
    const u = ease.in(t);
    shield.set(-0.08 + 1.08 * u, 1, t, kq * (0.9 + 0.1 * u), 0.8 + 0.4 * u);
  });
  // HIT: the burst blooms behind (peak at 0.1 s), sparks and petals spray up (kept small)
  const bloom = over(layer, 0.45, (t) => pose(burst, tgt, 0, kb * (0.75 + 0.25 * ease.out(Math.min(1, t / 0.22))), 0.8 * smooth(t, 0, 0.08) * (1 - smooth(t, 0.25, 1)))).then(() => drop(burst));
  shield.set(1, 1, 0, kq, 1.5);
  const lean = tgt.x < BOARD.x0 + 200 ? -0.55 : tgt.x > BOARD.x1 - 200 ? 0.55 : 0;
  void bits(layer, "q", tgt, 7, { item: "q-sparks", dir: Math.PI / 2 + lean, cone: lean ? 1.5 : 2.2, speed: 140, life: 0.4, gravity: 320, radius: 6, size: 0.8 });
  void bits(layer, "q", tgt, 5, { item: "q-petals", dir: Math.PI / 2 + lean, cone: lean ? 1.7 : 2.6, speed: 110, life: 0.45, gravity: 80, radius: 8, size: 0.8 });
  ctx.onBeat?.(i);
  await over(layer, 0.4, (t) => shield.set(1 - 0.05 * ease.out(t), 1 - smooth(t, 0.2, 1), 0, kq, 1.5 - 0.8 * t));
  await bloom;
  shield.done();
  shield.drop();
};

const shieldBash = async (ctx: VfxCtx): Promise<void> => {
  for (const { h, i } of damageHops(ctx)) await bash(ctx, h, i);
};

// ---- E (Quick counter): a parry bloom on Solenne, the sword thrusts down into the attacker's card ----

/** Pierce: only the sword TIP (0.6 W) drops onto the attacker's card; its point lands on the card centre; 0.7 W flash; life 0.3 s. */
const thrust = async (ctx: VfxCtx, at: Pt, beat: number): Promise<void> => {
  const layer = ctx.layer;
  const atk = centreOf(ctx, at);
  const probe = spr(layer, "e", "e-tip");
  const k = (0.5 * W) / Math.max(1, TIP["e-tip"].len * probe.h);
  const tipOff = { x: (TIP["e-tip"].fx - 0.5) * probe.w * k, y: (0.5 - TIP["e-tip"].fy) * probe.h * k };
  drop(probe);
  const high = shift(atk, 0, 0.6 * W);
  const posAt = (u: number): Pt => ({ x: atk.x - tipOff.x, y: lerp(high.y, atk.y, u) - tipOff.y });
  // the flash (additive) is created first so it lies BEHIND the tip
  const flash = spr(layer, "e", "e-flash");
  const kf = wide("e-flash", flash.w, 0.4); // the streak + its additive copy measure ~0.7 W on the board
  const tip = carry(layer, "e", "e-tip", "e-tipaura", (u) => ({ p: posAt(u), rot: 0 }), 1);
  await over(layer, 0.08, (t) => tip.set(-0.08 * ease.out(t), ease.out(t), 0, k));
  await over(layer, 0.1, (t) => tip.set(-0.08 + 1.08 * ease.in(t), 1, t, k, 0.8 + 0.4 * t));
  const hotF = spr(layer, "e", "e-flash");
  pose(flash, atk, 0, kf, 1);
  pose(hotF, atk, 0, kf * 0.7, 1);
  tip.set(1, 1, 0, k, 1.2);
  jolt(layer, atk, 8, -Math.PI / 2, 0.18);
  void bits(layer, "e", atk, 6, { item: "e-sparks", speed: 130, life: 0.3, gravity: 220, radius: 4, size: 0.7 });
  ctx.onBeat?.(beat);
  await wait(layer, FRAMES(3));
  await over(layer, 0.25, (t) => {
    const f = 1 - ease.out(t);
    tip.set(1, f, 0, k, 1.2 - 0.6 * t);
    pose(flash, atk, 0, kf * (1 + 0.1 * t), f);
    pose(hotF, atk, 0, kf * 0.7, f * f);
  });
  tip.done();
  tip.drop();
  drop(flash, hotF);
};

const riposte = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const sol = centreOf(ctx, ctx.from);
  // the parry arc blooms once on Solenne's card (the armour itself is card UI): 0.2 s in, 0.25 s out
  const parryAt = sol;
  const parry = spr(layer, "e", "e-parry");
  const kp = wide("e-parry", parry.w, 1.1); // on self: 1.1 W hugging her card
  const bloom = over(layer, 0.45, (t) => pose(parry, parryAt, 0, kp * (0.9 + 0.1 * ease.out(Math.min(1, t / 0.2))), smooth(t, 0, 0.2) * (1 - smooth(t, 0.4, 1)))).then(() => drop(parry));
  // the attacker: the caster of the link this answers (meta.attacker, match-fx), else any other hop target; none = only the parry plays
  const foes: Pt[] = [];
  if (ctx.meta?.attacker) foes.push(ctx.meta.attacker);
  else hopsOf(ctx).forEach((h) => dist(centreOf(ctx, h.from), centreOf(ctx, h.to)) > 10 && foes.push(h.to));
  const jobs = foes.map((f, i) => thrust(ctx, f, i));
  if (!foes.length) ctx.onBeat?.(0);
  await Promise.all([bloom, ...jobs]);
};

// ---- P: one dawn burst per stunned enemy card, once per action, plus a glint on Solenne ----

const dawn = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const G = 1;
  const hops = hopsOf(ctx);
  const sol = centreOf(ctx, ctx.from);
  // one sun per distinct stunned card, however many procs there were (no strobing)
  const foes: Pt[] = [];
  for (const h of hops) {
    const c = centreOf(ctx, h.to);
    if (dist(c, sol) > 10 && !foes.some((f) => dist(f, c) < 10)) foes.push(c);
  }
  const glint = spr(layer, "p", "p-glint");
  const jobs: Promise<void>[] = [
    over(layer, 0.7, (t) => pose(glint, sol, 0, G * (0.6 + 0.4 * ease.out(Math.min(1, t / 0.4))), Math.sin(Math.PI * Math.pow(t, 0.7)))).then(() => drop(glint)),
  ];
  // P = Magic burst (impact framework). Repainted to the mockup (main's pick 2026-12-05, art/solenne/vfx/_work/pburst/paint2.sh r2):
  // a RADIAL starburst strip (spark, opening, FULL with the white-hot round core, rays all round, the top rays a little longer and a
  // brighter left flare, fading), each stage centred on the card centre at ONE scale so the full stage shows 1.0 W.
  // Life 0.45 s: peak at 0.11 s (25%), a 4-frame hold, then stage 4 fades.
  foes.forEach((c) => {
    const st = [0, 1, 2, 3].map((i) => spr(layer, "p", "p-burst", i));
    const hot = spr(layer, "p", "p-burst", 2);
    const k = wide("p-burst", st[2].w, 1.4); // thin soft rays: 1.4 nominal measures ~1.0 W lit on the board
    const put = (pc: typeof hot, a: number, g = 1): void => pose(pc, c, 0, k * g, a, k * g);
    // stage centres over the 0.45 s life (fractions): 0 -> 1 -> 2 (peak 0.25, held 4 frames) -> 3 fading out
    const at = [0.0, 0.12, 0.25, 0.6];
    jobs.push(
      over(layer, 0.45, (t) => {
        const fade = 1 - smooth(t, 0.45, 1);
        st.forEach((pc, i) => {
          const w = Math.max(0, 1 - Math.abs(t - at[i]) / (i === 3 ? 0.35 : 0.13));
          const a = i === 2 ? Math.max(w, smooth(t, 0.17, 0.25) * (1 - smooth(t, 0.4, 0.62))) : w;
          put(pc, Math.min(1, a * 1.15) * (i === 3 ? fade : 1), 0.97 + 0.05 * t);
        });
        put(hot, 0.7 * smooth(t, 0.17, 0.25) * (1 - smooth(t, 0.4, 0.6)), 0.97);
      }).then(() => drop(...st, hot)),
    );
    void wait(layer, 0.1).then(() => bits(layer, "p", c, 5, { item: "p-bits", dir: Math.PI / 2, cone: 1.4, speed: 80, life: 0.4, gravity: -30, radius: 20, size: 0.8 }));
  });
  await wait(layer, 0.11);
  hops.forEach((_, i) => ctx.onBeat?.(i));
  await wait(layer, FRAMES(4));
  await Promise.all(jobs);
};

// ---- R: dawn column falls on the chosen lane, the lotus crown blooms, smaller blooms on the neighbours ----

const daybreak = async (ctx: VfxCtx): Promise<void> => {
  const layer = ctx.layer;
  const hops = hopsOf(ctx);
  const mainI = Math.max(0, hops.findIndex((h) => h.kind === "damage"));
  const main = hops[mainI];
  const sol = centreOf(ctx, ctx.from);
  // R = a row of dawn light (impact framework): each card gets a Magic burst, the chosen card +15% (1.15 W), the neighbours 1.0 W;
  // hit-stop 4 frames; the whole hit is gone 0.9 s after landing. The falling column is travel (any length), 1.0 W wide.
  void strip(layer, "r", "r-flash", sol, { secs: 0.3, scale: 0.5, hot: 0.3 });
  await wait(layer, 0.2);
  // the chosen unit's card as it stands NOW
  const tgt = centreOf(ctx, main.to);
  const beam = spr(layer, "r", "r-beam");
  const crown = spr(layer, "r", "r-crown");
  const kbx = wide("r-beam", beam.w, 1.0);
  const kc = wide("r-crown", crown.w, 1.15);
  // the beam's bottom ends at the target card centre in every lane; the column runs up past the board top (allowed, owner 2026-12-05)
  const beamTop = tgt.y + beam.h;
  const beamAt = (sy: number): Pt => ({ x: tgt.x, y: beamTop - (beam.h * sy) / 2 });
  // the column falls: its top stays, its lower end descends to the card centre; it keeps its width
  await over(layer, 0.22, (t) => {
    const sy = 0.1 + 0.9 * ease.in(t);
    pose(beam, beamAt(sy), 0, kbx, Math.min(1, t * 4) * 0.9, sy);
  });
  // LANDING: the crown blooms on the card centre (peak at 0.2 s = 25% of its 0.8 s), flash strip, a few petals and bits
  const crownP = over(layer, 0.8, (t) => {
    const g = 0.7 + 0.3 * ease.out(Math.min(1, t / 0.25));
    pose(crown, tgt, 0, kc * g, 0.9 * smooth(t, 0, 0.08) * (1 - smooth(t, 0.4, 1)), kc * g);
  }).then(() => drop(crown));
  jolt(layer, tgt, 14, -Math.PI / 2, 0.26);
  void strip(layer, "r", "r-flash", tgt, { secs: 0.35, scale: 0.9, hot: 0.35 });
  void bits(layer, "r", tgt, 8, { item: "r-petals", speed: 150, life: 0.6, gravity: 120, radius: 10, size: 0.8 });
  void bits(layer, "r", tgt, 8, { item: "r-bits", speed: 170, life: 0.5, gravity: 60, radius: 6, size: 0.8 });
  ctx.onBeat?.(mainI);
  const sideJobs: Promise<void>[] = [];
  hops.forEach((h, j) => {
    if (j === mainI) return;
    sideJobs.push(
      wait(layer, 0.06).then(async () => {
        const nc = centreOf(ctx, h.to);
        const flip = nc.x > tgt.x;
        const side = spr(layer, "r", "r-side");
        const ks = wide("r-side", side.w, 1.0);
        void strip(layer, "r", "r-flash", nc, { secs: 0.3, scale: 0.6, hot: 0.3 });
        ctx.onBeat?.(j);
        await over(layer, 0.6, (t) => {
          const g = 0.7 + 0.3 * ease.out(Math.min(1, t / 0.15));
          pose(side, shift(nc, 0, -0.15 * W), 0, (flip ? -ks : ks) * g, smooth(t, 0, 0.08) * (1 - smooth(t, 0.35, 1)), ks * g);
        });
        drop(side);
      }),
    );
  });
  await wait(layer, FRAMES(4));
  // the beam fades first (0.3 s), the blooms end by 0.9 s
  await over(layer, 0.3, (t) => {
    const sy = 1 + 0.04 * t;
    pose(beam, beamAt(sy), 0, kbx, 0.9 * (1 - smooth(t, 0, 0.8)), sy);
  });
  drop(beam);
  await Promise.all([crownP, ...sideJobs]);
};

defineVariant("solenne", "solenne", "Bình minh painted (2026-12-05)", () => {
  KIT.loadSheets();
  defineReactions({ "solenne.p": "solenne_p" });
  registerSkillVfx(basicKey("solenne"), basic, "Đánh thường");
  registerSkillVfx(skillKey("solenne", "p"), dawn, "Ánh Bình Minh (P)");
  registerSkillVfx(skillKey("solenne", "q"), shieldBash, "Khiên Bình Minh (Q)");
  registerSkillVfx(skillKey("solenne", "e"), riposte, "Phản Kích Bình Minh (E)");
  registerSkillVfx(skillKey("solenne", "r"), daybreak, "Nhật Quang (R)");
});

