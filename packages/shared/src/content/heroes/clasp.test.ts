import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { hasStatus, kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Card, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { PARTS, takeCard } from "./clasp.ts";

const B = BALANCE.clasp;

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

test("Clasp Q Magnet Grab: steals the target's own skill card, pulls it opposite, then casts the stolen card as his own", () => {
  const { world, ua: clasp, ub: valbrand } = duel("clasp", "valbrand");
  const lirien = addUnit(world, "B", "lirien", 1);
  world.state.players.B.hand = [{ cid: "lq", kind: "skill", skillId: "lirien.q", heroId: "lirien" }];
  world.state.players.A.hand = [];
  const before = lirien.hp;
  resolveSkill(world, clasp, "clasp.q", "own", [lirien]);
  // The steal lands first: 1 Part = armor 36, MR 35. (50 + 0.5 × 36 + 0.5 × 35) = 85.5 magic through 36 MR = 62.9 → 63.
  assert.equal(before - lirien.hp, 63);
  assert.equal(clasp.stacks[PARTS], 1);
  assert.equal(clasp.base.armor, B.stats.armor + B.p1);
  assert.equal(clasp.base.mr, B.stats.mr + B.p1);
  assert.deepEqual(world.state.players.A.hand, [{ cid: "lq", kind: "skill", skillId: "lirien.q", heroId: "clasp", stolen: true }]);
  assert.equal(world.state.players.B.hand.length, 0);
  assert.equal(lirien.lane, 2, "pulled opposite Clasp");
  assert.equal(valbrand.lane, 1, "the enemy standing there swapped out");
  // Clasp casts Shard Bolt himself, paid from his side's pool; the stolen card vanishes after use.
  const mana = world.state.players.A.mana;
  playSkill(world, "A", "lq", clasp.uid, [lirien.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.equal(world.state.players.A.mana, mana - BALANCE.lirien.q0);
  assert.ok(lirien.hp < before - 63, "Shard Bolt hit");
  assert.equal(world.state.players.A.grave.some((c) => c.cid === "lq"), false);
  assert.equal(world.state.players.B.grave.some((c) => c.cid === "lq"), false);
  // An empty enemy hand: Q cannot be played.
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "clasp.q", "clasp"), clasp.uid, [lirien.uid]), /chưa dùng được/);
});

test("Stolen cards: an ordinary card joins the hand, a temp card vanishes, both count as Parts; another hero's card is no pull", () => {
  const { world, ua: clasp, ub: valbrand } = duel("clasp", "valbrand");
  const lirien = addUnit(world, "B", "lirien", 1);
  world.state.players.A.hand = [];
  world.state.players.B.hand = [{ cid: "atk", kind: "attack" }];
  resolveSkill(world, clasp, "clasp.q", "own", [valbrand]);
  world.state.players.B.hand = [{ cid: "tmp", kind: "skill", skillId: "lirien.e", heroId: "lirien", temp: true }];
  resolveSkill(world, clasp, "clasp.q", "own", [valbrand]);
  assert.deepEqual(world.state.players.A.hand, [{ cid: "atk", kind: "attack" }]);
  assert.equal(clasp.stacks[PARTS], 2);
  assert.equal(lirien.lane, 1, "Lirien's card stolen while aiming at Valbrand: nobody is pulled");
  assert.equal(valbrand.lane, 2);
});

test("Clasp E Overload Clamp: negates an enemy R on the chain, takes the card from the graveyard and stuns its caster", () => {
  const { world, ua: clasp, ub: lirien } = duel("clasp", "lirien");
  endTurn(world, "A");
  world.state.players.A.hand = [];
  const hp = clasp.hp;
  playSkill(world, "B", giveSkill(world, "B", "lirien.r", "lirien"), lirien.uid);
  const card = world.state.players.B.grave.at(-1) as Card;
  const mana = world.state.players.A.mana;
  playSkill(world, "A", giveSkill(world, "A", "clasp.e", "clasp"), clasp.uid);
  pass(world, "B");
  pass(world, "A");
  assert.equal(clasp.hp, hp, "Shardfall is negated");
  assert.equal(world.state.players.A.mana, mana - B.e0);
  assert.ok(hasStatus(lirien, "stun"), "its caster is stunned");
  const turns = lirien.statuses.find((s) => s.id === "stun")?.turns ?? 0;
  assert.ok(turns === 1 || turns === 2, "1 + 0.0006 × 500 = 1.3 turns (X,Y)");
  assert.deepEqual(world.state.players.A.hand, [{ cid: card.cid, kind: "skill", skillId: "lirien.r", heroId: "clasp", stolen: true }]);
  assert.equal(world.state.players.B.grave.some((c) => c.cid === card.cid), false);
  assert.equal(clasp.stacks[PARTS], 1);
});

