import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "./game.ts";
import { createHost, loadPlugin, loadPluginSource, type HeroDef, type PluginHost, type World } from "./host.ts";
import { kill } from "./combat.ts";
import { resolveSkill } from "./cast.ts";
import { RULES } from "./rules.ts";
import { MIRROR } from "../content/heroes/mirri.ts";
import type { Side, Unit } from "./types.ts";

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane, now in A's main phase. */
const duel = (a: string, b: string, host = contentHost()): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

test("the engine holds no content: an empty host knows no hero", () => {
  const host = createHost();
  assert.throws(() => createGame(host, { seed: 1, rosters: { A: ["mirri"], B: ["lirien"] } }), /unknown hero mirri/);
});

test("own cast: Valbrand Q reads his AD and deals physical damage", () => {
  const { world, ua, ub } = duel("valbrand", "mirri");
  const before = ub.hp;
  resolveSkill(world, ua, "valbrand.q", "own", [ub]);
  // 20 + 0.9 × 75 = 87.5 physical, mitigated by Mirri's 30 armor: 87.5 × 100 / 130 = 67.3 → 67.
  assert.equal(before - ub.hp, 67);
});

test("borrowed cast AD to AP: Mirri casting Valbrand Q scales on max(AD, AP) and deals magic damage", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  ua.base.ap = 90; // AP from items: adaptive power is now max(62, 90) = 90
  const before = ub.hp;
  resolveSkill(world, ua, "valbrand.q", "stolen", [ub]);
  // 20 + 0.9 × 90 = 101, converted to Mirri's magic type, mitigated by Valbrand's 30 MR: 101 × 100 / 130 = 77.7 → 78.
  assert.equal(before - ub.hp, 78);
});

test("Copycat: Mirri casts the opposite R as a copy; true damage stays true and her Mirror stores it", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  const before = ub.hp;
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  playSkill(world, "A", cid, ua.uid, [], [ub.uid]);
  pass(world, "B");
  pass(world, "A");
  // Vanguard's Verdict: 60 + 12% of 450 = 114 true damage, doubled in the same lane = 228.
  assert.equal(before - ub.hp, 228);
  assert.equal(ua.stacks[MIRROR], 228, "the copy is stored once, by Copycat");
  // Copycat costs the copied R's cost (Verdict: 0) + 20, paid from A's shared pool.
  assert.equal(world.state.players.A.mana, RULES.mana.start - 20);
});

test("passives listen to their own hero: Mirri copying Shardfall reads Prisms but adds none", () => {
  const { world, ua, ub } = duel("lirien", "valbrand");
  resolveSkill(world, ua, "lirien.q", "own", [ub]);
  assert.equal(ub.stacks["lirien.prism"], 1);
  const { world: w2, ua: mirri, ub: target } = duel("mirri", "valbrand");
  target.stacks["lirien.prism"] = 2;
  const before = target.hp;
  resolveSkill(w2, mirri, "lirien.r", "copied", []);
  assert.equal(target.stacks["lirien.prism"], 2, "no Prism added by a borrowed Shardfall");
  // 80 + 25 × 2 + 0.6 × 62 = 167.2 magic, mitigated by 30 MR → 128.6 → 129.
  assert.equal(before - target.hp, 129);
  assert.ok(world);
});

