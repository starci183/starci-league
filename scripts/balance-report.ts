/**
 * Analytical balance report: builds every hero with the real engine, casts Q, E, R and a basic attack card on a reference target
 * and prints the numbers next to the owner's bands (docs/BALANCE.md explains the method and the bands).
 *
 * Reference target: a test hero with HP 420, armor 32, MR 32, no shield, standing in the lane opposite the caster. A second test
 * hero stands on the caster's side (lane 1) for skills that need an ally. "3 enemies" adds two more reference targets in lanes 1
 * and 3. Every number is the mean over SEEDS seeds (X,Y counts, attack speed and random targets roll differently per seed).
 * Quick answers are cast against a reference enemy skill of INCOMING true damage aimed at the caster or the ally.
 *
 * Run: npx tsx scripts/balance-report.ts   (add --json for machine output)
 */
import { BALANCE } from "../packages/shared/src/content/balance.ts";
import { allPlugins } from "../packages/shared/src/content/index.ts";
import { LIGHT as AURELLE_LIGHT } from "../packages/shared/src/content/heroes/aurelle.ts";
import { HUNGER } from "../packages/shared/src/content/heroes/krillmaw.ts";
import { PRISM } from "../packages/shared/src/content/heroes/lirien.ts";
import { SOULS } from "../packages/shared/src/content/heroes/mordrek.ts";
import { CANNON, FRENZY, GUN } from "../packages/shared/src/content/heroes/pyrra.ts";
import { ESSENCE } from "../packages/shared/src/content/heroes/rinka.ts";
import { isolated } from "../packages/shared/src/content/heroes/kaszhra.ts";
import { LIT } from "../packages/shared/src/content/heroes/noctua.ts";
import { UNRAVEL } from "../packages/shared/src/content/heroes/velothur.ts";
import { emit } from "../packages/shared/src/engine/combat.ts";
import { chooseSummon, createGame, pass } from "../packages/shared/src/engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type PluginHost, type World } from "../packages/shared/src/engine/host.ts";
import type { ChainLink, Side, Unit } from "../packages/shared/src/engine/types.ts";

const REF = { maxHp: 420, ad: 0, ap: 0, armor: 32, mr: 32 };
const INCOMING = 140;
const SEEDS = 60;
const HP = REF.maxHp;

/** The mid-game stack counts used for the scaling heroes (stated in docs/BALANCE.md). */
export const MID = { mordrekSouls: 25, lirienPrisms: 6, cinderclawScrap: 12, aurelleLight: 30, krillmawHunger: 8, pyrraFrenzy: 10, velothurUnravel: 1, rinkaEssence: 10 };

// The recorder: the ally test hero listens to every heal and Shield of the run.
let recorderUid = "";
let healed = new Map<string, number>();
let shielded = new Map<string, number>();

const refHero: HeroDef = {
  id: "ref",
  name: "Reference",
  role: "fighter",
  damageType: "physical",
  stats: { ...REF },
  passive: {
    onEvent: (_world, carrier, event) => {
      if (carrier.uid !== recorderUid) return;
      if (event.type === "healed") healed.set(event.target.uid, (healed.get(event.target.uid) ?? 0) + event.amount);
      if (event.type === "shielded") shielded.set(event.target.uid, (shielded.get(event.target.uid) ?? 0) + event.amount);
    },
  },
  skills: {
    Q: {
      id: "ref.q", slot: "Q", name: "Reference hit", speed: "normal", cost: 0, target: { kind: "oneEnemy" },
      resolve: (ctx) => { for (const t of ctx.targets) ctx.deal(t, INCOMING, "true"); },
    },
    E: { id: "ref.e", slot: "E", name: "-", speed: "normal", cost: 0, target: { kind: "self" }, resolve: () => {} },
    R: { id: "ref.r", slot: "R", name: "-", speed: "normal", cost: 0, target: { kind: "self" }, resolve: () => {} },
  },
};

const host: PluginHost = createHost();
for (const plugin of allPlugins) loadPlugin(host, plugin);
loadPlugin(host, { id: "balance-ref", heroes: [refHero] });

type Scene = { world: World; me: Unit; foes: Unit[]; ally: Unit; allies: Unit[] };

