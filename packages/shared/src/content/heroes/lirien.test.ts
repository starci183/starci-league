import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { dealDamage, kill, summonToken, swapLanes } from "../../engine/combat.ts";
import { chooseSummon, createGame, pass, playSkill, skillCost } from "../../engine/game.ts";
import { createHost, getSkill, loadPlugin, type World } from "../../engine/host.ts";
import type { SkillModule } from "../../engine/skill.ts";
import type { Card, Unit } from "../../engine/types.ts";
import { basePlugin } from "../base.ts";
import { clasp } from "./clasp.ts";
import { lirien, PRISM } from "./lirien.ts";
import { mirri } from "./mirri.ts";

const targetSkill = (slot: "Q" | "E" | "R"): SkillModule => ({
  id: `target.${slot}`, slot, name: "Target", cost: 0, speed: "normal", target: { kind: "oneEnemy" },
  resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 140, "true"); },
});

const duel = (a = "lirien", b = "target", seed = 7): { world: World; ua: Unit; ub: Unit } => {
  const host = createHost();
  loadPlugin(host, basePlugin);
  loadPlugin(host, { id: "lirien-cast-tests", heroes: [lirien, clasp, mirri] });
  loadPlugin(host, { id: "lirien-test", heroes: [{
    id: "target", name: "Target", role: "fighter", damageType: "physical",
    stats: { maxHp: 420, ad: 70, ap: 0, armor: 32, mr: 32 },
    skills: { Q: targetSkill("Q"), E: targetSkill("E"), R: targetSkill("R") },
  }] });
  const world = createGame(host, { seed, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  return { world, ua, ub };
};

test("Prism is flat per mark, independent of max HP, and never caps or recurses", () => {
  for (const maxHp of [5000, 10000]) {
    const { world, ua, ub } = duel();
    ub.base.maxHp = ub.hp = maxHp;
    ub.base.mr = 0;
    ub.stacks[PRISM] = 1000;
    resolveSkill(world, ua, "lirien.q", "own", [ub]);
    if (maxHp === 5000) {
      assert.equal(ub.hp, 0);
      assert.equal(ub.stacks[PRISM], 0, "death clears marks");
    } else {
      assert.equal(maxHp - ub.hp, 108 + 2 * (1000 + 1001 + 1002));
      assert.equal(ub.stacks[PRISM], 1003);
    }
  }
  const losses = [420, 10000].map((maxHp) => {
    const { world, ua, ub } = duel();
    ub.base.maxHp = ub.hp = maxHp;
    ub.stacks[PRISM] = 6;
    resolveSkill(world, ua, "lirien.q", "own", [ub]);
    assert.equal(ub.stacks[PRISM], 9);
    return maxHp - ub.hp;
  });
  assert.deepEqual(losses, [113, 113]);
});

test("Only damaging skill hits on enemy heroes trigger Prism", () => {
  const { world, ua, ub } = duel();
  ub.stacks[PRISM] = 6;
  ub.shield = 1000;
  resolveSkill(world, ua, "lirien.q", "own", [ub]);
  assert.equal(ub.stacks[PRISM], 6, "fully shielded hits deal no HP damage");
  dealDamage(world, ua, ub, 10, "true", null);
  dealDamage(world, ua, ub, 10, "true", "item.test");
  dealDamage(world, ua, ua, 10, "true", "lirien.q");
  const token = summonToken(world, ub, { kind: "test.crystal", maxHp: 500 });
  resolveSkill(world, ua, "lirien.r", "own", []);
  assert.equal(token.stacks[PRISM], undefined);
  assert.equal(ua.stacks[PRISM], undefined);
  assert.equal(ub.stacks[PRISM], 6);
  ub.shield = 0;
  dealDamage(world, ua, ub, 10, "true", null);
  dealDamage(world, ua, ub, 10, "true", "item.test");
  assert.equal(ub.stacks[PRISM], 6);
});

test("Q stops after lethal shard or lethal Prism bonus", () => {
  for (const hp of [20, 40]) {
    const { world, ua, ub } = duel();
    ub.base.mr = 0;
    ub.hp = hp;
    ub.stacks[PRISM] = 6;
    resolveSkill(world, ua, "lirien.q", "own", [ub]);
    assert.equal(ub.hp, 0);
    assert.equal(ub.stacks[PRISM], 0);
    assert.equal(world.state.players.B.livesLost, 1);
  }
});

test("Mage temporary Q costs zero, deals 70% shard damage and still triggers Prism per shard", () => {
  const { world, ua, ub } = duel();
  const card = world.state.players.A.hand.find((c) => c.kind === "skill" && c.temp && c.skillId === "lirien.q");
  assert.ok(card, "seed produces the engine's temporary Q");
  const mana = world.state.players.A.mana;
  playSkill(world, "A", card.cid, ua.uid, [ub.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.equal(world.state.players.A.mana, mana);
  assert.equal(420 - ub.hp, 62, "3 * round(36 * .7 / 1.32) + round(2 / 1.32) + round(4 / 1.32)");
  assert.equal(ub.stacks[PRISM], 3);
});

test("R reads marks per enemy, adds flat Prism damage and one mark, without consuming marks", () => {
  const { world, ua, ub } = duel();
  ub.base.mr = 0;
  ub.stacks[PRISM] = 6;
  ua.base.ap = 100;
  resolveSkill(world, ua, "lirien.r", "own", []);
  assert.equal(420 - ub.hp, 95 + 15 * 6 + 60 + 12);
  assert.equal(ub.stacks[PRISM], 7);
});

test("Borrowed skills keep shards and target marks but do not borrow Lirien's passive", () => {
  const { world, ua, ub } = duel("clasp");
  ub.base.mr = ub.base.armor = 0;
  ub.stacks[PRISM] = 6;
  resolveSkill(world, ua, "lirien.q", "stolen", [ub]);
  assert.equal(420 - ub.hp, 3 * Math.round(36 + .15 * ua.base.ad));
  assert.equal(ub.stacks[PRISM], 6);
  const copy = duel("mirri");
  copy.ub.base.mr = 0;
  copy.ub.stacks[PRISM] = 6;
  resolveSkill(copy.world, copy.ua, "lirien.r", "copied", []);
  assert.equal(420 - copy.ub.hp, Math.round(95 + 90 + .6 * copy.ua.base.ad));
  assert.equal(copy.ub.stacks[PRISM], 6);
});

test("Lirien's borrowed skill hits trigger her own passive", () => {
  const { world, ua, ub } = duel();
  ub.stacks[PRISM] = 6;
  resolveSkill(world, ua, "target.Q", "stolen", [ub]);
  assert.equal(420 - ub.hp, 140 + 9);
  assert.equal(ub.stacks[PRISM], 7);
  kill(world, ub, ua);
  assert.equal(ub.stacks[PRISM], 0);
});

const giveSkill = (world: World, caster: Unit, skillId: string, extra: Partial<Extract<Card, { kind: "skill" }>> = {}): string => {
  const cid = `ward-test-${world.state.nextId++}`;
  world.state.players[caster.side].hand.push({ cid, kind: "skill", heroId: caster.heroId, skillId, ...extra });
  return cid;
};

const answerWard = (world: World, attacker: Unit, lirien: Unit, victim = lirien, temp = false): void => {
  playSkill(world, "A", giveSkill(world, attacker, "target.Q"), attacker.uid, [victim.uid]);
  const extra = temp ? { temp: true, fixedCost: 0, power: .7 } : {};
  playSkill(world, "B", giveSkill(world, lirien, "lirien.e", extra), lirien.uid);
};

const finishWard = (world: World): void => {
  pass(world, "A");
  pass(world, "B");
};

test("Ward retains 67% damage and returns exactly three skill hits, each reading then adding a Prism", () => {
  for (const marks of [0, 6, 100]) {
    const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
    attacker.base.maxHp = attacker.hp = 10000;
    attacker.base.mr = 0;
    attacker.stacks[PRISM] = marks;
    const hits: { skillId: string | null; amount: number; marks: number }[] = [];
    world.host.heroes.get("target")!.passive = { onEvent: (_w, _carrier, event) => {
      if (event.type === "damageDealt" && event.source === lirien && event.target === attacker) {
        hits.push({ skillId: event.skillId, amount: event.amount, marks: attacker.stacks[PRISM] ?? 0 });
      }
    } };
    answerWard(world, attacker, lirien);
    finishWard(world);
    assert.equal(330 - lirien.hp, 94);
    assert.deepEqual(hits.filter((h) => h.skillId === "lirien.e"), [0, 1, 2].map((n) => ({ skillId: "lirien.e", amount: 15, marks: marks + n })));
    assert.deepEqual(hits.filter((h) => h.skillId === "lirien.passive").map((h) => h.amount), [marks, marks + 1, marks + 2].filter((n) => n > 0).map((n) => n * 2));
    assert.equal(attacker.stacks[PRISM], marks + 3);
    assert.equal(10000 - attacker.hp, 45 + 2 * (3 * marks + 3));
  }
});

test("Ward protects an ally; shields and mitigation do not erase the blocked shard budget", () => {
  const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
  const ally: Unit = { ...structuredClone(lirien), uid: "ward-ally", heroId: "target", lane: 1, shield: 1000 };
  world.state.units.push(ally);
  getSkill(world.host, "target.Q").resolve = (ctx) => { ctx.deal(ctx.targets[0]!, 140, "magic"); };
  answerWard(world, attacker, lirien, ally);
  finishWard(world);
  assert.equal(lirien.hp, 330);
  assert.equal(ally.hp, 330);
  assert.equal(ally.shield, 1000 - Math.round(140 * .67 / 1.36));
  assert.equal(420 - attacker.hp, 41);
  assert.equal(attacker.stacks[PRISM], 3);
});

test("Ward shards follow the caster UID after a lane swap, leaving its old lane occupant untouched", () => {
  const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
  const neighbor: Unit = { ...structuredClone(attacker), uid: "ward-neighbor", lane: 1 };
  world.state.units.push(neighbor);
  answerWard(world, attacker, lirien);
  assert.equal(swapLanes(world, attacker, neighbor), true);
  assert.equal(attacker.lane, 1);
  assert.equal(neighbor.lane, 2);
  finishWard(world);
  assert.equal(420 - attacker.hp, 41);
  assert.equal(attacker.stacks[PRISM], 3);
  assert.equal(neighbor.hp, 420);
  assert.equal(neighbor.stacks[PRISM], undefined);
});

test("Ward sums an enemy's multiple hits before splitting the blocked damage into three shards", () => {
  const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
  getSkill(world.host, "target.Q").resolve = (ctx) => {
    ctx.deal(ctx.targets[0]!, 70, "true");
    ctx.deal(ctx.targets[0]!, 70, "true");
  };
  answerWard(world, attacker, lirien);
  finishWard(world);
  assert.equal(330 - lirien.hp, 94);
  assert.equal(420 - attacker.hp, 41);
  assert.equal(attacker.stacks[PRISM], 3);
});

test("Ward carries its blocked-damage accounting into nested copied skills", () => {
  const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
  getSkill(world.host, "target.Q").resolve = (ctx) => { ctx.castCopied("target.E", ctx.targets); };
  answerWard(world, attacker, lirien);
  finishWard(world);
  assert.equal(330 - lirien.hp, 94);
  assert.equal(420 - attacker.hp, 41);
  assert.equal(attacker.stacks[PRISM], 3);
});

test("Temporary Ward costs zero and blocks/returns 70% of the usual budget, with all three Prism hits", () => {
  const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
  const mana = world.state.players.B.mana;
  answerWard(world, attacker, lirien, lirien, true);
  finishWard(world);
  assert.equal(world.state.players.B.mana, mana);
  assert.equal(330 - lirien.hp, 108);
  assert.equal(420 - attacker.hp, 29, "three 8-damage shards plus flat Prism bonuses 2 and 3");
  assert.equal(attacker.stacks[PRISM], 3);
});

test("Ward stops shards after the caster dies and returns nothing for a skill with no damage", () => {
  const lethal = duel("target", "lirien");
  lethal.ua.hp = 1;
  answerWard(lethal.world, lethal.ua, lethal.ub);
  finishWard(lethal.world);
  assert.equal(lethal.ua.hp, 0);
  assert.equal(lethal.ua.stacks[PRISM], 0);
  assert.equal(lethal.world.state.players.A.livesLost, 1);
  const harmless = duel("target", "lirien");
  getSkill(harmless.world.host, "target.Q").resolve = (ctx) => { ctx.shield(ctx.caster, 20); };
  answerWard(harmless.world, harmless.ua, harmless.ub);
  finishWard(harmless.world);
  assert.equal(harmless.ua.hp, 420);
  assert.equal(harmless.ua.shield, 20);
  assert.equal(harmless.ua.stacks[PRISM], undefined);
});

test("Ward accepts exactly one chosen enemy hero, including a one-pick up-to skill, but rejects areas and tokens", () => {
  const { world, ua: attacker, ub: lirien } = duel("target", "lirien");
  const skill = getSkill(world.host, "target.Q");
  playSkill(world, "A", giveSkill(world, attacker, skill.id), attacker.uid, [lirien.uid]);
  const ward = getSkill(world.host, "lirien.e");
  skill.target = { kind: "upToEnemies", count: 2 };
  assert.equal(skillCost(world, ward, lirien), 25);
  const ally: Unit = { ...structuredClone(lirien), uid: "ward-second-target", lane: 1 };
  world.state.units.push(ally);
  world.state.chain[0]!.targetUids.push(ally.uid);
  assert.equal(skillCost(world, ward, lirien), null);
  skill.target = { kind: "allEnemies" };
  assert.equal(skillCost(world, ward, lirien), null);
  skill.target = { kind: "oneEnemy" };
  skill.targetsTokens = true;
  const token = summonToken(world, lirien, { kind: "ward-token", maxHp: 100 });
  world.state.chain[0]!.targetUids = [token.uid];
  assert.equal(skillCost(world, ward, lirien), null);
});

test("Q and Ward have equal mana and benchmark power within 10% at zero and six Prisms", () => {
  for (const marks of [0, 6]) {
    const q = duel();
    q.ub.stacks[PRISM] = marks;
    resolveSkill(q.world, q.ua, "lirien.q", "own", [q.ub]);
    const qPower = 420 - q.ub.hp;
    const e = duel("target", "lirien");
    e.ua.stacks[PRISM] = marks;
    answerWard(e.world, e.ua, e.ub);
    finishWard(e.world);
    const ePower = 140 - (330 - e.ub.hp) + (420 - e.ua.hp);
    assert.equal(getSkill(q.world.host, "lirien.q").cost, 25);
    assert.equal(e.world.state.players.B.mana, 55);
    assert.ok(Math.abs(ePower / qPower - 1) < .1, `Q ${qPower}, Ward ${ePower}`);
  }
});