test("ranks q0/q1/q2: the owner earns tiers, a copy resolves at the owner's tier snapshot and earns nothing", () => {
  const seen: number[] = [];
  const ranker: HeroDef = {
    id: "ranker",
    name: "Ranker",
    role: "fighter",
    damageType: "physical",
    stats: { maxHp: 400, ad: 70, ap: 0, armor: 30, mr: 30 },
    skills: {
      Q: { id: "ranker.q", slot: "Q", name: "Q", speed: "normal", cost: 0, target: { kind: "self" }, resolve: () => undefined },
      E: { id: "ranker.e", slot: "E", name: "E", speed: "normal", cost: 0, target: { kind: "self" }, resolve: () => undefined },
      R: {
        id: "ranker.r",
        slot: "R",
        name: "Tiered",
        speed: "normal",
        cost: 0,
        target: { kind: "self" },
        ranks: { pointsPerRank: 2, maxRank: 2 },
        resolve: (ctx) => {
          seen.push(ctx.rank);
        },
      },
    },
  };
  const host = contentHost();
  loadPlugin(host, { id: "test-ranker", heroes: [ranker] });
  const { world, ua: owner, ub: mirri } = duel("ranker", "mirri", host);
  for (let i = 0; i < 4; i++) resolveSkill(world, owner, "ranker.r", "own", []);
  assert.deepEqual(seen, [0, 0, 1, 1]);
  assert.deepEqual(owner.skills["ranker.r"], { rank: 2, points: 0 });
  resolveSkill(world, mirri, "ranker.r", "copied", []);
  assert.equal(seen.at(-1), 2, "the copy resolves at the owner's q2");
  assert.equal(mirri.skills["ranker.r"], undefined, "a borrowed cast earns no tier");
});

test("Quick chain: Lirien answers Valbrand's attack with Crystal Ward and reflects half", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  const vBefore = valbrand.hp;
  const lBefore = lirien.hp;
  attack(world, "A", valbrand.uid, lirien.uid, null);
  const ward = giveSkill(world, "B", "lirien.e", "lirien");
  playSkill(world, "B", ward, lirien.uid);
  pass(world, "A");
  pass(world, "B");
  // The ward resolves first (last in, first out), then the cardless attack: 75 × 0.66 = 49.5, half reflected.
  assert.ok(valbrand.hp < vBefore, "Valbrand took the reflect");
  assert.ok(lBefore - lirien.hp < Math.round((49.5 * 100) / 129), "Lirien took less than a full hit");
});

test("normal skills cannot answer a chain", () => {
  const { world, ua, ub } = duel("valbrand", "lirien");
  attack(world, "A", ua.uid, ub.uid, null);
  const bolt = giveSkill(world, "B", "lirien.q", "lirien");
  assert.throws(() => playSkill(world, "B", bolt, ub.uid, [ua.uid]), /Quick/);
});

test("a dead hero stays in its lane and respawns full HP after 3 rounds", () => {
  const { world, ub } = duel("valbrand", "lirien");
  kill(world, ub, null);
  assert.equal(ub.respawnRound, 1 + RULES.respawnRounds);
  const advanceRound = () => {
    endTurn(world, world.state.turn);
    endTurn(world, world.state.turn);
  };
  advanceRound();
  advanceRound();
  assert.equal(world.state.round, 3);
  assert.equal(ub.respawnRound, 4, "still dead in round 3");
  advanceRound();
  assert.equal(world.state.round, 4);
  assert.equal(ub.respawnRound, null);
  assert.equal(ub.hp, ub.base.maxHp);
  assert.equal(ub.lane, 2);
});

test("plugins load from source text (eval), server side", () => {
  const host = contentHost();
  loadPluginSource(
    host,
    `return { id: "eval-test", statuses: [{ id: "eval.frozen", name: "Frozen", blocksActions: true }] };`,
    {},
  );
  const { world, ua, ub } = duel("valbrand", "lirien", host);
  ub.statuses.push({ id: "eval.frozen", turns: 1 });
  endTurn(world, "A");
  const bolt = giveSkill(world, "B", "lirien.q", "lirien");
  assert.throws(() => playSkill(world, "B", bolt, ub.uid, [ua.uid]), /khống chế/);
});

test("Copycat cannot be played against another Copycat (recursion block)", () => {
  const { world, ua } = duel("mirri", "mirri");
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  assert.throws(() => playSkill(world, "A", cid, ua.uid), /chưa dùng được/);
});

