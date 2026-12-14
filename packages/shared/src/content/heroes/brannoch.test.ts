import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, dealDamage, emit, isAlive, kill, pullToLane, removeStatus, summonToken, swapLanes } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type World } from "../../engine/host.ts";
import type { Origin, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { MOMENTUM, PINNED } from "./brannoch.ts";

const B = BALANCE.brannoch;
/** p1 is an X,Y count (certain whole part, the fraction is the chance of one more): one hit gives lo..hi Momentum. */
const lo = Math.floor(B.p1);
const hi = Math.ceil(B.p1);
const within = (value: number | undefined, min: number, max: number, note = ""): void =>
  assert.ok((value ?? 0) >= min && (value ?? 0) <= max, `${note} ${value} not in ${min}..${max}`);
const duel = (a = "brannoch", b = "mirri") => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  world.state.players.A.hand = [];
  world.state.players.B.hand = [];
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
const card = (world: World, unit: Unit, slot: "q" | "e" | "r") => {
  const cid = `card-${world.state.nextId++}`;
  world.state.players[unit.side].hand.push({ cid, kind: "skill", heroId: "brannoch", skillId: `brannoch.${slot}` });
  return cid;
};
const settle = (world: World): void => {
  const priority = world.state.priority;
  assert.ok(priority);
  pass(world, priority);
  pass(world, priority === "A" ? "B" : "A");
};
const seedChain = (world: World, ua: Unit, ub: Unit, count: number): void => {
  dealDamage(world, ua, ub, 1, "true", null); // marks the prey (round 1, 0 Momentum)
  ua.stacks["brannoch.prey." + ub.uid] = 0; // pretend it was marked in an earlier round: hits now build Momentum
  ua.stacks[MOMENTUM] = count;
};

test("Timber Hook pins its prey against swaps, pulls and jumps for one own turn, independently of Root", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "B", "lirien", 1);
  addUnit(world, "A", "lirien", 1);
  resolveSkill(world, ua, "brannoch.e", "own", [ub]);
  assert.equal(ub.statuses.find((s) => s.id === PINNED)?.turns, 1);
  removeStatus(world, ub, "root");
  assert.equal(swapLanes(world, ub, ally), false);
  assert.equal(swapLanes(world, ally, ub), false, "cannot move a pinned swap partner");
  assert.equal(pullToLane(world, ub, 1), false);
  assert.equal(pullToLane(world, ally, 2), false);
  resolveSkill(world, ub, "ravessa.e", "stolen", [world.state.units.find((u) => u.side === "A" && u.lane === 1)!]);
  assert.equal(ub.lane, 2, "a jump also uses the movement guard");
  endTurn(world, "A");
  endTurn(world, "B");
  assert.equal(ub.statuses.some((s) => s.id === PINNED), false);
  assert.equal(swapLanes(world, ub, ally), true);
});

test("Recycled Timber Hook deals damage without Root or its movement lock", () => {
  const { world, ua, ub } = duel();
  resolveSkill(world, ua, "brannoch.e", "recycled", [ub]);
  assert.ok(ub.hp < ub.base.maxHp);
  assert.ok(!ub.statuses.some((s) => s.id === "root" || s.id === PINNED));
});

