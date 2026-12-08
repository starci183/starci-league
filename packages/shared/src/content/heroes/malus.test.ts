import assert from "node:assert/strict";
import { test } from "node:test";
import { pickTargets, resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, emit, hasStatus, kill, mitigate, tokenOf } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { TOKEN_LANE, type Side, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { APPLES, ATE_ON, BLOOM, BLOOM_HP, BOUNCE_SKILL, GUARDIAN, POLLEN, TREE } from "./malus.ts";


/**
 * Ends a side's turn (discarding its first lasting cards when the End Phase asks for it, hand limit 6); when the next turn
 * waits in its Draw Phase (owner, 2026-12-02), takes the `deck` choice so the turn goes on as the old "draw 1" did (also for a
 * turn still waiting there, after a summon round).
 */
const endTurn = (world: World, side: Side): void => {
  if (world.state.step === "draw" && world.state.turn === side) chooseDraw(world, side, { kind: "deck" });
  endTurnRaw(world, side);
  const pending = world.state.pendingDiscard;
  if (pending?.side === side) {
    const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
    discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
  }
  if (world.state.step === "draw" && !world.state.winner) chooseDraw(world, world.state.turn, { kind: "deck" });
};

const B = BALANCE.malus;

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

const addUnit = (world: World, side: Side, heroId: string, lane: 0 | 1 | 3 | 4): Unit => {
  const hero = world.host.heroes.get(heroId);
  if (!hero) throw new Error(heroId);
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

/** A side's Standby Phase effects: the `standby` event, then both sides pass on any trigger link it put on the chain. */
const standby = (world: World, side: Side): void => {
  emit(world, { type: "standby", side });
  const first = world.state.priority;
  if (!first) return;
  pass(world, first);
  pass(world, first === "A" ? "B" : "A");
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};

const heal = (unit: Unit): number => Math.min(B.p2 + B.p3 * unit.base.maxHp, unit.base.maxHp - unit.hp);

test("Harvest: each own Standby replaces unused Apples with exactly one; enemy Standby never refills it", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  assert.equal(malus.stacks[APPLES], 1, "the first Standby is immediately useful");
  emit(world, { type: "turnStart", side: "A" });
  assert.equal(malus.stacks[APPLES], 1, "turnStart is bookkeeping only");
  standby(world, "A");
  standby(world, "A");
  assert.equal(malus.stacks[APPLES], 1, "unused Apples never stockpile");
  applyStatus(world, malus, "root", 1, mirri.uid);
  assert.equal(malus.stacks[APPLES], 0);
  emit(world, { type: "turnStart", side: "A" });
  standby(world, "B");
  assert.equal(malus.stacks[APPLES], 0, "only own Standby refills the Apple");
  standby(world, "A");
  assert.equal(malus.stacks[APPLES], 1);
  kill(world, malus, mirri);
  assert.equal(malus.stacks[APPLES], 0, "a dead carrier cannot store an Apple across rounds");
});

test("Harvest: unused Apples expire at round end for either turn order, before the next own Standby", () => {
  for (const side of ["A", "B"] as const) {
    for (const round of [1, 2]) {
      const { world, ua, ub } = duel(side === "A" ? "malus" : "mirri", side === "B" ? "malus" : "mirri");
      const malus = side === "A" ? ua : ub;
      world.state.round = round;
      standby(world, side);
      const first = round === 1 ? "A" : "B";
      emit(world, { type: "turnEnd", side: first });
      assert.equal(malus.stacks[APPLES], 1, "the first turn ending is not the round ending");
      emit(world, { type: "turnEnd", side: first === "A" ? "B" : "A" });
      assert.equal(malus.stacks[APPLES], 0, "unused Apple expires at the second turn's end");
      world.state.round++;
      standby(world, side === "A" ? "B" : "A");
      assert.equal(malus.stacks[APPLES], 0, "no old Apple is available before own Standby");
      standby(world, side);
      assert.equal(malus.stacks[APPLES], 1);
    }
  }
});

test("Harvest: the first ally control consumes the team's sole Apple, heals and marks; only own Standby enables another cleanse", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  assert.equal(malus.stacks[APPLES], 1);
  ally.hp = 260;
  const expected = 260 + Math.round(heal(ally));
  applyStatus(world, ally, "stun", 1, mirri.uid, "mirri.q");
  assert.equal(hasStatus(ally, "stun"), false, "the Stun is eaten at once");
  assert.equal(ally.hp, expected);
  assert.equal(malus.stacks[APPLES], 0);
  const pollen = mirri.statuses.find((s) => s.id === POLLEN);
  assert.ok(pollen && pollen.sourceUid === malus.uid, "the caster carries Phấn Hoa");
  assert.equal(pollen.turns, B.p4);
  applyStatus(world, ally, "silence", 1, mirri.uid, "mirri.q");
  assert.equal(hasStatus(ally, "silence"), true, "the second crowd control of the turn is not eaten");
  assert.equal(malus.stacks[APPLES], 0);
  // Every ally competes for the same Apple, including Malus.
  applyStatus(world, malus, "root", 1, mirri.uid);
  assert.equal(hasStatus(malus, "root"), true, "the first ally already ate the only Apple");
  // A debuff that is not control is never eaten.
  applyStatus(world, malus, "grievous", 2, mirri.uid);
  assert.equal(hasStatus(malus, "grievous"), true);
  endTurn(world, "A");
  assert.notEqual(ally.stacks[ATE_ON], undefined);
  applyStatus(world, ally, "stun", 1, mirri.uid);
  assert.equal(hasStatus(ally, "stun"), true, "enemy turn does not replenish the Apple");
  endTurn(world, "B");
  endTurn(world, "B");
  assert.equal(malus.stacks[APPLES], 1, "next own Standby supplies one fresh Apple");
  applyStatus(world, ally, "stun", 1, mirri.uid);
  assert.equal(hasStatus(ally, "stun"), false, "the next fresh Apple cleanses again");
  assert.equal(malus.stacks[APPLES], 0);
});

