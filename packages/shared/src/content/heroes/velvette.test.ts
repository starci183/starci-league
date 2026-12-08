import assert from "node:assert/strict";
import { test } from "node:test";
import { legalActions } from "../../bot/legal-moves.ts";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, kill, summonToken } from "../../engine/combat.ts";
import type { GameEvent } from "../../engine/events.ts";
import { attack, attackTargets, chooseSummon, createGame, forceAttackOwnAlly, pass, playSkill, playSpell } from "../../engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type World } from "../../engine/host.ts";
import { ownAllyTargets } from "../../engine/retarget.ts";
import { random } from "../../engine/rng.ts";
import type { SkillModule } from "../../engine/skill.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { velvette } from "./velvette.ts";

const B = BALANCE.velvette;
const skill = (slot: "Q" | "E" | "R", kind: "oneEnemy" | "allEnemies" | "self"): SkillModule => ({
  id: `guest.${slot.toLowerCase()}`, slot, name: slot, speed: "normal", cost: 0, target: { kind },
  resolve: (ctx) => { for (const u of ctx.targets) ctx.deal(u, 140, "true"); },
});
const guest: HeroDef = {
  id: "guest", name: "Guest", role: "support", damageType: "physical",
  stats: { maxHp: 420, ad: 70, ap: 0, armor: 32, mr: 32 },
  skills: { Q: skill("Q", "oneEnemy"), E: skill("E", "allEnemies"), R: skill("R", "self") },
};

const finish = (world: World): void => {
  if (!world.state.priority) return;
  pass(world, world.state.priority);
  pass(world, world.state.priority!);
};
const setup = () => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  loadPlugin(host, { id: "velvette-test", heroes: [guest] });
  const world = createGame(host, { seed: 7, rosters: { A: ["velvette"], B: ["guest"] } });
  chooseSummon(world, "A", { heroId: "velvette", lane: 2 });
  chooseSummon(world, "B", { heroId: "guest", lane: 2 });
  finish(world);
  const queen = world.state.units.find((u) => u.side === "A")!;
  const enemy = world.state.units.find((u) => u.side === "B")!;
  world.state.players.A.hand = [];
  world.state.players.B.hand = [];
  world.state.players.A.mana = 200;
  world.state.players.B.mana = 200;
  const events: GameEvent[] = [];
  host.items.set("observer", { id: "observer", name: "observer", stats: {}, onEvent: (_w, _u, e) => events.push(e) });
  queen.items = ["observer"];
  return { world, queen, enemy, events };
};
const add = (world: World, side: Side, lane: 0 | 1 | 3 | 4, heroId = "guest"): Unit => {
  const h = world.host.heroes.get(heroId)!;
  const unit: Unit = {
    uid: `extra-${world.state.nextId++}`, heroId, side, lane, role: h.role, damageType: h.damageType,
    base: { ...h.stats }, hp: h.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};
const give = (world: World, unit: Unit, id: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[unit.side].hand.push({ cid, kind: "skill", heroId: unit.heroId, skillId: id });
  return cid;
};
const openSkill = (world: World, unit: Unit, id: string, targets: Unit[] = []): void => {
  playSkill(world, unit.side, give(world, unit, id), unit.uid, targets.map((u) => u.uid));
};
const openAttack = (world: World, unit: Unit, target: Unit): void => {
  const cid = `attack-${world.state.nextId++}`;
  world.state.players[unit.side].hand.push({ cid, kind: "attack" });
  attack(world, unit.side, unit.uid, target.uid, cid);
};

const handAttacks = (world: World, count: number): void => {
  for (let i = 0; i < count; i++) world.state.players.B.hand.push({ cid: `forced-${i}`, kind: "attack" });
};
const attacksOf = (events: GameEvent[]) => events.filter((e) => e.type === "basicAttack");

test("Velvette is a support; the old status, marks and Standby trigger are absent", () => {
  const { world } = setup();
  assert.equal(velvette.role, "support");
  assert.equal(world.host.statuses.has("velvette.drunk"), false);
  assert.equal(world.host.marks.has("velvette.drunk"), false);
  assert.equal(world.host.triggers.has("velvette.offered-drink"), false);
  assert.equal(world.state.chain.length, 0);
});

test("P rolls the seeded 15% chance at attack resolution, once for all hits", () => {
  let redirected = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const { world, queen, enemy, events } = setup();
    const ally = add(world, "B", 1);
    enemy.base.attackSpeed = 2;
    world.state.turn = "B";
    openAttack(world, enemy, queen);
    assert.deepEqual(world.state.chain[0]?.targetUids, [queen.uid]);
    world.state.rngSeed = seed;
    const expectedState = { ...world.state };
    const expected = random(expectedState) < B.p1;
    if (expected) { redirected++; random(expectedState); }
    finish(world);
    assert.equal(attacksOf(events).length, 1);
    assert.equal(attacksOf(events)[0]?.target, expected ? ally : queen);
    assert.equal(world.state.rngSeed, expectedState.rngSeed);
    assert.equal(ally.hp, 420 - (expected ? 2 * Math.round(70 / 1.32) : 0));
  }
  assert.ok(redirected > 0 && redirected < 80);
  assert.equal(B.p1, 0.15);
});