test("Momentum: each multi-hit attack hit gains 1.0 and boosts the following hit", () => {
  const { world, ua, ub } = duel();
  ua.base.attackSpeed = 3;
  ub.base.armor = 0;
  ub.hp = ub.base.maxHp = 5000;
  seedChain(world, ua, ub, 0);
  ub.hp = 5000;
  world.state.players.A.hand.push({ cid: "attack", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "attack");
  settle(world);
  within(ua.stacks[MOMENTUM], 3 * lo, 3 * hi, "three hits");
  const damage = (step: number) => [0, 1, 2].reduce((sum, m) => sum + Math.round(B.stats.ad * (1 + m * step * B.p2)), 0);
  within(5000 - ub.hp, damage(lo), damage(hi), "damage follows the Momentum rolled so far");
});
test("Momentum: no-cast turns build through the cardless attack; turn boundaries do not break it", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 0);
  world.state.players.A.hand.push({ cid: "test-basic", kind: "attack" });
  attack(world, "A", ua.uid, ub.uid, "test-basic");
  settle(world);
  const built = ua.stacks[MOMENTUM] ?? 0;
  within(built, lo, hi, "one cardless hit");
  const hp = ub.hp;
  endTurn(world, "A");
  assert.equal(ub.hp, hp, "no bleed");
  assert.equal(ua.stacks[MOMENTUM], built);
});
test("Momentum: uncapped; shielded hits count, misses and item procs do not", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 1000);
  ub.shield = 100000;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  assert.equal(ua.stacks[MOMENTUM], 1001);
  dealDamage(world, ua, ub, 1, "true", "item:test");
  assert.equal(ua.stacks[MOMENTUM], 1001);
  applyStatus(world, ua, "blind", 1);
  dealDamage(world, ua, ub, 1, "true", null);
  assert.equal(ua.stacks[MOMENTUM], 1001);
});
test("Momentum: the enemy moving the prey SUSPENDS the chain; the enemy bringing it back resumes it with no loss", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "lirien", 4);
  world.state.turn = "B";
  seedChain(world, ua, ub, 7);
  assert.ok(swapLanes(world, ub, other));
  assert.equal(ua.stacks[MOMENTUM], 7, "suspended, nothing lost yet");
  assert.ok(swapLanes(world, ub, other));
  assert.equal(ua.stacks[MOMENTUM], 7);
  dealDamage(world, ua, ub, 1, "true", null);
  assert.equal(ua.stacks[MOMENTUM], 8, "the chain went on: the same prey, no new first round");
});
test("Momentum: prey flees, Timber Hook pulls the SAME hero back: Momentum kept and the next hit adds p1", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "lirien", 4);
  ub.hp = ub.base.maxHp = 9000;
  world.state.turn = "B";
  seedChain(world, ua, ub, 6);
  assert.ok(swapLanes(world, ub, other));
  assert.equal(ua.stacks[MOMENTUM], 6);
  assert.ok(ua.stacks["brannoch.suspended"] !== undefined);
  resolveSkill(world, ua, "brannoch.e", "own", [ub]);
  assert.equal(ub.lane, 2, "pulled back opposite");
  assert.equal(ua.stacks["brannoch.suspended"], undefined);
  within(ua.stacks[MOMENTUM], 6 + lo, 6 + hi, "the pull's own hit already builds: no new first round");
  const afterPull = ua.stacks[MOMENTUM] ?? 0;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  within(ua.stacks[MOMENTUM], afterPull + lo, afterPull + hi, "the next hit adds p1");
});
test("Momentum: prey flees and is NOT pulled back by the end of Brannoch's next turn: p3 is lost", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "lirien", 4);
  world.state.turn = "B";
  seedChain(world, ua, ub, 10);
  assert.ok(swapLanes(world, ub, other));
  assert.equal(ua.stacks[MOMENTUM], 10);
  emit(world, { type: "turnEnd", side: "B" });
  assert.equal(ua.stacks[MOMENTUM], 10, "the enemy's own turn ending does not count");
  emit(world, { type: "turnEnd", side: "A" });
  assert.equal(ua.stacks[MOMENTUM], 5, "window over: p3 lost");
  assert.equal(ua.stacks["brannoch.suspended"], undefined);
});
test("Momentum: while suspended nothing builds, and hitting a DIFFERENT hero (or hooking one) ends the chain with p3 lost and a new first round", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "lirien", 4);
  other.hp = other.base.maxHp = 9000;
  world.state.turn = "B";
  seedChain(world, ua, ub, 10);
  assert.ok(swapLanes(world, ub, other));
  resolveSkill(world, ua, "brannoch.q", "own", []);
  assert.equal(ua.stacks[MOMENTUM], 5, "hit the different hero opposite: old rule");
  assert.ok(ua.stacks["brannoch.prey." + other.uid]);
  assert.equal(ua.stacks["brannoch.suspended"], undefined);
  world.state.round += 1;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  within(ua.stacks[MOMENTUM], 5 + lo, 5 + hi, "next round on the new prey");
});
test("Momentum: the prey dying still ends the chain at once", () => {
  const { world, ua, ub } = duel();
  world.state.turn = "B";
  seedChain(world, ua, ub, 10);
  kill(world, ub, null);
  assert.equal(ua.stacks[MOMENTUM], 5);
  assert.equal(ua.stacks["brannoch.suspended"], undefined);
});
test("Momentum: moving Brannoch breaks the chain; unrelated movement does not", () => {
  const { world, ua, ub } = duel();
  const ally = addUnit(world, "A", "lirien", 4);
  const far = addUnit(world, "B", "lirien", 4);
  const adjacent = addUnit(world, "B", "rinka", 3);
  seedChain(world, ua, ub, 10);
  swapLanes(world, far, adjacent);
  assert.equal(ua.stacks[MOMENTUM], 10);
  swapLanes(world, ua, ally);
  assert.equal(ua.stacks[MOMENTUM], 5);
});
test("Momentum: prey death by another unit breaks once, even if the same UID respawns", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 7);
  kill(world, ub, null);
  assert.equal(ua.stacks[MOMENTUM], 4);
  emit(world, { type: "standby", side: "A" });
  assert.equal(ua.stacks[MOMENTUM], 4);
  ub.respawnRound = null;
  ub.hp = ub.base.maxHp;
  dealDamage(world, ua, ub, 1, "true", null);
  assert.equal(ua.stacks[MOMENTUM], 4, "a respawned prey is new: its first hit only marks it");
});
test("Momentum: downed loses floor(p3 × stacks), clears prey, and does not lose twice on return", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 7);
  kill(world, ua, ub);
  assert.equal(ua.stacks[MOMENTUM], 4);
  const other = addUnit(world, "B", "lirien", 4);
  swapLanes(world, ub, other);
  ua.respawnRound = null;
  ua.hp = ua.base.maxHp;
  dealDamage(world, ua, other, 1, "true", null);
  assert.equal(ua.stacks[MOMENTUM], 4);
});
test("Felling Arc gains only the hit's Momentum and heals from its post-hit stacks", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 6);
  ua.hp = 200;
  ub.base.armor = 32;
  const hp = ub.hp;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  assert.equal(hp - ub.hp, Math.round((B.q1 + B.q2 * ua.base.ad) * 1.18 / 1.32));
  assert.equal(ua.stacks[MOMENTUM], 7);
  assert.equal(ua.hp, 200 + 7 * B.q4);
});
test("A lethal Q gains its hit then breaks the chain; healing uses the remainder", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 6);
  ub.hp = 1;
  ua.hp = 200;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  assert.ok(!isAlive(ub));
  assert.equal(ua.stacks[MOMENTUM], 4);
  assert.equal(ua.hp, 200 + 4 * B.q4);
});
for (const slot of ["q", "r"] as const) {
  test(`${slot.toUpperCase()}: hits only opposite, never a chosen far hero or summon`, () => {
    const { world, ua, ub } = duel();
    const far = addUnit(world, "B", "lirien", 4);
    const token = summonToken(world, ub, { kind: "test", maxHp: 500 });
    const hp = ub.hp;
    resolveSkill(world, ua, `brannoch.${slot}`, "own", [far, token]);
    assert.ok(ub.hp < hp);
    assert.equal(far.hp, far.base.maxHp);
    assert.equal(token.hp, 500);
    assert.equal(far.lane, 4);
    assert.equal(ua.stacks[MOMENTUM] ?? 0, 0, "a new prey is only marked: no Momentum in its first round");
  });
  test(`${slot.toUpperCase()}: fixed off-lane redirect fizzles without healing or CC`, () => {
    const { world, ua, ub } = duel();
    const guard = addUnit(world, "B", "borvik", 4);
    seedChain(world, ua, ub, 6);
    ua.hp = 200;
    resolveSkill(world, ua, `brannoch.${slot}`, "own", [guard], [], 1, { fixedTargets: true });
    assert.equal(guard.hp, guard.base.maxHp);
    assert.equal(guard.statuses.length, 0);
    assert.equal(ua.hp, 200);
    assert.equal(ua.stacks[MOMENTUM], 6);
  });
}
test("Attack damage cannot bypass opposite via item targeting, redirects or summons", () => {
  const { world, ua, ub } = duel();
  const far = addUnit(world, "B", "lirien", 4);
  const token = summonToken(world, ub, { kind: "test", maxHp: 500 });
  assert.equal(dealDamage(world, ua, far, 500, "true", null), 0);
  assert.equal(dealDamage(world, ua, token, 500, "true", null), 0);
  assert.equal(ua.stacks[MOMENTUM] ?? 0, 0);
});
test("A downed opposite never retargets another lane or summon", () => {
  const { world, ua, ub } = duel();
  const far = addUnit(world, "B", "lirien", 4);
  kill(world, ub, null);
  for (const slot of ["q", "e", "r"]) assert.equal(resolveSkill(world, ua, `brannoch.${slot}`, "own", [far]), 0);
  assert.equal(far.hp, far.base.maxHp);
});
test("Timber Hook roots only opposite; Root stops attacks but permits skills", () => {
  const { world, ua, ub } = duel();
  resolveSkill(world, ua, "brannoch.e", "own", [ub]);
  assert.equal(ub.statuses.find((s) => s.id === "root")?.turns, B.e3);
  endTurn(world, "A");
  world.state.players.B.hand.push({ cid: "attack", kind: "attack" });
  assert.throws(() => attack(world, "B", ub.uid, ua.uid, "attack"));
  assert.ok(resolveSkill(world, ub, "mirri.q", "own", [ua]) > 0);
});
test("Last Fell is true flat + AD + Momentum, independent of max and missing HP", () => {
  for (const [maxHp, hp] of [[1000, 1000], [3000, 1000], [3000, 3000]] as const) {
    const { world, ua, ub } = duel();
    ub.base.maxHp = maxHp;
    ub.hp = hp;
    ub.base.armor = ub.base.mr = 999;
    ua.stacks[MOMENTUM] = 6;
    const lost = resolveSkill(world, ua, "brannoch.r", "own", []);
    assert.equal(lost, Math.round((B.r1 + B.r2 * ua.base.ad + B.r4 * 6) * (1 + B.p2 * 6)));
    assert.equal(ua.stacks[MOMENTUM], 6, "first hit on a new prey only marks it");
  }
});
test("Last Fell returns its played card on an own kill after gaining then halving Momentum", () => {
  const { world, ua, ub } = duel();
  seedChain(world, ua, ub, 6);
  ub.hp = 50;
  const cid = card(world, ua, "r");
  playSkill(world, "A", cid, ua.uid);
  settle(world);
  assert.ok(!isAlive(ub));
  assert.equal(ua.stacks[MOMENTUM], 4);
  assert.ok(world.state.players.A.hand.some((c) => c.cid === cid));
  assert.ok(!world.state.players.A.grave.some((c) => c.cid === cid));
});
test("Last Fell without a kill stays in the graveyard", () => {
  const { world, ua, ub } = duel();
  ub.hp = ub.base.maxHp = 1000;
  const cid = card(world, ua, "r");
  playSkill(world, "A", cid, ua.uid);
  settle(world);
  assert.ok(world.state.players.A.grave.some((c) => c.cid === cid));
  assert.ok(!world.state.players.A.deck.some((c) => c.cid === cid));
});
for (const origin of ["copied", "stolen", "recycled"] as Origin[]) {
  test(`Borrowed ${origin}: no Momentum, Q heal or R return; recycled E loses CC`, () => {
    const { world, ua, ub } = duel("clasp", "brannoch");
    ua.hp = 100;
    ua.base.ap = 100;
    ua.stacks[MOMENTUM] = 100;
    ub.hp = ub.base.maxHp = 3000;
    resolveSkill(world, ua, "brannoch.q", origin, []);
    assert.equal(ua.hp, 100);
    resolveSkill(world, ua, "brannoch.e", origin, [ub]);
    assert.equal(ub.statuses.some((s) => s.id === "root"), origin !== "recycled");
    assert.equal(resolveSkill(world, ua, "brannoch.r", origin, []), Math.round(B.r1 + B.r2 * 100));
    ub.hp = 1;
    world.state.players.A.grave.push({ cid: "r", kind: "skill", heroId: "brannoch", skillId: "brannoch.r" });
    resolveSkill(world, ua, "brannoch.r", origin, []);
    assert.equal(world.state.players.A.hand.length, 0);
    assert.equal(ua.stacks[MOMENTUM], 100);
  });
}
test("Quick movement suspends then breaks Momentum, but Q still hits the prey it locked at cast", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "lirien", 4);
  seedChain(world, ua, ub, 10);
  world.host.skills.set("mirri.test-swap", {
    id: "mirri.test-swap", slot: "E", name: "Swap", speed: "quick", cost: 0, target: { kind: "self" },
    resolve: () => { swapLanes(world, ub, other); },
  });
  world.state.players.B.hand.push({ cid: "swap", kind: "skill", heroId: "mirri", skillId: "mirri.test-swap" });
  playSkill(world, "A", card(world, ua, "q"), ua.uid);
  playSkill(world, "B", "swap", ub.uid);
  const hp = ub.hp;
  settle(world);
  // Khoá theo tướng (owner 2026-12-05): Q keeps ub (in front at cast) and hits it in its new lane; the hero now opposite is spared.
  assert.equal(other.hp, other.base.maxHp);
  assert.ok(ub.hp < hp);
  assert.equal(ua.stacks[MOMENTUM], 5, "halved: the prey no longer stands opposite when he strikes");
});
test("Tank pull does not intercept Brannoch's opposite-only Q/R", () => {
  for (const slot of ["q", "r"] as const) {
    const { world, ua, ub } = duel();
    const guard = addUnit(world, "B", "borvik", 3);
    playSkill(world, "A", card(world, ua, slot), ua.uid, [ub.uid]);
    assert.ok(!guard.pullUsed);
    assert.notEqual(world.state.chain[0]?.targetUids[0], guard.uid);
  }
});
test("Q/E value stays within 10% at 0–10 Momentum against the documented reference", () => {
  assert.equal(B.q0, B.e0);
  const deniedAttack = Math.round(74 * 0.66 / 1.32);
  for (let m = 0; m <= 10; m++) {
    const q = duel();
    q.ua.stacks[MOMENTUM] = m;
    q.ua.hp = 100;
    q.ub.base.armor = 32;
    const qDamage = resolveSkill(q.world, q.ua, "brannoch.q", "own", []);
    const qValue = qDamage + q.ua.hp - 100;
    const e = duel();
    e.ua.stacks[MOMENTUM] = m;
    e.ub.base.armor = 32;
    const eValue = resolveSkill(e.world, e.ua, "brannoch.e", "own", [e.ub]) + deniedAttack;
    assert.ok(Math.abs(qValue - eValue) / Math.min(qValue, eValue) <= 0.1, `${m}: Q ${qValue}, E ${eValue}`);
  }
});