test("Harvest: no Apple, no cleanse; a dead Malus eats nothing; an Isolated ally cannot eat; a spell's control is eaten without a Pollen", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  const other = addUnit(world, "A", "pyrra", 3);
  malus.stacks[APPLES] = 0;
  applyStatus(world, ally, "stun", 1, mirri.uid);
  assert.equal(hasStatus(ally, "stun"), true, "no Apple: the Stun stays");
  assert.equal(hasStatus(mirri, POLLEN), false);
  malus.stacks[APPLES] = 1;
  applyStatus(world, other, "isolated", 2, mirri.uid);
  applyStatus(world, other, "stun", 1, mirri.uid);
  assert.equal(hasStatus(other, "stun"), true, "Isolated: no ally help, no Apple");
  // A spell has no source unit: the control is the enemy's, so it is eaten, but nobody gets the Pollen.
  const third = addUnit(world, "A", "seluna", 4);
  applyStatus(world, third, "root", 1, undefined, "root");
  assert.equal(hasStatus(third, "root"), false);
  assert.equal(hasStatus(mirri, POLLEN), false);
  standby(world, "A");
  kill(world, malus, mirri);
  const late = addUnit(world, "A", "solenne", 0);
  applyStatus(world, late, "stun", 1, mirri.uid);
  assert.equal(hasStatus(late, "stun"), true, "Malus is down: nothing is eaten");
});

test("Bùng Phấn: on a Phấn Hoa carrier it deals q1 magic, removes the mark and Silences q3 turns; without the mark only the damage", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const other = addUnit(world, "B", "valbrand", 3);
  applyStatus(world, mirri, POLLEN, B.p4, malus.uid);
  const before = mirri.hp;
  resolveSkill(world, malus, "malus.q", "own", [mirri]);
  assert.equal(before - mirri.hp, Math.round(mitigate(mirri, B.q1, "magic")));
  assert.equal(hasStatus(mirri, POLLEN), false, "the mark is consumed");
  assert.equal(mirri.statuses.find((s) => s.id === "silence")?.turns, B.q3);
  const otherHp = other.hp;
  resolveSkill(world, malus, "malus.q", "own", [other]);
  assert.equal(otherHp - other.hp, Math.round(mitigate(other, B.q1, "magic")));
  assert.equal(hasStatus(other, "silence"), false, "no mark: damage only");
  assert.equal(hasStatus(other, "stun"), false, "v4: Q no longer Stuns");
});

