import assert from "node:assert/strict";
import { test } from "node:test";
import { oppositeOf, resolveSkill } from "../../engine/cast.ts";
import { applyStatus, emit, kill, mitigate, summonToken, swapLanes } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, discardCards, endTurn, equipItem, pass, playSkill, strike } from "../../engine/game.ts";
import { createHost, loadPlugin, type HeroDef, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import { isTempCard, type Side, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { CASTS, EMPTY_AD, EMPTY_HP, ATTACK_READY } from "./valbrand.ts";

const B = BALANCE.valbrand;
const probe: HeroDef = {
  id: "probe", name: "Probe", role: "mage", damageType: "magic",
  stats: { maxHp: 420, ad: 80, ap: 0, armor: 32, mr: 32 },
  skills: {
    Q: { id: "probe.q", slot: "Q", name: "Hit", speed: "normal", cost: 0, target: { kind: "oneEnemy" },
      resolve: (ctx) => { for (const target of ctx.targets) ctx.deal(target, 40, "true"); } },
    E: { id: "probe.e", slot: "E", name: "Answer", speed: "quick", cost: 0, target: { kind: "oneEnemy" }, resolve: () => {} },
    R: { id: "probe.r", slot: "R", name: "Verdict", speed: "normal", cost: 0, target: { kind: "oneEnemy" }, resolve: () => {} },
  },
};

const duel = (a = "valbrand", b = "probe"): { world: World; ua: Unit; ub: Unit } => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  loadPlugin(host, { id: "valbrand-tests", heroes: [probe], items: [
    { id: "test-item", name: "Test item", stats: { maxHp: 100, ad: 20 } },
    { id: "test-reach", name: "Test reach", stats: {}, anyTarget: true },
  ] });
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] }, sharedAttacks: 100 });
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
  emit(world, { type: "summoned", unit });
  return unit;
};
const giveSkill = (world: World, caster: Unit, skillId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[caster.side].hand.push({ cid, kind: "skill", skillId, heroId: caster.heroId });
  return cid;
};
const settle = (world: World): void => {
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
};
const cast = (world: World, caster: Unit, skillId: string, targets: Unit[] = []): void => {
  playSkill(world, caster.side, giveSkill(world, caster, skillId), caster.uid, targets.map((t) => t.uid));
  settle(world);
};
const equip = (world: World, unit: Unit, itemId = "test-item"): void => {
  const cid = `item-${world.state.nextId++}`;
  world.state.players[unit.side].hand.push({ cid, kind: "item", itemId });
  equipItem(world, unit.side, cid, unit.uid);
};
const nextTurn = (world: World): void => {
  endTurn(world, world.state.turn);
  const pending = world.state.pendingDiscard;
  if (pending) discardCards(world, pending.side, world.state.players[pending.side].hand.filter((c) => !isTempCard(c)).slice(0, pending.count).map((c) => c.cid));
};
const physical = (target: Unit, amount: number): number => Math.round(mitigate(target, amount, "physical"));

test("Steadfast grants HP/AD per empty slot, preserves item stats and clamps current HP", () => {
  const { world, ua } = duel();
  assert.deepEqual([ua.base.maxHp, ua.hp, ua.base.ad, ua.stacks[EMPTY_HP], ua.stacks[EMPTY_AD]], [495, 495, 105, 45, 30]);
  emit(world, { type: "summoned", unit: ua });
  assert.equal(ua.base.maxHp, 495);
  ua.hp = 200;
  for (let items = 1; items <= RULES.itemSlots; items++) {
    equip(world, ua);
    assert.equal(ua.base.maxHp, B.stats.maxHp + items * 100 + (3 - items) * B.p1);
    assert.equal(ua.base.ad, B.stats.ad + items * 20 + (3 - items) * B.p2);
    assert.equal(ua.hp, 200 + items * 100, "losing empty-slot max HP does not inflict damage");
  }
  const fresh = duel();
  equip(fresh.world, fresh.ua, "test-reach");
  assert.deepEqual([fresh.ua.base.maxHp, fresh.ua.hp], [480, 480]);
});