test("Timber Hook pulls a hero from another lane in front of him, hits it, then roots and pins it", () => {
  const { world, ua, ub } = duel();
  const far = addUnit(world, "B", "lirien", 4);
  resolveSkill(world, ua, "brannoch.e", "own", [far]);
  assert.equal(far.lane, 2, "the hooked hero now stands opposite");
  assert.equal(ub.lane, 4, "the former opposite took its lane");
  assert.ok(far.hp < far.base.maxHp);
  assert.equal(ub.hp, ub.base.maxHp);
  assert.equal(far.statuses.find((s) => s.id === "root")?.turns, B.e3);
  assert.equal(far.statuses.find((s) => s.id === PINNED)?.turns, 1);
  assert.equal(ua.stacks[MOMENTUM] ?? 0, 0, "the pulled hero is a new prey: its first round gives no Momentum");
});
test("Timber Hook into an empty opposite slot moves the hero there", () => {
  const { world, ua, ub } = duel();
  const far = addUnit(world, "B", "lirien", 4);
  kill(world, ub, null);
  world.state.units = world.state.units.filter((u) => u !== ub);
  resolveSkill(world, ua, "brannoch.e", "own", [far]);
  assert.equal(far.lane, 2);
  assert.ok(far.hp < far.base.maxHp);
});
test("Timber Hook on the hero already opposite only hits it", () => {
  const { world, ua, ub } = duel();
  const other = addUnit(world, "B", "lirien", 4);
  resolveSkill(world, ua, "brannoch.e", "own", [ub]);
  assert.equal(ub.lane, 2);
  assert.equal(other.lane, 4);
  assert.ok(ub.hp < ub.base.maxHp);
  assert.ok(ub.statuses.some((s) => s.id === "root"));
});
test("Timber Hook pulling a DIFFERENT hero than the prey follows the old rule: p3 lost, the pulled hero needs its own first round", () => {
  const { world, ua, ub } = duel();
  const far = addUnit(world, "B", "lirien", 4);
  seedChain(world, ua, ub, 6);
  resolveSkill(world, ua, "brannoch.e", "own", [far]);
  assert.equal(far.lane, 2);
  assert.equal(ua.stacks[MOMENTUM], 3, "6 - floor(6 * p3), and this hit only marks the new prey");
  assert.ok(ua.stacks["brannoch.prey." + far.uid]);
  assert.ok(!ua.stacks["brannoch.prey." + ub.uid]);
});
test("Timber Hook cannot pull a lane-locked hero", () => {
  const { world, ua } = duel();
  const far = addUnit(world, "B", "lirien", 4);
  applyStatus(world, far, "brannoch.pinned", 1, ua.uid);
  resolveSkill(world, ua, "brannoch.e", "own", [far]);
  assert.equal(far.lane, 4);
  assert.equal(far.hp, far.base.maxHp);
});