test("Blossom Ward refuses an otherwise valid Quick answer without Apples, preserving the card and mana", () => {
  for (const apples of [undefined, 0]) {
    const { world, ua: mirri, ub: malus } = duel("mirri", "malus");
    if (apples === undefined) delete malus.stacks[APPLES];
    else malus.stacks[APPLES] = apples;
    const ward = giveSkill(world, "B", "malus.e", "malus");
    attack(world, "A", mirri.uid, malus.uid, giveAttack(world, "A"));
    const before = structuredClone(world.state);
    assert.throws(() => playSkill(world, "B", ward, malus.uid, [malus.uid]), /chưa dùng được/);
    assert.deepEqual(world.state, before, "refused play changes no game state");
    resolveSkill(world, malus, "malus.e", "own", [malus]);
    assert.equal(malus.shield, 0, "direct resolution cannot create a shield without an Apple either");
    assert.equal(hasStatus(malus, BLOOM), false);
    assert.equal(malus.stacks[APPLES], apples);
  }
});

test("Blossom Ward spends the round's only Apple, leaving no auto-cleanse for that ally", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  malus.stacks[APPLES] = 1;
  resolveSkill(world, malus, "malus.e", "own", [ally]);
  assert.equal(malus.stacks[APPLES], 0);
  assert.equal(ally.shield, B.e1);
  assert.equal(ally.stacks[ATE_ON], undefined, "turning an Apple into a shield is not eating it");
  applyStatus(world, ally, "root", 1, mirri.uid);
  assert.equal(hasStatus(ally, "root"), true, "E and auto-cleanse compete for the same Apple");
  assert.equal(malus.stacks[APPLES], 0);
});

test("Blossom Ward does nothing if Harvest eats its last Apple before the queued ward resolves", () => {
  const { world, ua: mirri, ub: malus } = duel("mirri", "malus");
  const ally = addUnit(world, "B", "valbrand", 1);
  malus.stacks[APPLES] = 1;
  const ward = giveSkill(world, "B", "malus.e", "malus");
  attack(world, "A", mirri.uid, malus.uid, giveAttack(world, "A"));
  playSkill(world, "B", ward, malus.uid, [malus.uid]);
  applyStatus(world, ally, "root", 1, mirri.uid);
  assert.equal(malus.stacks[APPLES], 0);
  pass(world, "A");
  pass(world, "B");
  assert.equal(malus.stacks[APPLES], 0, "no negative Apple balance");
  assert.equal(malus.shield, 0);
  assert.equal(hasStatus(malus, BLOOM), false);
  assert.equal(malus.hp, B.stats.maxHp - Math.round(mitigate(malus, BALANCE.mirri.stats.ad, "magic")));
  assert.equal(mirri.hp, mirri.base.maxHp, "no ward means no burst");
});

test("Blossom Ward spends the only Apple: Bloom Shield 90; when a hit breaks it the breaker takes the unchanged 60 magic burst", () => {
  const { world, ua: mirri, ub: malus } = duel("mirri", "malus");
  malus.stacks[APPLES] = 1;
  const ward = giveSkill(world, "B", "malus.e", "malus");
  attack(world, "A", mirri.uid, malus.uid, giveAttack(world, "A"));
  playSkill(world, "B", ward, malus.uid, [malus.uid]);
  pass(world, "A");
  pass(world, "B");
  assert.equal(malus.stacks[APPLES], 0, "the only Apple became the shield");
  // Mirri's hit is absorbed by the Bloom; the remaining shield has not burst yet.
  const hit = Math.round(mitigate(malus, BALANCE.mirri.stats.ad, "magic"));
  assert.equal(malus.hp, B.stats.maxHp);
  assert.equal(malus.stacks[BLOOM_HP], B.e1 - hit);
  assert.equal(hasStatus(malus, BLOOM), true);
  const mirriHp = mirri.hp;
  dealDamage(world, mirri, malus, 100, "true", null);
  assert.equal(hasStatus(malus, BLOOM), false);
  assert.equal(malus.hp, B.stats.maxHp - (100 - (B.e1 - hit)));
  assert.equal(mirriHp - mirri.hp, Math.round(mitigate(mirri, B.e3, "magic")), "the burst hits the one who broke it");
  assert.equal(malus.stacks[APPLES], 0, "breaking the shield spends no additional Apple");
  const spare = giveSkill(world, "B", "malus.e", "malus");
  assert.throws(() => playSkill(world, "B", spare, malus.uid, [malus.uid]), /chưa dùng được|Chưa tới/, "nothing aims at an ally");
});