test("skill-free own turns ready one attack; attacks, other heroes and an off-turn E do not disqualify the next turn", () => {
  const { world, ua, ub } = duel();
  cast(world, addUnit(world, "A", "probe", 1), "probe.q", [ub]);
  world.state.players.A.hand.push({ cid: "test-basic", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "test-basic");
  settle(world);
  assert.equal(ua.stacks[ATTACK_READY] ?? 0, 0);
  nextTurn(world);
  assert.equal(ua.stacks[ATTACK_READY], 1);
  playSkill(world, "B", giveSkill(world, ub, "probe.q"), ub.uid, [ua.uid]);
  playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid);
  settle(world);
  nextTurn(world);
  assert.equal(ua.stacks[ATTACK_READY], 1, "no award on the enemy's turn");
  while (world.state.turn !== "A") nextTurn(world);
  nextTurn(world);
  assert.equal(ua.stacks[ATTACK_READY], 1, "another skill-free turn refreshes rather than accumulates");
});

for (const skill of ["valbrand.q", "valbrand.e", "valbrand.r", "probe.q"]) {
  test(`${skill} on Valbrand's own turn forfeits the next attack bonus, including stolen skills`, () => {
    const { world, ua, ub } = duel();
    const cid = giveSkill(world, ua, skill);
    if (skill === "probe.q") {
      const card = world.state.players.A.hand.find((c) => c.cid === cid);
      assert.ok(card?.kind === "skill");
      card.stolen = true;
    }
    playSkill(world, "A", cid, ua.uid, [ub.uid]);
    settle(world);
    nextTurn(world);
    assert.equal(ua.stacks[ATTACK_READY] ?? 0, 0);
  });
}

for (const fizzle of ["negated", "silenced", "no-target", "dodged"] as const) {
  test(`a played ${fizzle} skill still forfeits the next attack bonus`, () => {
    const { world, ua, ub } = duel();
    playSkill(world, "A", giveSkill(world, ua, "valbrand.q"), ua.uid);
    const link = world.state.chain[0];
    assert.ok(link);
    if (fizzle === "negated") link.mod = { negate: true, damageScale: 1, reflect: 0, byUid: ub.uid, bySkillId: "probe.e" };
    if (fizzle === "silenced") applyStatus(world, ua, "silence", 1, ub.uid);
    if (fizzle === "no-target") kill(world, ub, ua);
    if (fizzle === "dodged") link.mod = { excludeUids: [ub.uid], damageScale: 1, reflect: 0, byUid: ub.uid, bySkillId: "probe.e" };
    settle(world);
    nextTurn(world);
    assert.equal(ua.stacks[ATTACK_READY] ?? 0, 0);
  });
}

test("refused skills allow the bonus; death clears readiness and respawn retains empty-slot stats", () => {
  const { world, ua, ub } = duel();
  applyStatus(world, ua, "silence", 1, ub.uid);
  assert.throws(() => playSkill(world, "A", giveSkill(world, ua, "valbrand.q"), ua.uid), /Câm Lặng/);
  nextTurn(world);
  assert.equal(ua.stacks[ATTACK_READY], 1);
  kill(world, ua, ub);
  while (world.state.round < 4) nextTurn(world);
  assert.equal(ua.respawnRound, null);
  assert.deepEqual([ua.stacks[ATTACK_READY], ua.base.maxHp, ua.hp, ua.base.ad], [0, 495, 495, 105]);
});

test("the next basic attack gets one flat bonus, with no growth across skill-free turns", () => {
  const { world, ua, ub } = duel();
  ub.hp = ub.base.maxHp = 100000;
  assert.equal(strike(world, ua, ub), physical(ub, 105), "no previous own turn on arrival");
  for (let i = 0; i < 6; i++) nextTurn(world);
  assert.equal(ua.stacks[ATTACK_READY], 1);
  assert.equal(ua.stacks["valbrand.steel"], undefined);
  assert.equal(strike(world, ua, ub), physical(ub, 105 * (1 + B.p3)));
  assert.equal(ua.stacks[ATTACK_READY], 0);
  assert.equal(strike(world, ua, ub), physical(ub, 105), "only the next attack is empowered");
});