test("Momentum (owner 2026-12-03): round 1 on a new prey = 0 Momentum, a later round = +p1 per landed hit, a new prey restarts", () => {
  const { world, ua, ub } = duel();
  ub.hp = ub.base.maxHp = 9000;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  resolveSkill(world, ua, "brannoch.q", "own", []);
  assert.equal(ua.stacks[MOMENTUM] ?? 0, 0, "two hits in the first round: still 0");
  world.state.round += 1;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  within(ua.stacks[MOMENTUM], lo, hi, "next round: +p1 per landed hit");
  resolveSkill(world, ua, "brannoch.q", "own", []);
  const m = ua.stacks[MOMENTUM] ?? 0;
  within(m, 2 * lo, 2 * hi);
  // a different hero opposite is a new prey: it loses the usual part, then needs its own first round
  const other = addUnit(world, "B", "lirien", 4);
  other.hp = other.base.maxHp = 9000;
  assert.ok(swapLanes(world, ub, other));
  assert.equal(ua.stacks[MOMENTUM], m, "the enemy moved the prey: suspended");
  resolveSkill(world, ua, "brannoch.q", "own", []);
  const kept = m - Math.floor(m * B.p3);
  assert.equal(ua.stacks[MOMENTUM], kept, "hit a different hero: old rule, p3 lost, new prey only marked");
  world.state.round += 1;
  resolveSkill(world, ua, "brannoch.q", "own", []);
  within(ua.stacks[MOMENTUM], kept + lo, kept + hi);
});
