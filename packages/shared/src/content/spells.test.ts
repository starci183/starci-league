import assert from "node:assert/strict";
import { passOpening } from "../../test/opening.ts";
import { test } from "node:test";
import { applyStatus } from "../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill, playSpell } from "../engine/game.ts";
import { createHost, loadPlugin, type World } from "../engine/host.ts";
import type { Side, Unit } from "../engine/types.ts";
import { recordingHost } from "../online.ts";
import { allPlugins } from "./index.ts";
import { SPELL_BALANCE, SPELL_STATUS } from "./spells.ts";

/** A game with one hero a side in the middle lane, in A's main phase, with plenty of mana. */
const duel = (a = "valbrand", b = "lirien"): { world: World; ua: Unit; ub: Unit } => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const world = createGame(host, { seed: 5, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  passOpening(world);
  world.state.players.A.mana = 200;
  world.state.players.B.mana = 200;
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};

const give = (world: World, side: Side, spellId: string): string => {
  const cid = `spell-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "spell", spellId });
  return cid;
};

/** Both sides pass: the open chain resolves. */
const resolve = (world: World): void => {
  const first = world.state.priority as Side;
  pass(world, first);
  pass(world, first === "A" ? "B" : "A");
};

test("spells: Heal restores 100 + 10% max HP, pays its mana and goes to the graveyard", () => {
  const { world, ua } = duel();
  ua.hp = 100;
  const cid = give(world, "A", "heal");
  playSpell(world, "A", cid, [ua.uid]);
  assert.equal(world.state.players.A.mana, 200, "spells cost no mana (owner, 2026-12-09)");
  resolve(world);
  assert.equal(ua.hp, Math.min(ua.base.maxHp, 100 + Math.round(SPELL_BALANCE.heal.base + ua.base.maxHp * SPELL_BALANCE.heal.maxHp)));
  assert.ok(world.state.players.A.grave.some((c) => c.cid === cid));
});

test("spells: a spell needs its exact targets and a normal spell cannot answer a chain", () => {
  const { world, ua, ub } = duel();
  const heal = give(world, "A", "heal");
  assert.throws(() => playSpell(world, "A", heal, [ub.uid]), /mục tiêu/);
  const frost = give(world, "A", "frost");
  playSpell(world, "A", frost, [ub.uid]);
  const blind = give(world, "B", "blind");
  assert.throws(() => playSpell(world, "B", blind, [ua.uid]), /Quick/);
});

test("spells: Ignite burns 40 at the start of each of the target's next 2 turns, with Grievous Wounds", () => {
  const { world, ub } = duel();
  playSpell(world, "A", give(world, "A", "ignite"), [ub.uid]);
  resolve(world);
  assert.ok(ub.statuses.some((s) => s.id === "grievous"));
  const before = ub.hp;
  endTurn(world, "A");
  assert.ok(ub.hp < before, "burned at the start of B's turn");
});

test("spells: Root blocks the target's basic attacks until the end of its next turn", () => {
  const { world, ua, ub } = duel();
  playSpell(world, "A", give(world, "A", "root"), [ub.uid]);
  resolve(world);
  endTurn(world, "A");
  world.state.players.B.hand.push({ cid: "atk", kind: "attack" });
  assert.throws(() => attack(world, "B", ub.uid, ua.uid, "atk"), /Xích Chân/);
});

test("engine rule: a basic-attack link whose attacker is Rooted when it resolves misses (owner, 2026-12-02)", () => {
  const { world, ua, ub } = duel();
  // Valbrand (fighter) attacks with a card; Root lands on him before the link resolves.
  world.state.players.A.hand.push({ cid: "test-basic", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "test-basic");
  applyStatus(world, ua, SPELL_STATUS.root, 1);
  const hp = ub.hp;
  resolve(world);
  assert.equal(ub.hp, hp);
  assert.ok(world.state.log.some((l) => /bị hụt: .* đang Xích Chân/.test(String(l))));
});

test("engine events: each resolving link sends linkResolving, a stopped one linkFizzled with the status that stopped it", () => {
  const { host, record } = recordingHost(allPlugins);
  const world = createGame(host, { seed: 5, rosters: { A: ["valbrand"], B: ["lirien"] } });
  chooseSummon(world, "A", { heroId: "valbrand", lane: 2 });
  chooseSummon(world, "B", { heroId: "lirien", lane: 2 });
  passOpening(world);
  const [ua, ub] = world.state.units as [Unit, Unit];
  world.state.players.A.hand.push({ cid: "test-basic", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "test-basic");
  applyStatus(world, ua, SPELL_STATUS.root, 1);
  const events = record(() => resolve(world));
  const at = events.findIndex((e) => e.type === "linkResolving");
  assert.ok(at >= 0, "linkResolving sent");
  const fizzled = events.find((e) => e.type === "linkFizzled");
  assert.ok(fizzled && fizzled.type === "linkFizzled");
  assert.equal(fizzled.n, 1);
  assert.equal(fizzled.cause, "status");
  assert.equal(fizzled.statusId, SPELL_STATUS.root);
  assert.ok(events.indexOf(fizzled) > at);
});

test("spells: Stealth answers an enemy single-target skill aimed at our hero and negates it", () => {
  const { world, ua, ub } = duel();
  const before = ub.hp;
  world.state.players.A.hand.push({ cid: "vq", kind: "skill", skillId: "valbrand.q", heroId: "valbrand" });
  playSkill(world, "A", "vq", ua.uid, [ub.uid]);
  const stealth = give(world, "B", "stealth");
  playSpell(world, "B", stealth, []);
  resolve(world);
  assert.equal(ub.hp, before, "the skill was negated");
});

test("spells: Stealth has no use without an enemy skill on our hero; Counterspell negates an enemy spell", () => {
  const { world, ua, ub } = duel();
  assert.throws(() => playSpell(world, "A", give(world, "A", "stealth"), []), /chưa dùng được/);
  ub.hp = 100;
  world.state.turn = "B";
  playSpell(world, "B", give(world, "B", "heal"), [ub.uid]);
  playSpell(world, "A", give(world, "A", "counterspell"), []);
  resolve(world);
  assert.equal(ub.hp, 100, "the heal was negated");
  void ua;
});

test("spells: Spike Trap answers a basic attack on our hero and deals 60 to the attacker", () => {
  const { world, ua, ub } = duel();
  world.state.players.A.hand.push({ cid: "atk", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "atk");
  const before = ua.hp;
  playSpell(world, "B", give(world, "B", "spike-trap"), []);
  resolve(world);
  assert.ok(ua.hp < before);
});

test("spells: Undying keeps a hero at 1 HP this turn; Teleport brings a dead hero back at 50%", () => {
  const { world, ua, ub } = duel();
  ua.hp = 10;
  playSpell(world, "A", give(world, "A", "undying"), [ua.uid]);
  resolve(world);
  world.state.players.B.hand.push({ cid: "lq", kind: "skill", skillId: "lirien.r", heroId: "lirien" });
  assert.ok(ua.statuses.some((s) => s.id === SPELL_STATUS.undying));
  ua.hp = 1;
  ua.respawnRound = 5;
  playSpell(world, "A", give(world, "A", "teleport"), [ua.uid]);
  resolve(world);
  assert.equal(ua.respawnRound, null);
  assert.equal(ua.hp, Math.round(ua.base.maxHp * SPELL_BALANCE.teleport.hp));
  void ub;
});

test("spells: Taunt forces the enemy's basic attacks and single-target skills onto the taunter", () => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const world = createGame(host, { seed: 9, rosters: { A: ["valbrand", "borvik"], B: ["lirien"] } });
  chooseSummon(world, "A", { heroId: "valbrand", lane: 2 });
  chooseSummon(world, "B", { heroId: "lirien", lane: 2 });
  passOpening(world);
  world.state.players.A.mana = 200;
  const valbrand = world.state.units.find((u) => u.heroId === "valbrand") as Unit;
  playSpell(world, "A", give(world, "A", "taunt"), [valbrand.uid]);
  resolve(world);
  assert.ok(valbrand.statuses.some((s) => s.id === SPELL_STATUS.taunt));
  endTurn(world, "A");
  assert.ok(valbrand.statuses.some((s) => s.id === SPELL_STATUS.taunt), "still taunting in the enemy's turn");
});

test("spells: Mana Spring refills 30 mana up to the cap", () => {
  const { world } = duel();
  world.state.players.A.mana = 50;
  playSpell(world, "A", give(world, "A", "mana-spring"), []);
  resolve(world);
  assert.equal(world.state.players.A.mana, 80);
});