for (const cardless of [false, true]) {
  test(`the flat bonus covers all critical hits of one ${cardless ? "cardless" : "normal"} attack`, () => {
    const { world, ua, ub } = duel();
    ub.hp = ub.base.maxHp = 100000;
    nextTurn(world);
    ua.base.crit = 1;
    ua.base.attackSpeed = 2;
    const amount = 105 * RULES.critDamage * 0.6;
    const count = cardless ? 1 : 2;
    assert.equal(strike(world, ua, ub, { cardless, scale: 0.6 }), count * physical(ub, amount * (1 + B.p3)));
    assert.equal(ua.stacks[ATTACK_READY], 0);
    assert.equal(strike(world, ua, ub, { cardless, scale: 0.6 }), count * physical(ub, amount));
  });
}

test("a current-turn skill does not spend the previous turn's bonus, but removes it at turn end", () => {
  const { world, ua, ub } = duel();
  ub.hp = ub.base.maxHp = 100000;
  nextTurn(world);
  while (world.state.turn !== "A") nextTurn(world);
  const before = ub.hp;
  cast(world, ua, "valbrand.q");
  assert.equal(before - ub.hp, 154, "the passive never strengthens skills");
  assert.equal(ua.stacks[ATTACK_READY], 1);
  nextTurn(world);
  assert.equal(ua.stacks[ATTACK_READY], 0, "the latest own turn replaces the previous qualification");
  assert.equal(strike(world, ua, ub), physical(ub, 105));
});

test("an attack into a shield or a blind miss consumes readiness once", () => {
  for (const miss of [false, true]) {
    const { world, ua, ub } = duel();
    nextTurn(world);
    if (miss) applyStatus(world, ua, "blind", 1, ub.uid);
    else ub.shield = 1000;
    assert.equal(strike(world, ua, ub), 0);
    assert.equal(ua.stacks[ATTACK_READY], 0);
  }
});

test("Q/E values match within 10% with items; Q silences and E heals only HP actually lost", () => {
  for (let items = 0; items <= 3; items++) {
    const q = duel();
    const e = duel();
    for (let i = 0; i < items; i++) { equip(q.world, q.ua); equip(e.world, e.ua); }
    e.ua.hp = 100;
    cast(q.world, q.ua, "valbrand.q");
    cast(e.world, e.ua, "valbrand.e");
    const qValue = 420 - q.ub.hp;
    const eDamage = 420 - e.ub.hp;
    const healing = e.ua.hp - 100;
    assert.ok(Math.abs(qValue - eDamage - healing) / qValue <= 0.1);
    assert.equal(q.ub.statuses.find((s) => s.id === "silence")?.turns, 1);
    if (items === 0) assert.deepEqual([qValue, eDamage, healing], [154, 110, 44]);
  }
  const shielded = duel();
  shielded.ua.hp = 100;
  shielded.ub.shield = 1000;
  cast(shielded.world, shielded.ua, "valbrand.e");
  assert.equal(shielded.ua.hp, 100);
  const overkill = duel();
  overkill.ua.hp = 100;
  overkill.ub.hp = 10;
  cast(overkill.world, overkill.ua, "valbrand.e");
  assert.equal(overkill.ua.hp, 104);
});

for (const skill of ["valbrand.q", "valbrand.e", "valbrand.r"]) {
  test(`${skill} hits only opposite, ignores tank pull, never splashes or scales with other lanes`, () => {
    const { world, ua, ub } = duel();
    const others = [addUnit(world, "B", "probe", 0), addUnit(world, "B", "probe", 1),
      addUnit(world, "B", "probe", 3), addUnit(world, "B", "probe", 4)];
    others[1]!.role = "tank";
    const hp = others.map((u) => u.hp);
    cast(world, ua, skill, [others[0]!]);
    assert.deepEqual(others.map((u) => u.hp), hp);
    assert.ok(!others[1]!.pullUsed);
    assert.equal(420 - ub.hp, skill.endsWith("q") ? 154 : skill.endsWith("e") ? 110 : 246);
    if (skill !== "valbrand.r") {
      const dead = duel();
      kill(dead.world, addUnit(dead.world, "B", "probe", 1), dead.ua);
      cast(dead.world, dead.ua, skill);
      assert.equal(dead.ub.hp, ub.hp);
    }
  });
}

