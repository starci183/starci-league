import assert from "node:assert/strict";
import { test } from "node:test";
import { pickTargets, resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, emit, hasStatus, kill, mitigate, tokenOf } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, heroAction, pass, playSkill, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { TOKEN_LANE, type Side, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { DAWNGUARD } from "./solenne.ts";
import { APPLES, BLOOM, BLOOM_HP, GUARDIAN, GUARDIAN_STRIKES, TREE } from "./malus.ts";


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

test("Harvest: +1 Apple in each own Standby Phase, none in the enemy's; giving one heals 25 + 4% max HP and removes the Stun, once per turn", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  const start = malus.stacks[APPLES] ?? 0;
  emit(world, { type: "turnStart", side: "A" });
  assert.equal(malus.stacks[APPLES] ?? 0, start, "turnStart is bookkeeping only: no Apple");
  standby(world, "A");
  standby(world, "B");
  standby(world, "A");
  assert.equal(malus.stacks[APPLES], start + 2 * B.p1);
  ally.hp = 260;
  applyStatus(world, ally, "stun", 1, mirri.uid);
  applyStatus(world, ally, "grievous", 2, mirri.uid);
  heroAction(world, "A", malus.uid, "giveApple", [ally.uid]);
  // Grievous halves heals: round((25 + 0.04 × max HP) × 0.5); the Stun (crowd control) goes first, Grievous stays.
  assert.equal(ally.hp, 260 + Math.round((B.p2 + B.p3 * ally.base.maxHp) * 0.5));
  assert.equal(hasStatus(ally, "stun"), false);
  assert.equal(hasStatus(ally, "grievous"), true);
  assert.equal(malus.stacks[APPLES], start + 2 * B.p1 - 1);
  assert.throws(() => heroAction(world, "A", malus.uid, "giveApple", [ally.uid]), /Mỗi lượt chỉ trao 1 Táo/);
  assert.throws(() => heroAction(world, "A", malus.uid, "giveApple", [malus.uid]));
});

test("Rootgrasp: 40 magic; Stun 0,4 + 0,1 per Apple held, so 6 Apples Stun for sure and are not spent; dying loses every Apple", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  malus.stacks[APPLES] = 6;
  const before = mirri.hp;
  resolveSkill(world, malus, "malus.q", "own", [mirri]);
  assert.equal(before - mirri.hp, Math.round(mitigate(mirri, B.q1, "magic")));
  assert.equal(mirri.statuses.find((s) => s.id === "stun")?.turns, 1, "0,4 + 0,1 × 6 = 1,0: one sure turn");
  assert.equal(malus.stacks[APPLES], 6);
  kill(world, malus, mirri);
  assert.equal(malus.stacks[APPLES], 0);
});

test("Blossom Ward answers an attack on an ally: Bloom Shield 80; when a hit breaks it the breaker takes the 60 magic burst", () => {
  const { world, ua: mirri, ub: malus } = duel("mirri", "malus");
  const ward = giveSkill(world, "B", "malus.e", "malus");
  attack(world, "A", mirri.uid, malus.uid, giveAttack(world, "A"));
  playSkill(world, "B", ward, malus.uid, [malus.uid]);
  pass(world, "A");
  pass(world, "B");
  // Mirri's 62 magic into 33 MR = 46.6 → 47, all absorbed by the Bloom: 80 − 47 = 33 left, no burst yet.
  const hit = Math.round(mitigate(malus, BALANCE.mirri.stats.ad, "magic"));
  assert.equal(malus.hp, B.stats.maxHp);
  assert.equal(malus.stacks[BLOOM_HP], B.e1 - hit);
  assert.equal(hasStatus(malus, BLOOM), true);
  const mirriHp = mirri.hp;
  dealDamage(world, mirri, malus, 100, "true", null);
  assert.equal(hasStatus(malus, BLOOM), false);
  assert.equal(malus.hp, B.stats.maxHp - (100 - (B.e1 - hit)));
  assert.equal(mirriHp - mirri.hp, Math.round(mitigate(mirri, B.e3, "magic")), "the burst hits the one who broke it");
  const spare = giveSkill(world, "B", "malus.e", "malus");
  assert.throws(() => playSkill(world, "B", spare, malus.uid, [malus.uid]), /chưa dùng được|Chưa tới/, "nothing aims at an ally");
});