test("Overload Clamp answers only an enemy skill, never a basic attack", () => {
  const { world, ua: clasp, ub: lirien } = duel("clasp", "lirien");
  endTurn(world, "A");
  const atk = `atk-${world.state.nextId++}`;
  world.state.players.B.hand.push({ cid: atk, kind: "attack" });
  attack(world, "B", lirien.uid, clasp.uid, atk);
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "clasp.e", "clasp"), clasp.uid), /chưa dùng được/);
});

test("Clasp R Static Burst: magic on every enemy, Silence, the opponent discards 2 cards that are not temporary", () => {
  const { world, ua: clasp, ub: lirien } = duel("clasp", "lirien");
  const pyrra = addUnit(world, "B", "pyrra", 1);
  const temp: Card = { cid: "tmp", kind: "skill", skillId: "lirien.q", heroId: "lirien", temp: true };
  world.state.players.B.hand = [{ cid: "a1", kind: "attack" }, { cid: "a2", kind: "attack" }, { cid: "a3", kind: "attack" }, temp];
  const grave = world.state.players.B.grave.length;
  const before = lirien.hp;
  resolveSkill(world, clasp, "clasp.r", "own", []);
  // 40 + 0.1 × 500 = 90 magic through Lirien's 36 MR = 66.2 → 66.
  assert.equal(before - lirien.hp, 66);
  assert.ok(hasStatus(lirien, "silence") && hasStatus(pyrra, "silence"));
  assert.equal(world.state.players.B.hand.length, 2);
  assert.ok(world.state.players.B.hand.includes(temp), "temporary cards are never discarded");
  assert.equal(world.state.players.B.grave.length, grave + 2);
});

test("Spare Parts: only Clasp gains them, dying loses half; a borrowed Magnet Grab steals for its caster", () => {
  const { world, ua: clasp, ub: valbrand } = duel("clasp", "valbrand");
  for (let i = 0; i < 3; i++) takeCard(world, clasp, { cid: `g${i}`, kind: "attack" }, "B");
  assert.equal(clasp.base.armor, B.stats.armor + 3 * B.p1);
  kill(world, clasp, valbrand);
  assert.equal(clasp.stacks[PARTS], 2, "3 - floor(3 × 50%)");
  assert.equal(clasp.base.armor, B.stats.armor + 2 * B.p1);
  assert.equal(clasp.base.mr, B.stats.mr + 2 * B.p1);
  // Valbrand casting a stolen Magnet Grab: the card goes to B's hand as Valbrand's stolen card, no Parts for anyone.
  world.state.players.A.hand = [{ cid: "cq", kind: "skill", skillId: "clasp.e", heroId: "clasp" }];
  world.state.players.B.hand = [];
  const thief = addUnit(world, "B", "valbrand", 1);
  resolveSkill(world, thief, "clasp.q", "stolen", []);
  assert.deepEqual(world.state.players.B.hand, [{ cid: "cq", kind: "skill", skillId: "clasp.e", heroId: "valbrand", stolen: true }]);
  assert.equal(thief.stacks[PARTS], undefined);
});

test("Overload Clamp takes exactly the played card (ChainLink.cardCid): a temp card's link takes nothing, even with an older copy in the graveyard", () => {
  const { world, ua: clasp, ub: lirien } = duel("clasp", "lirien");
  endTurn(world, "A");
  world.state.players.A.hand = [];
  const old = { cid: "old-q", kind: "skill" as const, skillId: "lirien.q", heroId: "lirien" };
  world.state.players.B.grave.push(old);
  const temp = `temp-${world.state.nextId++}`;
  world.state.players.B.hand.push({ cid: temp, kind: "skill", skillId: "lirien.q", heroId: "lirien", temp: true });
  playSkill(world, "B", temp, lirien.uid, [clasp.uid]);
  playSkill(world, "A", giveSkill(world, "A", "clasp.e", "clasp"), clasp.uid);
  pass(world, "B");
  pass(world, "A");
  assert.deepEqual(world.state.players.A.hand, [], "nothing taken (was: the older Shardfall in the graveyard)");
  assert.ok(world.state.players.B.grave.includes(old));
  assert.ok(hasStatus(lirien, "stun"), "the caster is still stunned");
});