test("R reads only empty-slot HP/AD, never target HP, item stats, attack readiness or copied donor stats", () => {
  for (const targetHp of [420, 4200]) {
    for (let items = 0; items <= 3; items++) {
      const { world, ua, ub } = duel();
      for (let i = 0; i < items; i++) equip(world, ua);
      ub.hp = ub.base.maxHp = targetHp;
      ub.base.armor = ub.base.mr = 1000;
      ua.stacks[ATTACK_READY] = 1;
      cast(world, ua, "valbrand.r");
      assert.equal(targetHp - ub.hp, 120 + (3 - items) * 42);
    }
  }
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  world.state.players.A.mana = 200;
  cast(world, mirri, "mirri.r");
  assert.equal(495 - valbrand.hp, 120);
  assert.equal(mirri.base.maxHp, BALANCE.mirri.stats.maxHp);
  assert.equal(mirri.stacks[EMPTY_HP], undefined);
  assert.equal(mirri.stacks[ATTACK_READY], undefined);
});

test("borrowed Q/E use adaptive power/type; stolen R stays true without Steadfast; recycled Q loses Silence", () => {
  for (const skill of ["valbrand.q", "valbrand.e", "valbrand.r"]) {
    const { world, ua, ub } = duel("probe", "probe");
    ua.base.ap = 120;
    ua.hp = 100;
    ub.base.armor = 1000;
    const cid = giveSkill(world, ua, skill);
    const card = world.state.players.A.hand.find((c) => c.cid === cid);
    assert.ok(card?.kind === "skill");
    card.stolen = true;
    playSkill(world, "A", cid, ua.uid);
    settle(world);
    assert.equal(420 - ub.hp, skill.endsWith("q") ? 170 : skill.endsWith("e") ? 121 : 120);
    assert.equal(ua.stacks[CASTS.Q], undefined);
    assert.equal(ua.stacks[ATTACK_READY], undefined);
  }
  const recycled = duel("probe", "probe");
  resolveSkill(recycled.world, recycled.ua, "valbrand.q", "recycled", []);
  assert.equal(recycled.ub.statuses.length, 0);
});

test("E answers only when targeted, hits opposite rather than the off-lane attacker, and resets its limit every turn", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", "probe", 1);
  const attacker = addUnit(world, "B", "probe", 3);
  cast(world, ua, "valbrand.e");
  assert.throws(() => playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid), /chưa dùng được/);
  nextTurn(world);
  assert.throws(() => playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid));
  playSkill(world, "B", giveSkill(world, attacker, "probe.q"), attacker.uid, [ally.uid]);
  assert.throws(() => playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid), /chưa dùng được/);
  settle(world);
  playSkill(world, "B", giveSkill(world, attacker, "probe.q"), attacker.uid, [ua.uid]);
  const hp = ub.hp;
  playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid);
  settle(world);
  assert.equal(hp - ub.hp, 110);
  assert.equal(attacker.hp, 420);
  assert.equal(ua.stacks[CASTS.E], 1);
});