test("P is alive-only, applies to enemy attacks against any ally, and does not affect skills", () => {
  for (const mode of ["active", "dead", "removed", "skill", "friendly"]) {
    const { world, queen, enemy, events } = setup();
    // Basic attacks only reach the hero opposite: the protected ally stands opposite the enemy, Velvette steps aside.
    queen.lane = 3;
    const protectedAlly = add(world, "A", 1);
    protectedAlly.lane = 2;
    const victim = add(world, "B", 1);
    const friendly = mode === "friendly";
    world.state.turn = friendly ? "A" : "B";
    if (mode === "skill") openSkill(world, enemy, "guest.q", [protectedAlly]);
    else openAttack(world, friendly ? protectedAlly : enemy, friendly ? enemy : protectedAlly);
    if (mode === "dead") kill(world, queen, enemy);
    if (mode === "removed") world.state.units = world.state.units.filter((u) => u !== queen);
    let seed = 1;
    while (random({ ...world.state, rngSeed: seed }) >= B.p1) seed++;
    world.state.rngSeed = seed;
    finish(world);
    if (mode === "skill") {
      assert.equal(protectedAlly.hp, 280);
      assert.equal(victim.hp, 420);
    } else if (mode === "dead" || mode === "removed") {
      // Velvette is down (her observer item is gone with her): the attack lands on its chosen target.
      assert.ok(protectedAlly.hp < 420 && victim.hp === 420);
    } else assert.equal(attacksOf(events)[0]?.target, mode === "active" ? victim : friendly ? enemy : protectedAlly, mode);
    if (mode !== "active") assert.equal(world.state.rngSeed, seed);
  }
});

test("P does not roll for blocked attacks or when the attacker has no eligible ally", () => {
  for (const block of ["stun", "root", "negate", "alone"]) {
    const { world, queen, enemy, events } = setup();
    if (block !== "alone") add(world, "B", 1);
    world.state.turn = "B";
    openAttack(world, enemy, queen);
    if (block === "negate") world.state.chain[0]!.mod = { negate: true, damageScale: 0, reflect: 0, byUid: queen.uid, bySkillId: "velvette.e" };
    else if (block !== "alone") applyStatus(world, enemy, block, 1, queen.uid);
    const seed = world.state.rngSeed;
    finish(world);
    assert.equal(world.state.rngSeed, seed);
    assert.equal(attacksOf(events).length, block === "alone" ? 1 : 0);
  }
});