test("Vườn Thiêng: a tree (r2 HP) in the summon slot for r1 own turns; it never strikes; while it stands an eaten control bounces onto its caster", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  malus.stacks[APPLES] = 1;
  resolveSkill(world, malus, "malus.r", "own", []);
  const tree = tokenOf(world, "A");
  assert.ok(tree && tree.token && tree.lane === TOKEN_LANE && tree.heroId === TREE);
  assert.equal(tree.hp, B.r2);
  assert.equal(tree.expiresTurns, B.r1);
  assert.equal(hasStatus(tree, GUARDIAN), true);
  const mirriHp = mirri.hp;
  standby(world, "A");
  assert.equal(mirri.hp, mirriHp, "v4: the tree never strikes");
  assert.equal(world.state.turn, "A");
  applyStatus(world, ally, "stun", 1, mirri.uid, "mirri.q");
  assert.equal(hasStatus(ally, "stun"), false);
  const bounced = mirri.statuses.find((s) => s.id === "stun");
  assert.ok(bounced, "the Stun bounced onto Mirri");
  assert.equal(bounced.turns, 1, "same duration: Mirri's side is not acting now");
  assert.equal(bounced.skillId, BOUNCE_SKILL);
  assert.equal(hasStatus(mirri, POLLEN), true);
  // The tree expires after r1 of its side's turn ends.
  let ownEnds = 0;
  while (tokenOf(world, "A") && ownEnds < 10) {
    const side = world.state.turn;
    endTurn(world, side);
    if (side === "A") ownEnds++;
  }
  assert.equal(ownEnds, B.r1, "the tree withers after r1 own turns");
});

test("Vườn Thiêng: the bounce takes the acting side's current turn into account; no bounce once the tree is cut down", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  malus.stacks[APPLES] = 1;
  resolveSkill(world, malus, "malus.r", "own", []);
  endTurn(world, "A");
  assert.equal(world.state.turn, "B");
  // Mirri Stuns in her own turn: the bounced Stun gets one more turn so it still costs her a whole turn.
  applyStatus(world, ally, "stun", 1, mirri.uid);
  assert.equal(mirri.statuses.find((s) => s.id === "stun")?.turns, 2);
  mirri.statuses = mirri.statuses.filter((s) => s.id !== "stun");
  const tree = tokenOf(world, "A");
  assert.ok(tree);
  dealDamage(world, mirri, tree, 1000, "true", null);
  assert.equal(tokenOf(world, "A"), null);
  assert.equal(world.state.players.A.livesLost, 0, "a token never costs a life");
  endTurn(world, "B");
  endTurn(world, "B");
  applyStatus(world, ally, "stun", 1, mirri.uid);
  assert.equal(hasStatus(ally, "stun"), false, "the Apple still eats");
  assert.equal(hasStatus(mirri, "stun"), false, "no tree, no bounce");
  assert.equal(hasStatus(mirri, POLLEN), true, "the Pollen still lands");
});

test("Vườn Thiêng tree: any basic attack may hit it, single-target skills may not, all-enemy skills do", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  resolveSkill(world, malus, "malus.r", "own", []);
  const tree = tokenOf(world, "A");
  assert.ok(tree);
  assert.deepEqual(pickTargets(world, mirri, { kind: "oneEnemy" }, [tree]), [], "a single-target skill cannot pick the tree");
  assert.ok(pickTargets(world, mirri, { kind: "allEnemies" }, []).includes(tree), "an all-enemy skill hits it");
  endTurn(world, "A");
  attack(world, "B", mirri.uid, tree.uid, giveAttack(world, "B"));
  pass(world, "A");
  pass(world, "B");
  assert.equal(tree.hp, B.r2 - Math.round(BALANCE.mirri.stats.ad), "no MR: Mirri's 62 magic lands whole");
});

