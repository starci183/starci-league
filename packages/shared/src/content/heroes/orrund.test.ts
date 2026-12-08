import assert from "node:assert/strict";
import test from "node:test";
import { cloneWorld, expandActions } from "../../bot/legal-moves.ts";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, emit, hasStatus, isAlive, kill, mitigate, removeStatus, summonToken } from "../../engine/combat.ts";
import { attack, chooseDraw, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type World } from "../../engine/host.ts";
import type { SkillModule } from "../../engine/skill.ts";
import type { ChainLink, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { basePlugin } from "../base.ts";
import { attackTargets } from "../../engine/game.ts";
import { spellStatuses } from "../spells.ts";
import { baseArmorOf, landslide, mountainPull, orrund, rockWall } from "./orrund.ts";

const B = BALANCE.orrund;
/** Mountain Core with Orrund's base armour 35 (locked 2026-12-05): p1 + p3 x 35, doubled for his two neighbours. */
const CORE = B.p1 + B.p3 * B.stats.armor;
const NEAR = CORE * B.p2;
/** Orrund's side Standby: the Core refreshes (amount and neighbours). */
const standby = (world: World): void => emit(world, { type: "standby", side: "A" });
const skill = (slot: "Q" | "E" | "R", kind: "oneEnemy" | "allEnemies"): SkillModule => ({
  id: `guest.${slot.toLowerCase()}`, slot, name: slot, speed: slot === "E" ? "quick" : "normal", cost: 0,
  target: { kind },
  resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 200, "physical"); },
});
const guest: HeroDef = {
  id: "guest", name: "Guest", role: "support", damageType: "physical",
  stats: { maxHp: 1000, ad: 200, ap: 0, armor: 30, mr: 30 },
  skills: { Q: skill("Q", "oneEnemy"), E: skill("E", "oneEnemy"), R: skill("R", "allEnemies") },
};
const unitOf = (world: World, side: Side): Unit => {
  const unit = world.state.units.find((u) => u.side === side);
  assert.ok(unit);
  return unit;
};
const setup = () => {
  const host = createHost();
  loadPlugin(host, basePlugin);
  loadPlugin(host, {
    id: "orrund-test", heroes: [orrund, guest], statuses: [...spellStatuses.filter((s) => s.id === "taunted"), mountainPull, landslide, rockWall,
      { id: "isolation-test", name: "Isolation", harmful: true, blocksAllyHelp: true },
      { id: "stealth-test", name: "Stealth", harmful: false, untargetable: true }],
  });
  const world = createGame(host, { seed: 7, rosters: { A: ["orrund"], B: ["guest"] } });
  chooseSummon(world, "A", { heroId: "orrund", lane: 2 });
  chooseSummon(world, "B", { heroId: "guest", lane: 2 });
  world.state.players.A.hand = [];
  world.state.players.B.hand = [];
  world.state.players.A.mana = 200;
  world.state.players.B.mana = 200;
  return { world, mountain: unitOf(world, "A"), enemy: unitOf(world, "B") };
};
const add = (world: World, side: Side, lane: Unit["lane"]): Unit => {
  const unit: Unit = {
    uid: `guest-${world.state.nextId++}`, heroId: guest.id, side, lane, role: guest.role, damageType: guest.damageType,
    base: { ...guest.stats }, hp: guest.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  emit(world, { type: "summoned", unit });
  return unit;
};
const give = (world: World, caster: Unit, skillId: string): string => {
  const cid = `card-${world.state.nextId++}`;
  world.state.players[caster.side].hand.push({ cid, kind: "skill", heroId: caster.heroId, skillId });
  return cid;
};
const cast = (world: World, caster: Unit, skillId: string, targets: Array<Unit> = []): void =>
  playSkill(world, caster.side, give(world, caster, skillId), caster.uid, targets.map((u) => u.uid));
const finish = (world: World): void => {
  while (world.state.chain.length && world.state.priority) pass(world, world.state.priority);
};
const shoot = (world: World, source: Unit, target: Unit): void => {
  const cid = `attack-${world.state.nextId++}`;
  world.state.players[source.side].hand.push({ cid, kind: "attack" });
  attack(world, source.side, source.uid, target.uid, cid);
};
const advance = (world: World): void => {
  world.state.players[world.state.turn].hand = [];
  endTurn(world, world.state.turn);
  if (world.state.step === "draw") chooseDraw(world, world.state.turn, { kind: "deck" });
};
const pending = (world: World): ChainLink => {
  const link = world.state.chain.at(-1);
  assert.ok(link);
  return link;
};

test("P armors every allied hero at the Standby, including self, doubles only adjacent lanes, excludes enemies and tokens", () => {
  const { world, mountain, enemy } = setup();
  const allies = ([0, 1, 3, 4] as const).map((lane) => add(world, "A", lane));
  const token = summonToken(world, mountain, { kind: "rock-test", maxHp: 100 });
  assert.deepEqual(allies.map((u) => u.base.armor), [30, 30, 30, 30], "allies who come after a refresh wait for the next Standby");
  standby(world);
  assert.equal(mountain.base.armor, B.stats.armor + CORE);
  assert.deepEqual(allies.map((u) => u.base.armor), [30 + CORE, 30 + NEAR, 30 + NEAR, 30 + CORE]);
  assert.ok(allies.every((u) => u.base.mr === 30));
  assert.equal(mountain.base.mr, B.stats.mr);
  assert.equal(enemy.base.armor, 30);
  assert.equal(token.base.armor, 0);
  assert.equal(token.base.mr, 0);
});

test("P is flat across idle turns and remains active while Orrund is Stunned or Silenced", () => {
  const { world, mountain } = setup();
  const ally = add(world, "A", 1);
  applyStatus(world, mountain, "stun", 2);
  applyStatus(world, mountain, "silence", 2);
  for (let i = 0; i < 20; i++) standby(world);
  assert.equal(ally.base.armor, 30 + NEAR);
  assert.equal(mountain.base.armor, B.stats.armor + CORE);
  assert.equal(ally.shield, 0);
  assert.equal(ally.hp, 1000);
});

test("P keeps the neighbours fixed until the next Standby, scales with base armour from items, and preserves unrelated armor", () => {
  const { world, mountain, enemy } = setup();
  const adjacent = add(world, "A", 1);
  const far = add(world, "A", 0);
  standby(world);
  adjacent.base.armor += 37;
  kill(world, adjacent, enemy);
  assert.equal(adjacent.base.armor, 67);
  assert.equal(far.base.armor, 30 + CORE);
  mountain.lane = 1;
  emit(world, { type: "unitMoved", unit: mountain, from: 2, to: 1 });
  assert.equal(far.base.armor, 30 + CORE, "a move changes nothing until the Standby");
  standby(world);
  assert.equal(far.base.armor, 30 + NEAR);
  mountain.lane = 4;
  emit(world, { type: "unitMoved", unit: mountain, from: 1, to: 4 });
  mountain.base.armor += 10; // an item
  standby(world);
  assert.equal(baseArmorOf(mountain), B.stats.armor + 10);
  assert.equal(far.base.armor, 30 + B.p1 + B.p3 * (B.stats.armor + 10));
});

test("P disappears immediately on Orrund's death and returns at once on respawn (entering refreshes it), without accumulating", () => {
  const { world, mountain, enemy } = setup();
  const ally = add(world, "A", 1);
  standby(world);
  kill(world, mountain, enemy);
  assert.equal(ally.base.armor, 30);
  assert.equal(mountain.base.armor, B.stats.armor);
  for (let i = 0; i < 8 && !isAlive(mountain); i++) advance(world);
  assert.ok(isAlive(mountain));
  assert.equal(ally.base.armor, 30 + NEAR, "entering the board refreshes the Core (owner 2026-12-05 'vào lun cũng có nhé')");
  assert.equal(mountain.base.armor, B.stats.armor + CORE);
  kill(world, mountain, enemy);
  assert.equal(ally.base.armor, 30);
});

test("P mitigates physical damage only and affects formulas through actual Armor", () => {
  const { world, mountain, enemy } = setup();
  assert.equal(mountain.base.armor, B.stats.armor + CORE, "the Core refreshes when Orrund enters");
  assert.equal(dealDamage(world, enemy, mountain, 100, "physical", null), Math.round(mitigate(mountain, 100, "physical")));
  assert.equal(dealDamage(world, enemy, mountain, 100, "magic", null), Math.round(100 / 1.34));
  assert.equal(dealDamage(world, enemy, mountain, 50, "true", null), 50);
});

test("Q Núi Hút: the 3 facing enemies must basic-attack Orrund through their next turn; he alone gains q2 x base armour", () => {
  const { world, mountain, enemy } = setup();
  const ally = add(world, "A", 1);
  const left = add(world, "B", 1);
  const right = add(world, "B", 3);
  const far = add(world, "B", 4);
  for (const foe of [left, right, far, enemy]) foe.role = "marksman"; // marksmen may hit anyone: the pull is what narrows them
  standby(world);
  cast(world, mountain, "orrund.q");
  finish(world);
  assert.equal(world.state.players.A.mana, 200 - B.q0);
  assert.equal(mountain.base.armor, B.stats.armor + CORE + B.q2 * B.stats.armor);
  assert.equal(ally.base.armor, 30 + NEAR, "Q is not an aura: allies keep P only");
  for (const foe of [enemy, left, right]) {
    assert.ok(hasStatus(foe, "taunted"));
    assert.deepEqual(attackTargets(world, foe).map((u) => u.uid), [mountain.uid]);
  }
  assert.equal(hasStatus(far, "taunted"), false);
  resolveSkill(world, mountain, "orrund.q", "own", []);
  assert.equal(mountain.base.armor, B.stats.armor + CORE + B.q2 * B.stats.armor, "refreshes, never stacks");
  advance(world); // A ends: still on through B's turn
  assert.ok(hasStatus(mountain, mountainPull.id) && hasStatus(left, "taunted"));
  advance(world); // B ends: gone
  assert.equal(hasStatus(mountain, mountainPull.id), false);
  assert.equal(hasStatus(left, "taunted"), false);
  assert.equal(mountain.base.armor, B.stats.armor + CORE);
});

test("Q as an answer in the enemy turn lasts through their next turn; an untargetable or dead Orrund frees the pulled", () => {
  const { world, mountain, enemy } = setup();
  enemy.role = "marksman";
  const other = add(world, "B", 0);
  advance(world); // now B's turn
  assert.equal(world.state.turn, "B");
  resolveSkill(world, mountain, "orrund.q", "own", []);
  assert.deepEqual(attackTargets(world, enemy).map((u) => u.uid), [mountain.uid]);
  advance(world); // B ends: still on
  assert.ok(hasStatus(enemy, "taunted") && hasStatus(mountain, mountainPull.id));
  advance(world); // A ends
  applyStatus(world, mountain, "stealth-test", 1);
  assert.ok(!attackTargets(world, enemy).includes(mountain), "an untargetable Orrund pulls nothing");
  removeStatus(world, mountain, "stealth-test");
  kill(world, mountain, other);
  assert.equal(hasStatus(enemy, "taunted"), false, "the pull ends with its source");
  assert.equal(hasStatus(mountain, mountainPull.id), false);
});

test("R replaces Q with triple P as Armor only, preserves adjacency and gives only its caster Stun immunity", () => {
  const { world, mountain } = setup();
  const adjacent = add(world, "A", 1);
  const far = add(world, "A", 4);
  standby(world);
  cast(world, mountain, "orrund.r");
  finish(world);
  assert.equal(world.state.players.A.mana, 200 - B.r0);
  assert.equal(mountain.base.armor, B.stats.armor + CORE * B.r2);
  assert.equal(mountain.base.mr, B.stats.mr, "no MR: Orrund is armour (owner 2026-12-05)");
  assert.equal(adjacent.base.armor, 30 + NEAR * B.r2);
  assert.equal(adjacent.base.mr, 30);
  assert.equal(far.base.armor, 30 + CORE * B.r2);
  assert.equal(far.base.mr, 30);
  assert.equal(applyStatus(world, mountain, "stun", 1), false);
  assert.equal(applyStatus(world, adjacent, "stun", 1), true);
  assert.equal(applyStatus(world, mountain, "silence", 1), true);
  resolveSkill(world, mountain, "orrund.q", "own", []);
  assert.equal(adjacent.base.armor, 30 + NEAR * B.r2, "Q adds nothing to allies");
  assert.equal(mountain.base.armor, B.stats.armor + CORE * B.r2 + B.q2 * B.stats.armor, "Q's own armour sits on top of R");
  removeStatus(world, mountain, landslide.id);
  assert.equal(adjacent.base.armor, 30 + NEAR);
  assert.equal(adjacent.base.mr, 30);
  assert.equal(applyStatus(world, mountain, "stun", 1), true);
});

test("R lasts two own turns and dying removes R and Q, including on later revival", () => {
  for (const death of [false, true]) {
    const { world, mountain, enemy } = setup();
    const ally = add(world, "A", 1);
    standby(world);
    resolveSkill(world, mountain, "orrund.q", "own", []);
    resolveSkill(world, mountain, "orrund.r", "own", []);
    if (death) {
      kill(world, mountain, enemy);
      assert.equal(ally.base.armor, 30);
      assert.equal(ally.base.mr, 30);
      mountain.respawnRound = null;
      mountain.hp = mountain.base.maxHp;
      emit(world, { type: "spellResolved", side: "A", spellId: "revive-test", targets: [mountain] });
    } else {
      advance(world);
      assert.ok(hasStatus(mountain, landslide.id));
      while (world.state.turn !== "A") advance(world);
      advance(world);
    }
    assert.equal(ally.base.armor, 30 + NEAR);
    assert.equal(ally.base.mr, 30);
    assert.equal(hasStatus(mountain, landslide.id), false);
    assert.equal(hasStatus(mountain, mountainPull.id), false);
  }
});

test("borrowed R protects the borrower's side, uses its position and base armour, and expires without creating a passive", () => {
  const { world, mountain, enemy } = setup();
  const ally = add(world, "B", 1);
  resolveSkill(world, enemy, "orrund.r", "copied", []);
  const near = (B.p1 + B.p3 * 30) * B.p2; // the borrower's own base armour 30, ally beside it
  assert.equal(ally.base.armor, 30 + near * B.r2);
  assert.equal(ally.base.mr, 30);
  assert.equal(mountain.base.armor, B.stats.armor + CORE);
  kill(world, enemy, mountain);
  assert.equal(ally.base.armor, 30);
  assert.equal(ally.base.mr, 30);
});

test("borrowed Q pulls the enemies facing the borrower to it and arms the borrower from its own base armour", () => {
  const { world, mountain, enemy } = setup();
  mountain.role = "marksman";
  resolveSkill(world, enemy, "orrund.q", "copied", []);
  assert.ok(hasStatus(mountain, "taunted"));
  assert.deepEqual(attackTargets(world, mountain).map((u) => u.uid), [enemy.uid]);
  assert.equal(enemy.base.armor, 30 + B.q2 * 30);
});

test("a copied R and native P use the strongest flat bonus and survive serialization without drift", () => {
  const { world, mountain } = setup();
  const copy = add(world, "A", 1);
  resolveSkill(world, copy, "orrund.r", "copied", []);
  const borrowed = (B.p1 + B.p3 * 30) * B.p2 * B.r2;
  assert.equal(mountain.base.armor, B.stats.armor + borrowed);
  const cloned = cloneWorld(world);
  const clonedMountain = unitOf(cloned, "A");
  emit(cloned, { type: "standby", side: "A" });
  assert.equal(clonedMountain.base.armor, mountain.base.armor);
  removeStatus(world, copy, landslide.id);
  assert.equal(mountain.base.armor, B.stats.armor + CORE);
  assert.equal(mountain.base.mr, 34);
  assert.equal(clonedMountain.base.armor, B.stats.armor + borrowed);
});

test("E answers a physical basic attack, spends equal Q mana, reduces one hit, creates no Shield or damage", () => {
  const { world, mountain, enemy } = setup();
  enemy.base.attackSpeed = 2;
  world.state.turn = "B";
  shoot(world, enemy, mountain);
  cast(world, mountain, "orrund.e", [mountain]);
  finish(world);
  const first = Math.round(mitigate(mountain, 200 - (B.e1 + B.e2 * B.stats.armor), "physical"));
  assert.equal(mountain.hp, 500 - first - Math.round(mitigate(mountain, 200, "physical")));
  assert.equal(world.state.players.A.mana, 200 - B.e0);
  assert.equal(B.q0, B.e0);
  assert.equal(mountain.shield, 0);
  assert.equal(enemy.hp, enemy.base.maxHp);
  assert.equal(hasStatus(mountain, rockWall.id), false);
  assert.ok(!Object.keys(mountain.stacks).some((key) => key.startsWith("orrund.wall:")));
});

test("E can protect a distant ally from a physical area skill, leaving the other targets unchanged", () => {
  const { world, mountain, enemy } = setup();
  const ally = add(world, "A", 0);
  world.state.turn = "B";
  cast(world, enemy, "guest.r");
  cast(world, mountain, "orrund.e", [ally]);
  finish(world);
  assert.equal(ally.hp, 1000 - Math.round(mitigate(ally, 200 - (B.e1 + B.e2 * B.stats.armor), "physical")));
  assert.equal(mountain.hp, 500 - Math.round(mitigate(mountain, 200, "physical")));
});

test("E reads Orrund's base armour (stats + items, not his aura) at resolution, and never turns a small hit into healing", () => {
  const plain = setup();
  resolveSkill(plain.world, plain.mountain, "orrund.q", "own", []);
  plain.world.state.turn = "B";
  shoot(plain.world, plain.enemy, plain.mountain);
  cast(plain.world, plain.mountain, "orrund.e", [plain.mountain]);
  finish(plain.world);
  assert.equal(plain.mountain.hp, 500 - Math.round(mitigate(plain.mountain, 200 - (B.e1 + B.e2 * B.stats.armor), "physical")), "Q's aura armour is not counted");
  const { world, mountain, enemy } = setup();
  resolveSkill(world, mountain, "orrund.q", "own", []);
  mountain.base.armor += 200;
  world.state.turn = "B";
  shoot(world, enemy, mountain);
  cast(world, mountain, "orrund.e", [mountain]);
  finish(world);
  assert.equal(mountain.hp, 500);
  assert.equal(mountain.base.armor, B.stats.armor + 200 + CORE + B.q2 * (B.stats.armor + 200), "items count as base armour for Q too");
});

test("E refuses empty/friendly chains, magical attacks, spells, triggers, unthreatened allies and tokens", () => {
  for (const mode of ["empty", "friendly", "magic", "spell", "trigger", "unthreatened", "token"]) {
    const { world, mountain, enemy } = setup();
    const ally = add(world, "A", 0);
    if (mode === "magic") enemy.damageType = "magic";
    if (mode !== "empty") {
      world.state.turn = "B";
      shoot(world, enemy, mountain);
      const link = pending(world);
      if (mode === "friendly") link.side = "A";
      if (mode === "spell") link.spell = true;
      if (mode === "trigger") link.trigger = true;
    }
    const target = mode === "unthreatened" ? ally : mode === "token"
      ? summonToken(world, mountain, { kind: "rock-test", maxHp: 100 }) : mountain;
    const cost = orrund.skills.E.cost;
    assert.equal(typeof cost, "function");
    if (typeof cost === "function") assert.equal(cost(world, mountain, [target]), null, mode);
  }
});

test("E never reduces magic or true damage if the answered physical source changes damage type", () => {
  for (const type of ["magic", "true"] as const) {
    const { world, mountain, enemy } = setup();
    world.host.skills.set("guest.q", { ...guest.skills.Q, resolve: (ctx) => {
      for (const target of ctx.targets) ctx.deal(target, 100, type);
    } });
    world.state.turn = "B";
    cast(world, enemy, "guest.q", [mountain]);
    cast(world, mountain, "orrund.e", [mountain]);
    finish(world);
    assert.equal(mountain.hp, 500 - Math.round(mitigate(mountain, 100, type)));
    assert.equal(hasStatus(mountain, rockWall.id), false);
  }
});

test("E binds to the answered link, not an earlier identical skill in the same chain", () => {
  const { world, mountain, enemy } = setup();
  const ally = add(world, "A", 0);
  world.state.turn = "B";
  cast(world, enemy, "guest.e", [ally]);
  pass(world, "A");
  cast(world, enemy, "guest.e", [ally]);
  cast(world, mountain, "orrund.e", [ally]);
  const upper = world.state.chain[1];
  assert.ok(upper);
  upper.mod = { negate: true, damageScale: 0, reflect: 0, byUid: mountain.uid, bySkillId: "test" };
  finish(world);
  assert.equal(ally.hp, 1000 - Math.round(mitigate(ally, 200, "physical")));
  assert.equal(hasStatus(ally, rockWall.id), false);
});

test("E remains correct in a cloned pending chain and a cancelled attack cannot bank protection", () => {
  const { world, mountain, enemy } = setup();
  world.state.turn = "B";
  shoot(world, enemy, mountain);
  cast(world, mountain, "orrund.e", [mountain]);
  const cloned = cloneWorld(world);
  finish(cloned);
  assert.equal(unitOf(cloned, "A").hp, 500 - Math.round(mitigate(mountain, 200 - (B.e1 + B.e2 * B.stats.armor), "physical")));
  applyStatus(world, enemy, "stun", 1);
  finish(world);
  assert.equal(mountain.hp, 500);
  assert.equal(hasStatus(mountain, rockWall.id), false);
  removeStatus(world, enemy, "stun");
  shoot(world, enemy, mountain);
  finish(world);
  assert.equal(mountain.hp, 500 - Math.round(mitigate(mountain, 200, "physical")));
});

test("Orrund retains the tank privilege: pulls one adjacent single-target skill but no attack or area skill", () => {
  const { world, mountain, enemy } = setup();
  const ally = add(world, "A", 1);
  world.state.turn = "B";
  cast(world, enemy, "guest.q", [ally]);
  assert.deepEqual(pending(world).targetUids, [mountain.uid]);
  assert.equal(mountain.pullUsed, true);
  finish(world);
  cast(world, enemy, "guest.q", [ally]);
  assert.deepEqual(pending(world).targetUids, [ally.uid]);
  finish(world);
  cast(world, enemy, "guest.r");
  assert.equal(pending(world).skillId, "guest.r");
  finish(world);
  assert.equal(orrund.role, "tank");
});

test("Q's own armour on the pulled hits: three physical 100 hits land on Orrund with Q, measured against E on one hit", () => {
  const { world, mountain } = setup();
  standby(world);
  const withoutQ = 3 * mitigate(mountain, 100, "physical");
  resolveSkill(world, mountain, "orrund.q", "own", []);
  const withQ = 3 * mitigate(mountain, 100, "physical");
  removeStatus(world, mountain, mountainPull.id);
  const qSaved = withoutQ - withQ;
  const eSaved = mitigate(mountain, B.e1 + B.e2 * baseArmorOf(mountain), "physical");
  // the armour alone; Q's real worth is moving three hits off the allies (not counted). Pinned so a change is noticed.
  assert.ok(qSaved > 0 && eSaved > qSaved, `Q=${qSaved}, E=${eSaved}`);
});

test("P/Q/R respect Isolation for other heroes while Orrund keeps its own bonus", () => {
  const { world, mountain } = setup();
  const ally = add(world, "A", 1);
  applyStatus(world, ally, "isolation-test", 1);
  applyStatus(world, mountain, "isolation-test", 1);
  resolveSkill(world, mountain, "orrund.r", "own", []);
  assert.equal(ally.base.armor, 30);
  assert.equal(ally.base.mr, 30);
  assert.equal(mountain.base.armor, B.stats.armor + CORE * B.r2);
  assert.equal(mountain.base.mr, B.stats.mr);
});

test("generic bot enumerates Orrund Q/R (Quick: own turn and as answers) and legal E responses without a hero-specific override", () => {
  const { world, mountain, enemy } = setup();
  const q = give(world, mountain, "orrund.q");
  const r = give(world, mountain, "orrund.r");
  const e = give(world, mountain, "orrund.e");
  const own = expandActions(world, "A").map((entry) => entry.action);
  assert.ok(own.some((a) => a.type === "skill" && a.cardId === q));
  assert.ok(own.some((a) => a.type === "skill" && a.cardId === r));
  assert.ok(!own.some((a) => a.type === "skill" && a.cardId === e));
  assert.equal(orrund.skills.Q.speed, "quick");
  assert.equal(orrund.skills.R.speed, "quick");
  world.state.turn = "B";
  shoot(world, enemy, mountain);
  const answers = expandActions(world, "A").map((entry) => entry.action);
  assert.ok(answers.some((a) => a.type === "skill" && a.cardId === e));
  assert.ok(answers.some((a) => a.type === "skill" && a.cardId === q), "Q answers an enemy link");
  assert.ok(answers.some((a) => a.type === "skill" && a.cardId === r), "R answers an enemy link");
});

test("production registry includes Orrund and all of its statuses", async () => {
  const { allPlugins } = await import("../index.ts");
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  assert.equal(host.heroes.get("orrund"), orrund);
  for (const status of [mountainPull, landslide, rockWall]) assert.equal(host.statuses.get(status.id), status);
});

test("E's guard ends with a reason for the client's end VFX: 'break' when the guarded hit lands, 'expire' when it never comes", () => {
  const reasons = (world: World): string[] => {
    const heard: string[] = [];
    const def = world.host.heroes.get("orrund");
    assert.ok(def);
    const prev = def.passive?.onEvent;
    def.passive = { ...def.passive, onEvent: (w, c, e) => {
      if (e.type === "statusRemoved" && e.id === rockWall.id && !heard.includes(e.reason)) heard.push(e.reason);
      prev?.(w, c, e);
    } };
    return heard;
  };
  const hit = setup();
  const heardHit = reasons(hit.world);
  hit.world.state.turn = "B";
  shoot(hit.world, hit.enemy, hit.mountain);
  cast(hit.world, hit.mountain, "orrund.e", [hit.mountain]);
  finish(hit.world);
  assert.deepEqual(heardHit, ["break"]);
  const miss = setup();
  const heardMiss = reasons(miss.world);
  miss.world.state.turn = "B";
  shoot(miss.world, miss.enemy, miss.mountain);
  cast(miss.world, miss.mountain, "orrund.e", [miss.mountain]);
  applyStatus(miss.world, miss.enemy, "stun", 1);
  finish(miss.world);
  assert.deepEqual(heardMiss, ["expire"]);
});

test("P reports its level per ally only when it changes (auraChanged): neighbours re-read at the Standby, gone on death", () => {
  const { world, mountain, enemy } = setup();
  const heard: string[] = [];
  const watch = add(world, "A", 4); // a listener that outlives Orrund
  const def = world.host.heroes.get("guest");
  assert.ok(def);
  def.passive = { ...def.passive, onEvent: (_w, c, e) => {
    if (c === watch && e.type === "auraChanged") heard.push(`${e.target.lane}:${e.from}>${e.to}`);
  } };
  const near = add(world, "A", 1);
  const far = add(world, "A", 0);
  standby(world);
  heard.length = 0;
  standby(world);
  standby(world);
  assert.deepEqual(heard, [], "a refresh with the same levels reports nothing");
  mountain.lane = 3;
  emit(world, { type: "unitMoved", unit: mountain, from: 2, to: 3 });
  assert.deepEqual(heard, [], "a move waits for the Standby");
  standby(world);
  assert.deepEqual(heard.sort(), ["1:2>1", "4:1>2"], "only the cards that gain or lose the double");
  heard.length = 0;
  kill(world, mountain, enemy);
  assert.deepEqual(heard.sort(), ["0:1>0", "1:1>0", "3:1>0", "4:2>0"], "every ally loses it when Orrund dies");
  assert.equal(far.stacks["orrund.auraTier"], undefined);
  assert.equal(near.stacks["orrund.auraTier"], undefined);
});

test("P pulses once at its own side's Standby with what each living ally gets (auraPulse), never at the enemy's", () => {
  const { world, mountain } = setup();
  const near = add(world, "A", 1);
  const far = add(world, "A", 0);
  const pulses: { source: string; given: [string, number][] }[] = [];
  const def = world.host.heroes.get("guest");
  assert.ok(def);
  def.passive = { ...def.passive, onEvent: (_w, c, e) => {
    if (c === near && e.type === "auraPulse") pulses.push({ source: e.source.uid, given: e.given.map((g) => [g.target.uid, g.amount]) });
  } };
  emit(world, { type: "standby", side: "B" });
  assert.equal(pulses.length, 0);
  emit(world, { type: "standby", side: "A" });
  assert.equal(pulses.length, 1);
  assert.equal(pulses[0]?.source, mountain.uid);
  const got = new Map(pulses[0]?.given);
  assert.equal(got.get(mountain.uid), CORE);
  assert.equal(got.get(far.uid), CORE);
  assert.equal(got.get(near.uid), NEAR);
});

test("every ally that receives the aura shows one icon with its armour: P (doubled on neighbours), R (tripled) replacing it", () => {
  const { world, mountain } = setup();
  const near = add(world, "A", 1);
  const far = add(world, "A", 4);
  standby(world);
  assert.equal(near.stacks["orrund.coreShown"], NEAR);
  assert.equal(far.stacks["orrund.coreShown"], CORE);
  assert.equal(mountain.stacks["orrund.coreShown"], CORE);
  resolveSkill(world, mountain, "orrund.r", "own", []);
  assert.equal(near.stacks["orrund.landslideShown"], NEAR * B.r2);
  assert.equal(near.stacks["orrund.coreShown"], undefined);
  removeStatus(world, mountain, landslide.id);
  assert.equal(near.stacks["orrund.coreShown"], NEAR);
  assert.equal(near.stacks["orrund.landslideShown"], undefined);
});