test("Q immediately spends up to N hand attacks, including fewer than N and zero; other cards and mana stay", () => {
  for (const available of [0, 1, 2, 5]) {
    const { world, queen, enemy, events } = setup();
    const ally = add(world, "B", 1);
    enemy.hp = ally.hp = enemy.base.maxHp = ally.base.maxHp = 5000;
    queen.base.ap = 1000; // N = 2.0
    handAttacks(world, available);
    const spare = { cid: "spare", kind: "spell" as const, spellId: "ignite" };
    world.state.players.B.hand.push(spare);
    const player = world.state.players.B;
    const mana = player.mana;
    const grave = player.grave.length;
    openSkill(world, queen, "velvette.q");
    assert.equal(player.hand.length, available + 1, "cards are not spent when Q is played");
    finish(world);
    const spent = Math.min(available, 2);
    assert.equal(attacksOf(events).length, spent);
    assert.equal(player.hand.length, available + 1 - spent);
    assert.ok(player.hand.includes(spare));
    assert.deepEqual(player.grave.slice(grave).map((c) => c.cid), Array.from({ length: spent }, (_, i) => `forced-${i}`));
    assert.equal(player.mana, mana);
    assert.equal(world.state.chain.length, 0);
    assert.equal(queen.hp, queen.base.maxHp);
    assert.ok(attacksOf(events).every((e) => e.attacker.side === "B" && e.target.side === "B" && e.attacker !== e.target));
    assert.ok(events.filter((e) => e.type === "damageDealt").every((e) => e.source !== queen));
  }
});

test("Q fractional counts use seeded X,Y units and select a living attacker afresh per card", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) {
    const { world, queen, enemy, events } = setup();
    const ally = add(world, "B", 1);
    enemy.hp = ally.hp = enemy.base.maxHp = ally.base.maxHp = 5000;
    queen.base.ap = 500;
    handAttacks(world, 5);
    world.state.rngSeed = seed;
    const expected = 1 + (random({ ...world.state }) < 0.5 ? 1 : 0);
    resolveSkill(world, queen, "velvette.q", "own", []);
    assert.equal(attacksOf(events).length, expected);
    for (const e of attacksOf(events)) seen.add(e.attacker.uid);
  }
  assert.equal(seen.size, 2);
});

test("Q spends temporary cards into the grave too, and cannot create a self-hit when only one enemy remains", () => {
  const { world, queen, enemy, events } = setup();
  world.state.players.B.hand.push({ cid: "temporary", kind: "attack", temp: true });
  resolveSkill(world, queen, "velvette.q", "own", []);
  assert.equal(world.state.players.B.hand.length, 0);
  assert.equal(world.state.players.B.grave.at(-1)?.cid, "temporary");
  assert.equal(attacksOf(events).length, 0);
  assert.equal(enemy.hp, enemy.base.maxHp);
});

test("Q and R use the forced attacker's stats, crits, speed and on-hit hooks despite stun/root", () => {
  for (const slot of ["q", "r"]) {
    const { world, queen, enemy, events } = setup();
    const ally = add(world, "B", 1);
    for (const unit of [enemy, ally]) {
      unit.hp = unit.base.maxHp = 5000;
      unit.base.armor = unit.base.mr = 0;
      unit.base.ad = 80;
      unit.base.ap = 50;
      unit.base.attackSpeed = 2;
      unit.base.crit = 1;
      unit.items = ["nanh_nashor"];
      unit.cardlessUsed = true;
      applyStatus(world, unit, "stun", 3, queen.uid);
      applyStatus(world, unit, "root", 3, queen.uid);
    }
    handAttacks(world, 1);
    const mana = world.state.players.B.mana;
    resolveSkill(world, queen, `velvette.${slot}`, "own", []);
    const count = slot === "q" ? 1 : 2;
    assert.equal(attacksOf(events).length, count);
    assert.equal(events.filter((e) => e.type === "crit").length, count * 2);
    assert.equal(events.filter((e) => e.type === "damageDealt" && e.skillId === "item.nanh_nashor").length, count * 2);
    assert.equal(enemy.hp + ally.hp, 10000 - count * 400);
    assert.equal(world.state.players.B.mana, mana);
    assert.equal(enemy.cardlessUsed, true);
    assert.equal(ally.cardlessUsed, true);
  }
});