test("Orchard Guardian: a tree in the summon slot strikes 110 magic on the enemy opposite Malus in his next 2 own Standby Phases (a trigger link), then a random enemy, then withers", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const other = addUnit(world, "B", "valbrand", 4);
  resolveSkill(world, malus, "malus.r", "own", []);
  // The Guardian is a token now (was a status on Malus before the engine had a summon slot).
  const tree = tokenOf(world, "A");
  assert.ok(tree && tree.token && tree.lane === TOKEN_LANE && tree.heroId === TREE);
  assert.equal(tree.hp, B.r4);
  assert.equal(tree.stacks[GUARDIAN_STRIKES], B.r1);
  assert.equal(hasStatus(malus, GUARDIAN), false);
  const before = mirri.hp;
  standby(world, "B");
  assert.equal(mirri.hp, before, "the enemy's Standby does nothing");
  emit(world, { type: "standby", side: "A" });
  const link = world.state.chain.at(-1);
  assert.ok(link?.trigger && link.casterUid === tree.uid && link.targetUids[0] === mirri.uid, "the strike waits on the chain, aimed at Mirri");
  assert.equal(mirri.hp, before, "nothing before it resolves");
  pass(world, "B");
  pass(world, "A");
  assert.equal(before - mirri.hp, Math.round(mitigate(mirri, B.r2, "magic")));
  // The enemy opposite is gone: the second strike finds the other enemy.
  kill(world, mirri, malus);
  const otherHp = other.hp;
  standby(world, "A");
  assert.equal(otherHp - other.hp, Math.round(mitigate(other, B.r2, "magic")));
  assert.equal(tokenOf(world, "A"), null, "out of strikes: the tree leaves the board");
  assert.equal(world.state.players.A.livesLost, 0, "a token never costs a life");
  standby(world, "A");
  assert.equal(otherHp - other.hp, Math.round(mitigate(other, B.r2, "magic")), "no third strike");
});

test("Orchard Guardian tree: any basic attack may hit it, single-target skills may not, all-enemy skills do; it outlives Malus", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  resolveSkill(world, malus, "malus.r", "own", []);
  const tree = tokenOf(world, "A");
  assert.ok(tree);
  assert.deepEqual(pickTargets(world, mirri, { kind: "oneEnemy" }, [tree]), [], "a single-target skill cannot pick the tree");
  assert.ok(pickTargets(world, mirri, { kind: "allEnemies" }, []).includes(tree), "an all-enemy skill hits it");
  endTurn(world, "A");
  // Mirri is a mage (basic attack: the enemy opposite), yet she may hit the tree.
  attack(world, "B", mirri.uid, tree.uid, giveAttack(world, "B"));
  pass(world, "A");
  pass(world, "B");
  assert.equal(tree.hp, B.r4 - Math.round(BALANCE.mirri.stats.ad), "no MR: Mirri's 62 magic lands whole");
  // Malus falls, the tree stays and strikes opposite his lane.
  kill(world, malus, mirri);
  assert.equal(tokenOf(world, "A"), tree);
  standby(world, "A");
  assert.equal(mirri.base.maxHp - mirri.hp, Math.round(mitigate(mirri, B.r2, "magic")));
  // Cut down: it leaves the board and A loses only Malus's life.
  dealDamage(world, mirri, tree, 1000, "true", null);
  assert.equal(tokenOf(world, "A"), null);
  assert.equal(world.state.units.includes(tree), false);
  assert.equal(world.state.players.A.livesLost, 1);
});

test("Trao Táo cleanses by the harmful label: a harmless status placed by an enemy stays, a harmful one goes", () => {
  const { world, ua: malus, ub: mirri } = duel("malus", "mirri");
  const ally = addUnit(world, "A", "valbrand", 1);
  malus.stacks[APPLES] = 1;
  applyStatus(world, ally, DAWNGUARD, 2, mirri.uid);
  applyStatus(world, ally, "shred", 2, mirri.uid);
  heroAction(world, "A", malus.uid, "giveApple", [ally.uid]);
  assert.equal(hasStatus(ally, "shred"), false, "Rã Giáp is harmful");
  assert.equal(hasStatus(ally, DAWNGUARD), true, "Dawnguard is a buff, whoever placed it");
});