test("rewards from turn 2: a basic attack card every turn and an item or gold card every 3 turns", () => {
  const { world } = duel("valbrand", "lirien");
  const kinds = () => world.state.players.A.hand.map((c) => c.kind);
  world.state.players.A.hand = [];
  endTurn(world, "A");
  endTurn(world, "B");
  endTurn(world, "B");
  // A's second turn (round 2, B opened): one drawn card plus the free basic attack.
  assert.equal(world.state.players.A.turnsTaken, 2);
  assert.equal(kinds().length, 2);
  assert.ok(kinds().includes("attack"));
  // Empty the hand so the hand limit (10) does not burn the reward card.
  world.state.players.A.hand = [];
  const rewardsBefore = 0;
  // Round 2 opened with B, so A's turn ends the round and round 3 opens with A: A's 3rd turn.
  endTurn(world, "A");
  // A has now started its 3rd turn: one reward card (gold here, no item content is loaded yet).
  assert.equal(world.state.players.A.turnsTaken, 3);
  assert.equal(kinds().filter((k) => k === "gold" || k === "item").length, rewardsBefore + 1);
});

test("no limit of attacks per turn, and attack speed adds hits", () => {
  const { world, ua, ub } = duel("valbrand", "lirien");
  ub.base.maxHp = ub.hp = 5000;
  const hits = () => {
    const card = { cid: `atk-${world.state.nextId++}`, kind: "attack" as const };
    world.state.players.A.hand.push(card);
    const before = ub.hp;
    attack(world, "A", ua.uid, ub.uid, card.cid);
    pass(world, "B");
    pass(world, "A");
    return before - ub.hp;
  };
  const single = hits();
  for (let i = 0; i < 4; i++) assert.equal(hits(), single, "a fifth attack in the same turn still lands");
  ua.base.attackSpeed = 2;
  assert.equal(hits(), single * 2, "200% attack speed: two sure hits");
});

test("Mirri's Mirror: her next Q releases 25% of the stored damage, then stores only the Q's own damage", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  mirri.stacks[MIRROR] = 228;
  const before = valbrand.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [valbrand]);
  // Q q0: 70 magic vs 30 MR = 53.8 → 54. Release: 25% of 228 = 57 magic → 43.8 → 44.
  assert.equal(before - valbrand.hp, 54 + 44);
  assert.equal(mirri.stacks[MIRROR], 54, "the released damage is not stored again");
});

test("Mirri's Mirror is lost when she dies", () => {
  const { world, ua: mirri } = duel("mirri", "valbrand");
  mirri.stacks[MIRROR] = 300;
  kill(world, mirri, null);
  assert.equal(mirri.stacks[MIRROR], 0);
});

test("owner rule: Mirri's Q is weaker than her E at every tier, even on a low-HP target", () => {
  for (const rank of [0, 1, 2]) {
    for (const ap of [0, 300]) {
      const dealt = (skillId: string): number => {
        const { world, ua: mirri, ub: target } = duel("mirri", "valbrand");
        target.base.maxHp = target.hp = 300;
        mirri.base.ap = ap;
        mirri.skills[skillId] = { rank, points: 0 };
        mirri.stacks[MIRROR] = 0;
        const before = target.hp;
        resolveSkill(world, mirri, skillId, "own", [target]);
        return before - target.hp;
      };
      assert.ok(dealt("mirri.q") < dealt("mirri.e"), `q${rank}, AP ${ap}`);
    }
  }
});

test("Copycat q1: copies the R of any chosen enemy, not only the one opposite, at +20%", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  valbrand.lane = 1; // no longer opposite Mirri
  const q0 = giveSkill(world, "A", "mirri.r", "mirri");
  assert.throws(() => playSkill(world, "A", q0, mirri.uid, [valbrand.uid], [valbrand.uid]), /chưa dùng được/, "q0 needs an enemy opposite");
  mirri.skills["mirri.r"] = { rank: 1, points: 0 };
  const before = valbrand.hp;
  playSkill(world, "A", q0, mirri.uid, [valbrand.uid], [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  // Verdict off-lane: 60 + 12% of 450 = 114 true, not doubled; × 1.2 = 136.8 → 137.
  assert.equal(before - valbrand.hp, 137);
});

test("Copycat earns q1 from its first own cast", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  resolveSkill(world, mirri, "mirri.r", "own", [], [valbrand]);
  assert.deepEqual(mirri.skills["mirri.r"], { rank: 1, points: 0 });
});