test("R makes M attacks per enemy hero, includes hidden attackers, excludes tokens and spends no enemy cards", () => {
  const { world, queen, enemy, events } = setup();
  const hidden = add(world, "B", 1);
  const third = add(world, "B", 3);
  for (const unit of [enemy, hidden, third]) unit.hp = unit.base.maxHp = 10000;
  applyStatus(world, hidden, "stealth", 2);
  const token = summonToken(world, enemy, { kind: "barrel", maxHp: 100 });
  queen.base.ap = 200; // M = 3.0 for each hero
  handAttacks(world, 4);
  const before = JSON.stringify(world.state.players.B);
  resolveSkill(world, queen, "velvette.r", "own", []);
  for (const unit of [enemy, hidden, third]) assert.equal(attacksOf(events).filter((e) => e.attacker === unit).length, 3, unit.uid);
  // Tokens never attack and are never hit; Stealth protects the hidden hero until its own forced hits break it.
  assert.ok(attacksOf(events).every((e) => e.attacker !== token && e.target !== token));
  assert.ok(attacksOf(events).filter((e) => e.attacker === enemy).every((e) => e.target !== hidden));
  assert.equal(JSON.stringify(world.state.players.B), before);
});

test("R rolls a fractional M independently for each hero and has no count cap", () => {
  for (const ap of [50, 1500]) {
    for (const seed of [1, 2, 3, 4]) {
      const { world, queen, enemy, events } = setup();
      const ally = add(world, "B", 1);
      enemy.hp = ally.hp = enemy.base.maxHp = ally.base.maxHp = 10000;
      queen.base.ap = ap;
      world.state.rngSeed = seed;
      const simulated = { ...world.state };
      const count = B.r1 + B.r2 * ap;
      const expected = [enemy, ally].map(() => {
        const n = Math.floor(count) + (count % 1 > 0 && random(simulated) < count % 1 ? 1 : 0);
        for (let i = 0; i < n; i++) random(simulated); // one random own-ally selection per attack
        return n;
      });
      resolveSkill(world, queen, "velvette.r", "own", []);
      for (const [i, unit] of [enemy, ally].entries()) assert.equal(attacksOf(events).filter((e) => e.attacker === unit).length, expected[i]);
      assert.equal(world.state.rngSeed, simulated.rngSeed);
    }
  }
});

test("R stops on death, no ally, or game end; dead heroes never act", () => {
  for (const mode of ["alone", "death", "over"]) {
    const { world, queen, enemy, events } = setup();
    queen.base.ap = 1500;
    if (mode !== "alone") {
      const ally = add(world, "B", 1);
      ally.hp = 1;
      if (mode === "over") world.state.players.B.livesLost = 6;
    }
    resolveSkill(world, queen, "velvette.r", "own", []);
    assert.equal(attacksOf(events).length, mode === "alone" ? 0 : 1);
    if (mode === "over") assert.equal(world.state.winner, "A");
    kill(world, enemy, queen);
    assert.equal(forceAttackOwnAlly(world, enemy), false);
  }
});

test("Q/E reference utility stays within 10% at AP 0–100 with matching attack damage", () => {
  for (const ap of [0, 50, 100]) {
    const damage = Math.round(70 / 1.32);
    const q = (B.q1 + B.q2 * ap) * (damage + damage); // one denied future attack + one immediate friendly hit
    const e = damage + damage;
    assert.ok(q >= e * 0.9 && q <= e * 1.1);
    assert.equal(B.q0, B.e0);
  }
});

test("forced betrayal keeps the existing fighter exception; voluntary targets remain opposite only", () => {
  const { world, queen, enemy, events } = setup();
  const ally = add(world, "B", 1);
  add(world, "A", 3);
  enemy.role = "fighter";
  assert.deepEqual(attackTargets(world, enemy), [queen]);
  assert.equal(forceAttackOwnAlly(world, enemy), true);
  assert.equal(attacksOf(events)[0]?.target, ally);
  assert.deepEqual(attackTargets(world, enemy), [queen]);
});