test("Malus vs Malus with two trees: a control bounces once and stops (a bounced control never bounces again)", () => {
  const { world, ua: malusA, ub: malusB } = duel("malus", "malus");
  const ally = addUnit(world, "A", "valbrand", 1);
  const foe = addUnit(world, "B", "mirri", 1);
  malusA.stacks[APPLES] = 1;
  malusB.stacks[APPLES] = 1;
  resolveSkill(world, malusA, "malus.r", "own", []);
  resolveSkill(world, malusB, "malus.r", "own", []);
  applyStatus(world, ally, "stun", 1, foe.uid);
  assert.equal(hasStatus(ally, "stun"), false, "A's ally ate it");
  assert.equal(hasStatus(foe, "stun"), false, "the bounce landed on Mirri and B's Apple ate it, without bouncing back");
  assert.equal(hasStatus(foe, POLLEN), true, "Mirri carries A's Pollen");
  assert.equal(hasStatus(malusA, POLLEN), true, "the bounce came from A's planter: B's Apple marks him");
  assert.equal(hasStatus(malusA, "stun"), false, "nothing bounced back onto A");
  assert.equal(malusA.stacks[APPLES], 0);
  assert.equal(malusB.stacks[APPLES], 0);
});

test("Malus Q and E stay within 10 percent on the net-HP balance benchmark", () => {
  const { world, ua: malus, ub: enemy } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  enemy.base.mr = 32;
  enemy.base.maxHp = 2000;
  ally.base.maxHp = 450;
  for (const ap of [0, 100]) {
    malus.base.ap = ap;
    enemy.hp = enemy.base.maxHp;
    resolveSkill(world, malus, "malus.q", "own", [enemy]);
    const q = enemy.base.maxHp - enemy.hp;
    ally.hp = ally.base.maxHp - 100;
    const appleHeal = Math.round(heal(ally));
    standby(world, "A");
    resolveSkill(world, malus, "malus.e", "own", [ally]);
    const shield = ally.shield;
    const enemyHp = enemy.hp;
    dealDamage(world, enemy, ally, shield, "true", null);
    const e = shield + enemyHp - enemy.hp - appleHeal;
    assert.ok(Math.abs(q - e) / q <= 0.1, `AP ${ap}: Q ${q}, E ${e}`);
  }
});

test("Copy and steal: Mirri copying Vườn Thiêng gets a bare tree (no Malus on her side, nothing bounces); Clasp's stolen Bùng Phấn Silences any Pollen carrier", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  resolveSkill(world, mirri, "malus.r", "copied", []);
  const tree = tokenOf(world, "B");
  assert.ok(tree && tree.heroId === TREE);
  applyStatus(world, mirri, "stun", 1, malus.uid);
  assert.equal(hasStatus(mirri, "stun"), true, "Mirri has no Apples: her tree has nothing to bounce");
  assert.equal(hasStatus(malus, "stun"), false);
  const clasp = addUnit(world, "B", "clasp", 3);
  const ally = addUnit(world, "A", "valbrand", 1);
  malus.stacks[APPLES] = 0;
  applyStatus(world, ally, POLLEN, B.p4, "someone");
  resolveSkill(world, clasp, "malus.q", "stolen", [ally]);
  assert.equal(hasStatus(ally, POLLEN), false);
  assert.equal(hasStatus(ally, "silence"), true, "a stolen Q reads any Pollen");
  // A recycled Q (Cinderclaw's Shell) has no crowd control: the mark waits for a real Q.
  const foe = addUnit(world, "B", "valbrand", 4);
  applyStatus(world, foe, POLLEN, B.p4, malus.uid);
  resolveSkill(world, malus, "malus.q", "recycled", [foe]);
  assert.equal(hasStatus(foe, POLLEN), true);
  assert.equal(hasStatus(foe, "silence"), false);
});