test("Q twice/R once each turn; skills cannot bypass opposite through redirects, dead targets or tokens", () => {
  const limited = duel();
  limited.ub.hp = limited.ub.base.maxHp = 2000;
  for (const [skill, count] of [["valbrand.q", 2], ["valbrand.r", 1]] as const) {
    for (let i = 0; i < count; i++) cast(limited.world, limited.ua, skill);
    assert.throws(() => playSkill(limited.world, "A", giveSkill(limited.world, limited.ua, skill), limited.ua.uid), /chưa dùng được/);
  }
  for (const skill of ["valbrand.q", "valbrand.e", "valbrand.r"]) {
    const { world, ua, ub } = duel();
    const guard = addUnit(world, "B", "borvik", 1);
    const hp = guard.hp;
    playSkill(world, "A", giveSkill(world, ua, skill), ua.uid);
    const link = world.state.chain[0];
    assert.ok(link);
    link.mod = { redirect: true, redirectUid: guard.uid, damageScale: 0.6, reflect: 0, byUid: guard.uid, bySkillId: "borvik.e" };
    settle(world);
    assert.deepEqual([ub.hp, guard.hp, guard.statuses.length], [420, hp, 0]);
    kill(world, ub, ua);
    const token = summonToken(world, guard, { kind: "test", maxHp: 150 });
    assert.equal(oppositeOf(world, token), null);
    resolveSkill(world, ua, skill, "own", [token]);
    assert.equal(token.hp, 150);
    assert.equal(guard.hp, hp);
  }
});

test("basic attacks never hit tokens or off-lane item targets; a target moved away before resolution is still hit (locked)", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "probe", 1);
  const token = summonToken(world, ub, { kind: "test", maxHp: 150 });
  assert.equal(strike(world, ua, token), 0);
  equip(world, ua, "test-reach");
  const before = world.state.players.A.actsThisTurn;
  assert.throws(() => attack(world, "A", ua.uid, other.uid, null), /mục tiêu/);
  assert.equal(world.state.players.A.actsThisTurn, before, "illegal off-lane targeting spends no action");
  assert.equal(other.hp, 420);
  const card = world.state.players.A.hand.find((c) => c.kind === "attack");
  assert.ok(card);
  attack(world, "A", ua.uid, ub.uid, card.cid);
  swapLanes(world, ub, other);
  settle(world);
  // Khoá theo tướng (owner 2026-12-05): the attack keeps the hero that stood in front when it was declared.
  assert.ok(ub.hp < 420, "the locked target is hit in its new lane");
  assert.equal(other.hp, 420, "the hero that moved in front is not hit");
});

test("E can answer a basic attack but cannot chain onto an allied skill that does not target him", () => {
  const { world, ua, ub } = duel();
  playSkill(world, "A", giveSkill(world, ua, "valbrand.q"), ua.uid);
  pass(world, "B");
  assert.throws(() => playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid), /chưa dùng được/);
  pass(world, "A");
  nextTurn(world);
  const card = world.state.players.B.hand.find((c) => c.kind === "attack");
  assert.ok(card);
  attack(world, "B", ub.uid, ua.uid, card.cid);
  ua.hp = 100;
  playSkill(world, "A", giveSkill(world, ua, "valbrand.e"), ua.uid);
  settle(world);
  assert.equal(ua.hp, 100 + 44 - Math.round(mitigate(ua, ub.base.ad, ub.damageType)), "E heals before the answered attack lands");
});

test("skills keep the hero locked in front at cast after movement; borrowed redirects cannot hit an off-lane guard", () => {
  for (const skill of ["valbrand.q", "valbrand.e", "valbrand.r"]) {
    const { world, ua, ub } = duel();
    const other = addUnit(world, "B", "probe", 1);
    playSkill(world, "A", giveSkill(world, ua, skill), ua.uid);
    swapLanes(world, ub, other);
    settle(world);
    // Khoá theo tướng (owner 2026-12-05): the unit opposite at cast is hit in its new lane, not the one now opposite.
    assert.equal(other.hp, 420);
    assert.equal(420 - ub.hp, skill.endsWith("q") ? 154 : skill.endsWith("e") ? 110 : 246);
    const borrowed = duel("probe", "probe");
    const guard = addUnit(borrowed.world, "B", "probe", 1);
    assert.equal(resolveSkill(borrowed.world, borrowed.ua, skill, "copied", [guard], [], 1, { fixedTargets: true }), 0);
    assert.deepEqual([guard.hp, guard.statuses.length], [420, 0]);
  }
});