test("own-ally target pool excludes self, dead heroes, tokens and Stealth; respects Taunt and marksman tank priority", () => {
  const { world, enemy } = setup();
  const hidden = add(world, "B", 0);
  const dead = add(world, "B", 1);
  const tank = add(world, "B", 3);
  const taunter = add(world, "B", 4);
  tank.role = "tank";
  applyStatus(world, hidden, "stealth", 2);
  kill(world, dead, null);
  summonToken(world, enemy, { kind: "barrel", maxHp: 100 });
  assert.deepEqual(ownAllyTargets(world, enemy, true), [tank, taunter]);
  enemy.role = "marksman";
  assert.deepEqual(ownAllyTargets(world, enemy, true), [tank]);
  assert.deepEqual(ownAllyTargets(world, enemy, false), [tank, taunter]);
  applyStatus(world, taunter, "taunt", 2);
  assert.deepEqual(ownAllyTargets(world, enemy, true), [taunter]);
});

test("E redirects attacks and single-target skills at full power, costs e0, without marks", () => {
  for (const basic of [false, true]) {
    const { world, queen, enemy } = setup();
    const ally = add(world, "B", 1);
    world.state.turn = "B";
    if (basic) openAttack(world, enemy, queen);
    else openSkill(world, enemy, "guest.q", [queen]);
    const mana = world.state.players.A.mana;
    openSkill(world, queen, "velvette.e", [queen]);
    finish(world);
    assert.equal(world.state.players.A.mana, mana - B.e0);
    assert.equal(queen.hp, queen.base.maxHp);
    assert.equal(ally.hp, 420 - (basic ? Math.round(70 / 1.32) : 140));
  }
});

test("E refuses AoE, spells, no ally to hit, or a friendly link without consuming mana/card", () => {
  for (const scenario of ["area", "spell", "alone", "friendly"]) {
    const { world, queen, enemy } = setup();
    if (scenario !== "alone") add(world, "B", 1);
    world.state.turn = scenario === "friendly" ? "A" : "B";
    if (scenario === "spell") {
      world.state.players.B.hand.push({ cid: "ignite", kind: "spell", spellId: "ignite" });
      playSpell(world, "B", "ignite", [queen.uid]);
    } else if (scenario === "friendly") {
      openSkill(world, queen, "velvette.q");
      pass(world, "B");
    } else openSkill(world, enemy, scenario === "area" ? "guest.e" : "guest.q", [queen]);
    const cid = give(world, queen, "velvette.e");
    const mana = world.state.players.A.mana;
    assert.throws(() => playSkill(world, "A", cid, queen.uid, [queen.uid]));
    assert.ok(world.state.players.A.hand.some((c) => c.cid === cid));
    assert.equal(world.state.players.A.mana, mana);
  }
});

test("E chooses from the board at answered-link resolution; no remaining legal ally keeps original target", () => {
  const { world, queen, enemy } = setup();
  const ally = add(world, "B", 1);
  world.state.turn = "B";
  openSkill(world, enemy, "guest.q", [queen]);
  openSkill(world, queen, "velvette.e", [queen]);
  applyStatus(world, ally, "stealth", 2);
  finish(world);
  assert.equal(queen.hp, queen.base.maxHp - 140);
  assert.equal(ally.hp, 420);
});

test("the generic bot discovers Velvette Q/R and her legal Quick E without hero-specific registration", () => {
  const { world, queen, enemy } = setup();
  add(world, "B", 1);
  const q = give(world, queen, "velvette.q");
  const r = give(world, queen, "velvette.r");
  const e = give(world, queen, "velvette.e");
  const main = legalActions(world, "A");
  for (const cid of [q, r]) assert.ok(main.some((a) => a.type === "skill" && a.cardId === cid));
  assert.ok(!main.some((a) => a.type === "skill" && a.cardId === e));
  world.state.turn = "B";
  openSkill(world, enemy, "guest.q", [queen]);
  assert.ok(legalActions(world, "A").some((a) => a.type === "skill" && a.cardId === e));
});

test("E takes priority over the aura roll and chooses only once when the enemy link resolves", () => {
  const { world, queen, enemy } = setup();
  add(world, "B", 1);
  add(world, "B", 3);
  world.state.turn = "B";
  openAttack(world, enemy, queen);
  openSkill(world, queen, "velvette.e", [queen]);
  const expected = { ...world.state };
  random(expected);
  finish(world);
  assert.equal(world.state.rngSeed, expected.rngSeed);
  assert.equal(queen.hp, queen.base.maxHp);
});