const unitOf = (world: World, side: Side, heroId: string, lane: 0 | 1 | 3 | 4): Unit => {
  const hero = world.host.heroes.get(heroId);
  if (!hero) throw new Error(heroId);
  const unit: Unit = {
    uid: `x${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

const scene = (heroId: string, seed: number, enemies: 1 | 3): Scene => {
  const world = createGame(host, { seed, rosters: { A: [heroId], B: ["ref"] } });
  chooseSummon(world, "A", { heroId, lane: 2 });
  chooseSummon(world, "B", { heroId: "ref", lane: 2 });
  const me = world.state.units.find((u) => u.side === "A") as Unit;
  const main = world.state.units.find((u) => u.side === "B") as Unit;
  const ally = unitOf(world, "A", "ref", 1);
  const foes = [main];
  const allies = [me, ally];
  if (enemies === 3) {
    foes.push(unitOf(world, "B", "ref", 1), unitOf(world, "B", "ref", 3));
    allies.push(unitOf(world, "A", "ref", 3));
  }
  world.state.players.A.grave = [];
  return { world, me, foes, ally, allies };
};

/** Mid-game stacks for a scaling hero (MID). */
const midStacks = (s: Scene): void => {
  const { me, foes, world } = s;
  switch (me.heroId) {
    case "mordrek": {
      const n = MID.mordrekSouls;
      me.stacks[SOULS] = n;
      me.base.ad += BALANCE.mordrek.p4 * n;
      me.base.maxHp += BALANCE.mordrek.p5 * n;
      me.hp += BALANCE.mordrek.p5 * n;
      me.stacks["mordrek.milestones"] = Math.floor(n / BALANCE.mordrek.r5);
      break;
    }
    case "lirien":
      for (const f of foes) f.stacks[PRISM] = MID.lirienPrisms;
      break;
    case "cinderclaw":
      for (let i = 0; i < MID.cinderclawScrap; i++) world.state.players.A.grave.push({ cid: `g${i}`, kind: "skill", skillId: "ref.q", heroId: "ref" });
      break;
    case "aurelle":
      me.stacks[AURELLE_LIGHT] = MID.aurelleLight;
      break;
    case "krillmaw":
      me.stacks[HUNGER] = MID.krillmawHunger;
      break;
    case "pyrra":
      me.stacks[FRENZY] = MID.pyrraFrenzy;
      break;
    case "velothur":
      for (const f of foes) f.stacks[UNRAVEL] = MID.velothurUnravel;
      break;
    case "rinka":
      me.stacks[ESSENCE] = MID.rinkaEssence;
      break;
  }
};

type Aim = "me" | "ally";
type Step = { kind: "attack" } | { kind: "skill"; id: string } | { kind: "turnStart" };
type Cast = {
  slot: "Q" | "E" | "R" | "A";
  /**
   * What the skill's main value is: damage on one enemy; a Shield (plus any damage it deals, such as a burst when it breaks);
   * a heal; an answer (HP it saves its side + damage it deals back + Shield left); a follow-up (extra damage of the actions
   * after it); or utility (crowd control, steals: reported, not held to the damage band).
   */
  value: "damage" | "shield" | "heal" | "answer" | "follow" | "utility";
  note?: string;
  /** Quick answer: the reference enemy skill aims at the caster or the ally first. */
  answer?: Aim;
  /** Targets the skill is played on (default: the main enemy). */
  aim?: "foe" | "ally" | "all3";
  spent?: number;
  /** Actions after the cast; `follow` value = damage with the cast minus damage without it. */
  follow?: Step[];
  prep?: (s: Scene) => void;
  /** Hits every enemy (or every ally): judged by its total on 3 enemies (allies). */
  aoe?: boolean;
  /** Spreads over several enemies by design (up to 3, split rays): a Q/E judged by its total on 3 enemies. */
  spread?: boolean;
  /** Adds the heal of the cast (taken at 50% HP) to its damage. */
  withHeal?: boolean;
  /** A fixed extra value (Ravessa's Q also hands her a Dagger card). */
  bonus?: () => number;
};

const resolveChain = (world: World): void => {
  world.state.priority = "A";
  world.state.passes = 0;
  pass(world, "A");
  pass(world, "B");
};

const linkFor = (s: Scene, skillId: string, targets: Unit[], spent?: number): ChainLink => ({
  side: "A", casterUid: s.me.uid, skillId, origin: "own", targetUids: targets.map((t) => t.uid), spent, cardCid: "c-own",
});

const runSteps = (s: Scene, steps: Step[]): void => {
  for (const step of steps) {
    if (step.kind === "turnStart") {
      emit(s.world, { type: "turnStart", side: "A" });
      continue;
    }
    const main = s.foes.find((f) => f.respawnRound === null);
    if (!main) return;
    s.world.state.chain = [
      step.kind === "attack"
        ? { side: "A", casterUid: s.me.uid, skillId: "attack", origin: "own", targetUids: [main.uid], attack: { cardless: false } }
        : linkFor(s, step.id, [main]),
    ];
    resolveChain(s.world);
  }
};

type Result = { main: number; max: number; total: number; ownHpLoss: number; shieldLeft: number; heal: number; healMax: number; shield: number; shieldMax: number };

/** One cast in one scene. `withCast` false runs only the incoming link and the follow-up (the baseline). */
const once = (heroId: string, c: Cast, seed: number, enemies: 1 | 3, mid: boolean, hpFrac: number, withCast = true): Result => {
  const s = scene(heroId, seed, enemies);
  if (mid) midStacks(s);
  for (const u of s.allies) u.hp = Math.max(1, Math.round(u.base.maxHp * hpFrac));
  c.prep?.(s);
  recorderUid = s.ally.uid;
  healed = new Map();
  shielded = new Map();
  const units = [...s.foes, ...s.allies];
  const before = new Map(units.map((u) => [u.uid, { hp: u.hp, shield: u.shield }]));
  const hero = host.heroes.get(heroId) as HeroDef;
  const chain: ChainLink[] = [];
  if (c.answer) {
    const aimed = c.answer === "me" ? s.me : s.ally;
    chain.push({ side: "B", casterUid: (s.foes[0] as Unit).uid, skillId: "ref.q", origin: "own", targetUids: [aimed.uid], cardCid: "c-ref" });
  }
  if (withCast) {
    if (c.slot === "A") {
      chain.push({ side: "A", casterUid: s.me.uid, skillId: "attack", origin: "own", targetUids: [(s.foes[0] as Unit).uid], attack: { cardless: false } });
    } else {
      const skill = hero.skills[c.slot];
      const targets = c.aim === "ally" ? [s.ally] : c.aim === "all3" ? s.foes : [s.foes[0] as Unit];
      const link = linkFor(s, skill.id, targets, c.spent);
      if (chain.length > 0) link.answers = 0;
      chain.push(link);
    }
  }
  if (chain.length > 0) {
    s.world.state.chain = chain;
    resolveChain(s.world);
  }
  if (c.follow) runSteps(s, c.follow);
  const at = (u: Unit) => before.get(u.uid) as { hp: number; shield: number };
  const losses = s.foes.map((f) => at(f).hp + at(f).shield - (f.hp + f.shield));
  const heals = [...healed.values()];
  const shields = [...shielded.values()];
  return {
    main: losses[0] ?? 0,
    max: Math.max(...losses),
    total: losses.reduce((a, b) => a + b, 0),
    ownHpLoss: s.allies.reduce((sum, u) => sum + Math.max(0, at(u).hp - u.hp), 0),
    shieldLeft: s.allies.reduce((sum, u) => sum + Math.max(0, u.shield - at(u).shield), 0),
    heal: heals.reduce((a, b) => a + b, 0),
    healMax: heals.length ? Math.max(...heals) : 0,
    shield: shields.reduce((a, b) => a + b, 0),
    shieldMax: shields.length ? Math.max(...shields) : 0,
  };
};

const mean = (heroId: string, c: Cast, enemies: 1 | 3, mid: boolean, hpFrac = 1, withCast = true): Result => {
  const sum: Result = { main: 0, max: 0, total: 0, ownHpLoss: 0, shieldLeft: 0, heal: 0, healMax: 0, shield: 0, shieldMax: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = once(heroId, c, seed * 7919, enemies, mid, hpFrac, withCast);
    for (const k of Object.keys(sum) as (keyof Result)[]) sum[k] += r[k] / SEEDS;
  }
  return sum;
};

const pct = (v: number) => `${Math.round(v)} (${Math.round((v / HP) * 100)}%)`;

/** The measured main value of a cast in HP, the text of the report line, and its total on 3 enemies (allies for support). */
const measure = (heroId: string, c: Cast, mid: boolean): { value: number; text: string; total3: number } => {
  const solo = mean(heroId, c, 1, mid);
  const team = mean(heroId, c, 3, mid);
  const bonus = c.bonus?.() ?? 0;
  const bonusText = bonus > 0 ? ` (gồm lá Dao ${Math.round(bonus)})` : "";
  if (c.value === "damage") {
    const half = mean(heroId, c, 1, mid, 0.5);
    const heal = c.withHeal ? half.heal : 0;
    const single = Math.max(solo.main, team.max) + heal + bonus;
    const value = c.spread ? team.total + bonus : single;
    const head = c.spread ? `3 địch tổng ${pct(team.total)} (1 kẻ ${Math.round(Math.max(solo.main, team.max))})` : pct(single);
    const extra = !c.spread && team.total > team.max + 1 ? `, 3 địch tổng ${pct(team.total)}` : "";
    const sustain = half.heal > 0.5 ? `, hồi ${Math.round(half.heal)}${c.withHeal ? " (đã cộng)" : ""}` : "";
    const shield = solo.shield > 0.5 ? `, khiên ${Math.round(solo.shield)}` : "";
    return { value, text: `${head}${bonusText}${extra}${sustain}${shield}`, total3: team.total };
  }
  if (c.value === "shield") {
    if (c.aoe) {
      const half = mean(heroId, c, 3, mid, 0.5);
      const v = half.shield + half.heal;
      return { value: v, text: `cả đội 3 người: khiên ${Math.round(half.shield)} + hồi ${Math.round(half.heal)} = ${pct(v)}`, total3: v };
    }
    const v = solo.shieldMax + solo.max;
    return { value: v, text: `khiên ${Math.round(solo.shieldMax)}${solo.max > 0.5 ? ` + sát thương ${Math.round(solo.max)}` : ""} = ${pct(v)}`, total3: team.total };
  }
  if (c.value === "heal") {
    if (c.aoe) {
      const half = mean(heroId, c, 3, mid, 0.5);
      const low = mean(heroId, c, 3, mid, 0.35);
      return { value: half.heal, text: `cả đội 3 người ở 50% Máu: hồi ${pct(half.heal)} (ở 35% Máu: ${pct(low.heal)})`, total3: half.heal };
    }
    const half = mean(heroId, c, 1, mid, 0.5);
    return { value: half.healMax, text: `hồi ${pct(half.healMax)}`, total3: half.heal };
  }
  if (c.value === "answer") {
    const base = mean(heroId, c, 1, mid, 1, false);
    const saved = base.ownHpLoss - solo.ownHpLoss;
    const back = solo.total - base.total;
    const v = saved + back + solo.shieldLeft;
    const left = solo.shieldLeft > 0.5 ? `, khiên còn ${Math.round(solo.shieldLeft)}` : "";
    return { value: v, text: `đáp ${INCOMING} chuẩn: cứu ${Math.round(saved)} Máu, đánh/phản ${Math.round(back)}${left} = ${pct(v)}`, total3: team.total };
  }
  if (c.value === "follow") {
    const base3 = mean(heroId, c, 3, mid, 1, false);
    const base1 = mean(heroId, c, 1, mid, 1, false);
    const gain3 = team.total - base3.total;
    const gain1 = solo.total - base1.total;
    const value = c.spread ? gain3 : Math.max(gain1, gain3);
    return { value, text: `thêm ${pct(gain1)} (1 địch), ${pct(gain3)} (3 địch)`, total3: gain3 };
  }
  const dmg = Math.max(solo.max, team.max);
  return { value: dmg, text: `tiện ích${dmg > 0.5 ? `, sát thương ${pct(dmg)}` : ""}${team.total > dmg + 1 ? `, 3 địch tổng ${pct(team.total)}` : ""}`, total3: team.total };
};

/** Damage of one Ravessa Dagger card on the reference target. */
const daggerHit = (() => {
  let cached: number | null = null;
  return (): number => {
    if (cached !== null) return cached;
    let sum = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const s = scene("ravessa", seed * 7919, 1);
      const foe = s.foes[0] as Unit;
      s.world.state.chain = [linkFor(s, "ravessa.dagger", [foe])];
      const hp = foe.hp;
      resolveChain(s.world);
      sum += (hp - foe.hp) / SEEDS;
    }
    cached = sum;
    return sum;
  };
})();

/** What each skill's main value is, per hero (read from docs/heroes/<id>.md). */
const KITS: Record<string, { scaling?: string; casts: Cast[]; extras?: { label: string; cast: Cast }[] }> = {
  mirri: {
    casts: [
      { slot: "Q", value: "damage" },
      { slot: "E", value: "damage" },
      { slot: "R", value: "utility", note: "copy R địch; ví dụ copy Daybreak của Solenne", prep: (s) => { (s.foes[0] as Unit).heroId = "solenne"; } },
    ],
  },
  lirien: {
    scaling: `Lăng Kính ${MID.lirienPrisms} trên mỗi địch`,
    casts: [{ slot: "Q", value: "damage" }, { slot: "E", value: "answer", answer: "me" }, { slot: "R", value: "damage", aoe: true }],
  },
  valbrand: { casts: [{ slot: "Q", value: "damage" }, { slot: "E", value: "damage" }, { slot: "R", value: "damage" }] },
  cinderclaw: {
    scaling: `Phế Liệu ${MID.cinderclawScrap} lá chiêu trong mộ`,
    casts: [
      { slot: "Q", value: "damage", aim: "all3", spread: true },
      { slot: "E", value: "shield", answer: "me", note: "khiên + bỏng kẻ phá khiên" },
      { slot: "R", value: "damage", aoe: true },
    ],
  },
  mordrek: {
    scaling: `${MID.mordrekSouls} Hồn`,
    casts: [{ slot: "Q", value: "damage" }, { slot: "E", value: "damage", answer: "me" }, { slot: "R", value: "damage" }],
  },
  pyrra: {
    scaling: `Cuồng Nộ ${MID.pyrraFrenzy}`,
    casts: [{ slot: "Q", value: "damage" }, { slot: "E", value: "answer", answer: "me" }, { slot: "R", value: "damage" }],
    extras: [
      { label: "Q Pháo Trống", cast: { slot: "Q", value: "damage", prep: (s) => { s.me.stacks[GUN] = CANNON; } } },
      { label: "R Pháo Trống", cast: { slot: "R", value: "damage", prep: (s) => { s.me.stacks[GUN] = CANNON; } } },
      { label: "R lên địch còn 60% Máu", cast: { slot: "R", value: "damage", prep: (s) => { for (const f of s.foes) f.hp = Math.round(HP * 0.6); } } },
    ],
  },
  aurelle: {
    scaling: `Ánh Sáng ${MID.aurelleLight}`,
    casts: [{ slot: "Q", value: "answer", answer: "me" }, { slot: "E", value: "damage" }, { slot: "R", value: "damage", spent: 80, note: "chi 80, giữa 40 và 120" }],
    extras: [
      { label: "R chi 40", cast: { slot: "R", value: "damage", spent: 40 } },
      { label: "R chi 120", cast: { slot: "R", value: "damage", spent: 120 } },
    ],
  },
  kaszhra: {
    casts: [
      { slot: "Q", value: "damage" },
      { slot: "E", value: "damage" },
      { slot: "R", value: "utility", answer: "me", note: "né trọn đòn + Tàng Hình + Cô Lập + 1 Q miễn phí" },
    ],
    extras: [
      { label: "Q lên kẻ Cô Lập", cast: { slot: "Q", value: "damage", prep: (s) => { (s.foes[0] as Unit).statuses.push({ id: isolated.id, turns: 1 }); } } },
      { label: "R (né đòn)", cast: { slot: "R", value: "answer", answer: "me" } },
    ],
  },
  rinka: {
    scaling: `Tinh Hoa ${MID.rinkaEssence} (ngoài danh sách, để tham khảo)`,
    casts: [{ slot: "Q", value: "damage" }, { slot: "E", value: "damage", aim: "ally" }, { slot: "R", value: "damage" }],
  },
  velothur: {
    scaling: `Phân Rã ${MID.velothurUnravel} có sẵn trên mỗi địch`,
    casts: [
      { slot: "Q", value: "damage", spread: true },
      { slot: "E", value: "damage", aim: "all3", spread: true },
      { slot: "R", value: "damage", aoe: true },
    ],
  },
  krillmaw: {
    scaling: `Đói ${MID.krillmawHunger}`,
    casts: [
      { slot: "Q", value: "damage" },
      { slot: "E", value: "follow", spread: true, follow: [{ kind: "attack" }, { kind: "attack" }], note: "2 đòn đánh trong Torrent, 2 lượt" },
      { slot: "R", value: "damage" },
    ],
  },
  zephyra: {
    casts: [
      { slot: "Q", value: "utility", note: "Choáng 0,6 lượt (X,Y); sát thương theo Khiên phe mình" },
      { slot: "E", value: "shield", answer: "ally", aim: "ally", note: "+ Mắt Bão" },
      { slot: "R", value: "shield", answer: "ally", aoe: true },
    ],
    extras: [{ label: "Q khi đồng minh còn 90 Khiên", cast: { slot: "Q", value: "damage", prep: (s) => { s.ally.shield = 90; } } }],
  },
  seluna: {
    casts: [
      { slot: "Q", value: "damage", withHeal: true },
      { slot: "E", value: "heal", answer: "ally", aim: "ally" },
      { slot: "R", value: "heal", aoe: true },
    ],
  },
  solenne: {
    casts: [
      { slot: "Q", value: "utility", note: "Choáng 1 + 0,004 × Giáp lượt" },
      { slot: "E", value: "answer", answer: "me", note: "Choáng kẻ nhắm: mắt xích của nó hụt" },
      { slot: "R", value: "damage", aoe: true },
    ],
  },
  borvik: {
    casts: [{ slot: "Q", value: "damage" }, { slot: "E", value: "answer", answer: "ally" }, { slot: "R", value: "damage", aoe: true }],
  },
  sangrath: {
    casts: [
      { slot: "Q", value: "damage" },
      { slot: "E", value: "damage", answer: "me" },
      { slot: "R", value: "utility", note: "dạng quỷ 2 lượt + thoát chết một lần" },
    ],
    extras: [
      { label: "R: thêm từ 2 đòn đánh ở dạng quỷ", cast: { slot: "R", value: "follow", follow: [{ kind: "attack" }, { kind: "attack" }] } },
      { label: "Q ở 50% Máu", cast: { slot: "Q", value: "damage", prep: (s) => { s.me.hp = Math.round(s.me.base.maxHp / 2); } } },
      { label: "E ở 50% Máu", cast: { slot: "E", value: "damage", answer: "me", prep: (s) => { s.me.hp = Math.round(s.me.base.maxHp / 2); } } },
    ],
  },
  noctua: {
    casts: [
      { slot: "Q", value: "damage" },
      { slot: "E", value: "follow", follow: [{ kind: "skill", id: "noctua.q" }, { kind: "attack" }, { kind: "attack" }], note: "E rồi Q + 2 đòn đánh" },
      { slot: "R", value: "utility", aoe: true, note: "Mù mọi địch" },
    ],
    extras: [{ label: "Q lên kẻ Bị Chiếu", cast: { slot: "Q", value: "damage", prep: (s) => { (s.foes[0] as Unit).statuses.push({ id: LIT, turns: 2, sourceUid: "other" }); } } }],
  },
  malus: {
    casts: [
      { slot: "Q", value: "utility", note: "Choáng 0,4 + 0,1 × Táo lượt (X,Y)" },
      { slot: "E", value: "shield", answer: "ally", aim: "ally", note: "Khiên hoa, nổ khi vỡ" },
      { slot: "R", value: "follow", follow: [{ kind: "turnStart" }, { kind: "turnStart" }, { kind: "turnStart" }], note: "cây đánh đầu các lượt sau, có thể bị chặt" },
    ],
  },
  clasp: {
    casts: [
      { slot: "Q", value: "utility", note: "cướp 1 lá + kéo" },
      { slot: "E", value: "answer", answer: "ally", note: "chặn + cướp lá + Choáng" },
      { slot: "R", value: "damage", aoe: true },
    ],
  },
  ravessa: {
    casts: [
      { slot: "Q", value: "damage", bonus: () => daggerHit() * BALANCE.ravessa.q3 },
      { slot: "E", value: "damage", answer: "me", aim: "ally" },
      { slot: "R", value: "damage", aim: "all3", aoe: true },
    ],
  },
};

const BANDS = {
  hp: { tank: [500, 550], fighter: [400, 500], other: [300, 400] },
  ad: [60, 90], armor: [28, 39], mr: [28, 38],
  qe: [0.2, 0.4], r: [0.5, 0.7], aoeTotal3: [0.5, 1.5],
  cost: { Q: [15, 25], E: [25, 35], R: [50, 70] },
} as const;

/** Costs the kit itself sets outside the bands (owner decisions or the kit's own rule). */
const COST_EXCEPTIONS: Record<string, string> = {
  "lirien.E": "thầy chốt 80",
  "aurelle.R": "thầy chốt chi 40-120",
  "mirri.R": "thầy chốt = giá R bị copy + 20",
  "valbrand.Q": "kit: mọi chiêu 0 mana",
  "valbrand.E": "kit: mọi chiêu 0 mana",
  "valbrand.R": "kit: mọi chiêu 0 mana",
  "sangrath.Q": "kit: trả bằng Máu",
  "sangrath.E": "kit: trả bằng Máu",
  "sangrath.R": "kit: trả bằng Máu",
};

/**
 * Flags judged by hand and left alone (docs/BALANCE.md says why). Key: `hero.slot` or `hero.slot.mid`; the flag still prints,
 * marked as judged, so a later change that moves it is seen.
 */
const JUDGED: Record<string, string> = {
  "velothur.E.mid": "phần vượt là các vụ nổ Phân Rã (nội tại) do tia trước gieo; mỗi kẻ ~1/3 Máu",
  "krillmaw.E.mid": "Đói cộng vào mọi đòn lan: đó là bản sắc 'càng đói càng xé'; cần bot tự chơi",
  "solenne.E": "phản đòn khống chế: Choáng làm mắt xích địch hụt trọn; giá trị theo cỡ đòn địch",
  "borvik.R": "chiêu cuối khống chế: Choáng mọi địch (kẻ đối diện 2 lượt); sát thương là phụ",
  "clasp.R": "chiêu cuối khống chế: Câm Lặng mọi địch + bỏ 2 lá; sát thương là phụ",
};

const costText = (heroId: string, slot: "Q" | "E" | "R"): { text: string; value: number | null } => {
  const b = BALANCE[heroId as keyof typeof BALANCE] as Record<string, unknown>;
  if (heroId === "mirri" && slot === "R") return { text: `R địch + ${b.r0}`, value: null };
  if (heroId === "aurelle" && slot === "R") return { text: `${b.r0}-${b.r1}`, value: null };
  const v = b[`${slot.toLowerCase()}0`];
  return typeof v === "number" ? { text: String(v), value: v } : { text: "?", value: null };
};

type Flag = { text: string; judged?: string };
type Row = { hero: string; role: string; mid: boolean; values: Record<string, { value: number; text: string; total3: number }>; flags: Flag[]; extras: string[] };

const report = (heroId: string, mid: boolean): Row => {
  const hero = host.heroes.get(heroId) as HeroDef;
  const kit = KITS[heroId];
  if (!kit) throw new Error(`no kit for ${heroId}`);
  const values: Row["values"] = {};
  const flags: Flag[] = [];
  const flag = (slot: string, text: string) => {
    const judged = JUDGED[`${heroId}.${slot}${mid ? ".mid" : ""}`] ?? JUDGED[`${heroId}.${slot}`];
    flags.push({ text, judged });
  };
  for (const c of kit.casts) values[c.slot] = measure(heroId, c, mid);
  values.A = measure(heroId, { slot: "A", value: "damage" }, mid);
  const extras = (kit.extras ?? []).map((x) => `${x.label}: ${measure(heroId, x.cast, mid).text}`);
  const casts = Object.fromEntries(kit.casts.map((c) => [c.slot, c])) as Record<string, Cast>;
  const q = values.Q as { value: number };
  const e = values.E as { value: number };
  const r = values.R as { value: number; total3: number };
  const comparable = (c: Cast | undefined) => !!c && c.value !== "utility";
  if (comparable(casts.Q) && comparable(casts.E) && q.value >= e.value) flag("Q", `Q ≥ E (${Math.round(q.value)} ≥ ${Math.round(e.value)})`);
  for (const slot of ["Q", "E"] as const) {
    const c = casts[slot];
    if (!c || c.value === "utility") continue;
    const p = (values[slot] as { value: number }).value / HP;
    if (p < BANDS.qe[0] || p > BANDS.qe[1]) flag(slot, `${slot} ${Math.round(p * 100)}% ngoài 20-40%`);
  }
  const rc = casts.R;
  if (rc && rc.value !== "utility") {
    if (rc.aoe) {
      const t = r.total3 / HP;
      if (t < BANDS.aoeTotal3[0] || t > BANDS.aoeTotal3[1]) flag("R", `R toàn bàn: tổng 3 người ${Math.round(t * 100)}% ngoài 50-150%`);
    } else {
      const p = r.value / HP;
      if (p < BANDS.r[0] || p > BANDS.r[1]) flag("R", `R ${Math.round(p * 100)}% ngoài 50-70%`);
    }
  }
  if (!mid) {
    const s = BALANCE[heroId as keyof typeof BALANCE].stats;
    const band = hero.role === "tank" ? BANDS.hp.tank : hero.role === "fighter" ? BANDS.hp.fighter : BANDS.hp.other;
    if (s.maxHp < band[0] || s.maxHp > band[1]) flag("stats", `Máu ${s.maxHp} ngoài ${band[0]}-${band[1]}`);
    if (s.ad < BANDS.ad[0] || s.ad > BANDS.ad[1]) flag("stats", `Công ${s.ad} ngoài 60-90`);
    if (s.armor < BANDS.armor[0] || s.armor > BANDS.armor[1]) flag("stats", `Giáp ${s.armor} ngoài 28-39`);
    if (s.mr < BANDS.mr[0] || s.mr > BANDS.mr[1]) flag("stats", `Kháng ${s.mr} ngoài 28-38`);
    for (const slot of ["Q", "E", "R"] as const) {
      if (COST_EXCEPTIONS[`${heroId}.${slot}`]) continue;
      const { value } = costText(heroId, slot);
      const [lo, hi] = BANDS.cost[slot];
      if (value !== null && (value < lo || value > hi)) flag(`cost${slot}`, `Mana ${slot} ${value} ngoài ${lo}-${hi}`);
    }
  }
  return { hero: heroId, role: hero.role, mid, values, flags, extras };
};

const heroIds = [...host.heroes.keys()].filter((id) => id !== "ref");
const rows: Row[] = [];
for (const id of heroIds) {
  rows.push(report(id, false));
  if (KITS[id]?.scaling) rows.push(report(id, true));
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(rows.map((r) => ({ ...r, values: Object.fromEntries(Object.entries(r.values).map(([k, v]) => [k, { ...v, pct: v.value / HP }])) })), null, 2));
} else {
  console.log(`Mục tiêu chuẩn: Máu ${REF.maxHp}, Giáp ${REF.armor}, Kháng ${REF.mr}, không Khiên, đường đối diện. Trung bình ${SEEDS} seed.`);
  console.log(`Đáp trả: chiêu địch chuẩn ${INCOMING} sát thương chuẩn. Giữa trận: ${JSON.stringify(MID)}\n`);
  let open = 0;
  let judged = 0;
  for (const row of rows) {
    const hero = host.heroes.get(row.hero) as HeroDef;
    const s = hero.stats;
    const kit = KITS[row.hero];
    const head = row.mid
      ? `  [giữa trận: ${kit?.scaling}]`
      : `${row.hero.toUpperCase()} · ${row.role} · Máu ${s.maxHp} · Công ${s.ad} · Giáp ${Math.round(s.armor * 100) / 100} · Kháng ${s.mr} · mana Q/E/R ${costText(row.hero, "Q").text}/${costText(row.hero, "E").text}/${costText(row.hero, "R").text}`;
    console.log(head);
    for (const slot of ["Q", "E", "R", "A"] as const) {
      const v = row.values[slot];
      const note = kit?.casts.find((c) => c.slot === slot)?.note;
      if (v) console.log(`    ${slot === "A" ? "Đánh" : slot}: ${v.text}${note ? `  [${note}]` : ""}`);
    }
    for (const x of row.extras) console.log(`    · ${x}`);
    for (const f of row.flags) {
      if (f.judged) judged++;
      else open++;
      console.log(f.judged ? `    ✓ ${f.text} (đã xét: ${f.judged})` : `    ⚑ ${f.text}`);
    }
    if (!row.mid && !KITS[row.hero]?.scaling) console.log("");
    if (row.mid) console.log("");
  }
  console.log(`${open} cờ mở, ${judged} cờ đã xét.`);
}
