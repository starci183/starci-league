import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, isAlive, summonToken } from "../../engine/combat.ts";
import { chooseSummon, createGame, pass, playSkill, skillCost } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { random } from "../../engine/rng.ts";
import type { SkillModule } from "../../engine/skill.ts";
import type { GameState, Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";

const B = BALANCE.mirri;

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane, now in A's main phase. */
const duel = (a: string, b: string): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(contentHost(), { seed: 7, rosters: { A: [a], B: [b] } });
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

/** The next draw of the generator, without advancing the game's seed. */
const peek = (state: GameState): number => random({ ...state });

/** Moves the seed until the next draw lands on the wanted side of p1 (the Wishing Glass roll), deterministically. */
const seedRoll = (state: GameState, hit: boolean): void => {
  while ((peek(state) < B.p1) !== hit) state.rngSeed = (state.rngSeed + 1) | 0;
};

const copycats = (cards: World["state"]["players"]["A"]["hand"]): number =>
  cards.filter((c) => c.kind === "skill" && c.skillId === "mirri.r" && c.heroId === "mirri").length;

test("Mirri's numbers: cheap fishing cards with equal damage-plus-healing value (owner 2026-12-02)", () => {
  assert.ok(B.q0 <= 5 && B.e0 <= 10, "Q/E are fishing cards");
  assert.equal(B.p1, 0.25, "0.25 cards in X,Y units is a 25% chance of one card");
  for (const ap of [0, 50, 100, 300, 1000]) {
    const q = B.q1 + B.q2 * ap;
    const e = (B.e1 + B.e2 * ap) * (1 + B.e4);
    assert.ok(Math.abs(q - e) / q < 0.1, `Q/E value at ${ap} AP`);
  }
});

test("Wishing Glass: Mirri's own Q that hits the roll brings an R card to the hand: from her deck if one is there, else created", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const player = world.state.players.A;
  // The deck holds no skill cards any more (owner, 2026-12-02): the card is created.
  assert.equal(copycats(player.deck), 0);
  const inHand = copycats(player.hand);
  seedRoll(world.state, true);
  resolveSkill(world, mirri, "mirri.q", "own", [foe]);
  assert.equal(copycats(player.hand), inHand + 1);
  // An R card of hers in the deck (put back by an effect) is taken first.
  player.deck.unshift({ cid: "back-r", kind: "skill", skillId: "mirri.r", heroId: "mirri" });
  seedRoll(world.state, true);
  resolveSkill(world, mirri, "mirri.q", "own", [foe]);
  assert.equal(copycats(player.hand), inHand + 2);
  assert.equal(copycats(player.deck), 0, "taken from the deck, not created");
});

test("Wishing Glass: a missed roll on Q gives nothing; Q deals the same damage every cast (no Mirror)", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const before = copycats(world.state.players.A.hand);
  seedRoll(world.state, false);
  const hp0 = foe.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [foe]);
  const first = hp0 - foe.hp;
  seedRoll(world.state, false);
  const hp1 = foe.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [foe]);
  assert.equal(hp1 - foe.hp, first, "the second Q releases nothing extra");
  assert.equal(copycats(world.state.players.A.hand), before);
  assert.deepEqual(Object.keys(mirri.stacks).filter((k) => k.startsWith("mirri.")), [], "no Mirror stacks");
});

test("Wishing Glass: Mirri's own E triggers too, and creates an R card when the deck has none", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const player = world.state.players.A;
  player.deck = player.deck.filter((c) => !(c.kind === "skill" && c.skillId === "mirri.r"));
  const before = copycats(player.hand);
  seedRoll(world.state, true);
  resolveSkill(world, mirri, "mirri.e", "own", [foe]);
  assert.equal(copycats(player.hand), before + 1, "a new Copycat card is created");
  assert.equal(copycats(player.deck), 0);
});

test("Wishing Glass works through the real chain: a played Q card rolls once when it resolves", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const before = copycats(world.state.players.A.hand);
  const mana = world.state.players.A.mana;
  playSkill(world, "A", giveSkill(world, "A", "mirri.q", "mirri"), mirri.uid, [foe.uid]);
  assert.equal(world.state.players.A.mana, mana - B.q0);
  seedRoll(world.state, true);
  pass(world, "B");
  pass(world, "A");
  assert.equal(copycats(world.state.players.A.hand), before + 1);
});

test("Wishing Glass never rolls on R, on a copied cast, or when another hero casts Mirri's Q or E", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const handA = () => copycats(world.state.players.A.hand);
  const handB = () => copycats(world.state.players.B.hand);
  const a0 = handA();
  const b0 = handB();
  seedRoll(world.state, true);
  const seed = world.state.rngSeed;
  // R: Copycat copies Lirien's Shardfall (the copied R resolves as `copied`, Copycat itself as `own`).
  resolveSkill(world, mirri, "mirri.r", "own", [foe]);
  // a copied Q or E (cast through another skill) does not count
  resolveSkill(world, mirri, "mirri.q", "copied", [foe]);
  resolveSkill(world, mirri, "mirri.e", "copied", [foe]);
  // Even Mirri casting a stolen/recycled version of her native skill has not played her own card.
  for (const origin of ["stolen", "recycled"] as const) {
    resolveSkill(world, mirri, "mirri.q", origin, [foe]);
    resolveSkill(world, mirri, "mirri.e", origin, [foe]);
  }
  // Lirien casting Mirri's stolen cards: Lirien is not Mirri
  resolveSkill(world, foe, "mirri.q", "stolen", [mirri]);
  resolveSkill(world, foe, "mirri.e", "stolen", [mirri]);
  assert.equal(world.state.rngSeed, seed, "no roll was made");
  assert.equal(handA(), a0);
  assert.equal(handB(), b0);
});

const settle = (world: World): void => {
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
  assert.ok(world.state.priority);
  pass(world, world.state.priority);
};

/** A second living hero without changing the duel's turn or drawing cards. */
const beside = (world: World, unit: Unit, lane: Unit["lane"]): Unit => {
  const extra: Unit = { ...unit, uid: `test-unit-${world.state.nextId++}`, lane, base: { ...unit.base }, statuses: [], stacks: {} };
  world.state.units.push(extra);
  return extra;
};

/** Isolated R fixture: exercises Copycat's contract without depending on another hero's changing balance. */
const enemyUltimate = (world: World, foe: Unit, skill: SkillModule): void => {
  const hero = world.host.heroes.get(foe.heroId)!;
  world.host.heroes.set(foe.heroId, { ...hero, skills: { ...hero.skills, R: skill } });
  world.host.skills.set(skill.id, skill);
};

test("Hex Palm chooses any enemy; Mirror Feast hits only the opposite and ignores target max HP", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const sideFoe = beside(world, foe, 1);
  foe.base.mr = sideFoe.base.mr = 0;
  mirri.base.ap = 100;
  const sideHp = sideFoe.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [sideFoe]);
  assert.equal(sideHp - sideFoe.hp, 98);
  const losses: number[] = [];
  for (const maxHp of [420, 4200]) {
    foe.base.maxHp = foe.hp = maxHp;
    mirri.hp = 100;
    const otherHp = sideFoe.hp;
    resolveSkill(world, mirri, "mirri.e", "own", [sideFoe]);
    losses.push(maxHp - foe.hp);
    assert.equal(sideFoe.hp, otherHp);
    assert.equal(mirri.hp, 128, "40% of 70 actual damage");
  }
  assert.deepEqual(losses, [70, 70]);
});

test("Q and E are within 10% after mitigation/rounding, including the mage's 70% power", () => {
  for (const ap of [0, 50, 100, 300]) {
    for (const amp of [1, 0.7]) {
      const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
      mirri.base.ap = ap;
      foe.base.mr = 32;
      foe.base.maxHp = foe.hp = 4200;
      mirri.base.maxHp = 4200;
      mirri.hp = 100;
      const q = resolveSkill(world, mirri, "mirri.q", "own", [foe], [], amp);
      const damage = resolveSkill(world, mirri, "mirri.e", "own", [foe], [], amp);
      const healing = mirri.hp - 100;
      assert.equal(healing, Math.round(damage * B.e4), "actual damage is scaled only once");
      assert.ok(Math.abs(q - damage - healing) / q <= 0.1, `${ap} AP, ${amp} power`);
      if (ap === 0 && amp === 1) assert.deepEqual([q, damage, healing], [53, 38, 15]);
    }
  }
});

test("Mirror Feast heals only HP removed after resistance, shields and overkill", () => {
  for (const scenario of [
    { hp: 420, mr: 100, shield: 0, loss: 25, heal: 10 },
    { hp: 420, mr: 0, shield: 30, loss: 20, heal: 8 },
    { hp: 420, mr: 0, shield: 100, loss: 0, heal: 0 },
    { hp: 10, mr: 0, shield: 0, loss: 10, heal: 4 },
  ]) {
    const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
    mirri.hp = 100;
    foe.hp = scenario.hp;
    foe.base.mr = scenario.mr;
    foe.shield = scenario.shield;
    const loss = resolveSkill(world, mirri, "mirri.e", "own", [foe]);
    assert.equal(loss, scenario.loss);
    assert.equal(mirri.hp - 100, scenario.heal);
  }
});

test("Wishing Glass: actual mage temporary Q/E costs zero, deals 70%, and rolls only after resolving", () => {
  for (const skillId of ["mirri.q", "mirri.e"]) {
    const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
    const player = world.state.players.A;
    const temp = player.hand.find((card) => card.kind === "skill" && card.temp && card.heroId === "mirri");
    assert.ok(temp?.kind === "skill");
    assert.ok(["mirri.q", "mirri.e"].includes(temp.skillId), "this fixture rolls a native Q/E");
    assert.equal(temp.fixedCost, 0);
    assert.equal(temp.power, 0.7);
    temp.skillId = skillId;
    foe.base.mr = 0;
    mirri.hp = 100;
    const hp = foe.hp;
    const mana = player.mana;
    const before = copycats(player.hand);
    playSkill(world, "A", temp.cid, mirri.uid, [foe.uid]);
    assert.equal(copycats(player.hand), before);
    assert.equal(player.mana, mana);
    seedRoll(world.state, true);
    settle(world);
    assert.equal(hp - foe.hp, skillId === "mirri.q" ? 49 : 35);
    assert.equal(mirri.hp, skillId === "mirri.e" ? 114 : 100);
    assert.equal(copycats(player.hand), before + 1);
    assert.ok(!player.grave.some((card) => card.cid === temp.cid));
  }
});

test("Wishing Glass has no stack or hand cap and never fetches a temporary R from the deck", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const player = world.state.players.A;
  foe.base.maxHp = foe.hp = 10000;
  player.deck.unshift({ cid: "temp-r", kind: "skill", heroId: "mirri", skillId: "mirri.r", temp: true });
  const before = copycats(player.hand);
  for (let i = 0; i < 20; i++) {
    seedRoll(world.state, true);
    resolveSkill(world, mirri, "mirri.q", "own", [foe]);
  }
  assert.equal(copycats(player.hand), before + 20);
  assert.equal(player.deck[0]?.cid, "temp-r");
});

test("Wishing Glass does not roll for a Q stopped by silence, stun or negation", () => {
  for (const reason of ["silence", "stun", "negate"] as const) {
    const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
    const before = copycats(world.state.players.A.hand);
    playSkill(world, "A", giveSkill(world, "A", "mirri.q", "mirri"), mirri.uid, [foe.uid]);
    if (reason === "negate") world.state.chain[0]!.mod = { negate: true, damageScale: 0, reflect: 0, byUid: foe.uid, bySkillId: "clasp.e" };
    else applyStatus(world, mirri, reason, 1, foe.uid);
    seedRoll(world.state, true);
    const seed = world.state.rngSeed;
    settle(world);
    assert.equal(world.state.rngSeed, seed);
    assert.equal(copycats(world.state.players.A.hand), before);
  }
});

test("Copycat refuses a downed opposite and Copycat, without consuming the card or mana; tokens have no opposite", () => {
  for (const enemy of ["lirien", "mirri"]) {
    const { world, ua: mirri, ub: foe } = duel("mirri", enemy);
    if (enemy === "lirien") { foe.hp = 0; foe.respawnRound = 3; }
    const cid = giveSkill(world, "A", "mirri.r", "mirri");
    const player = world.state.players.A;
    const mana = player.mana;
    assert.throws(() => playSkill(world, "A", cid, mirri.uid, [foe.uid]), /chưa dùng được/);
    assert.equal(player.mana, mana);
    assert.ok(player.hand.some((card) => card.cid === cid));
    assert.equal(world.state.chain.length, 0);
    const token = summonToken(world, mirri, { kind: "test-mirror", maxHp: 100 });
    summonToken(world, foe, { kind: "test-mirror", maxHp: 100 });
    assert.equal(skillCost(world, world.host.skills.get("mirri.r")!, token), null);
  }
});

test("Copycat pays the opposite R's cost plus 20 and runs it immediately inside its own resolving link", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const other = beside(world, foe, 1);
  foe.base.mr = other.base.mr = 0;
  const calls: string[] = [];
  enemyUltimate(world, foe, {
    id: "mirri-test.r", slot: "R", name: "Test R", speed: "normal", cost: 35,
    target: { kind: "oneEnemy" },
    resolve: (ctx) => {
      calls.push(ctx.caster.uid);
      assert.equal(ctx.origin, "copied");
      assert.equal(world.state.chain.length, 0, "no second link or priority window for the copied R");
      for (const target of ctx.targets) ctx.deal(target, ctx.power({ base: 10, terms: [{ stat: "ad", ratio: 1 }] }), "physical");
    },
  });
  mirri.base.ap = 90;
  const player = world.state.players.A;
  const mana = player.mana;
  const hp = other.hp;
  const sourceHp = foe.hp;
  const before = copycats(player.hand);
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid, [other.uid], [other.uid]);
  assert.equal(player.mana, mana - 55);
  assert.deepEqual(calls, []);
  settle(world);
  assert.deepEqual(calls, [mirri.uid]);
  assert.equal(hp - other.hp, 100, "Mirri adaptive AP and magic damage, on her chosen target");
  assert.equal(foe.hp, sourceHp, "source and copied skill's target are independent");
  assert.equal(copycats(player.hand), before, "no Wishing Glass roll for R");
});

test("Copycat follows the original R target type from Mirri's side", () => {
  for (const kind of ["self", "opposite", "oneEnemy", "upToEnemies", "allEnemies", "oneAlly", "allAllies", "oppositeAndAdjacent"] as const) {
    const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
    const friend = beside(world, mirri, 1);
    const enemy = beside(world, foe, 1);
    let hit: string[] = [];
    enemyUltimate(world, foe, {
      id: "mirri-test.r", slot: "R", name: "Test R", speed: "normal", cost: 0,
      target: kind === "upToEnemies" ? { kind, count: 2 } : { kind },
      resolve: (ctx) => { hit = ctx.targets.map((unit) => unit.uid); },
    });
    const chosen = kind === "oneAlly" ? [friend] : [enemy, foe];
    const expected = kind === "self" ? [mirri] : kind === "opposite" ? [foe] : kind === "oneEnemy" ? [enemy]
      : kind === "oneAlly" ? [friend] : kind === "allAllies" ? [mirri, friend] : [foe, enemy];
    const mana = world.state.players.A.mana;
    playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid, [foe.uid], chosen.map((unit) => unit.uid));
    assert.equal(world.state.players.A.mana, mana - B.r0, "even a zero-cost R pays Copycat's surcharge");
    settle(world);
    assert.deepEqual(hit.sort(), expected.map((unit) => unit.uid).sort(), kind);
  }
});

test("Copycat is Quick in the enemy turn and resolves before the answered normal skill", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "solenne");
  world.state.turn = "B";
  world.state.step = "main";
  world.state.players.A.mana = 200;
  // Solenne's Daybreak (normal) is answered by Copycat; the copied Daybreak lands first and drops her, so her own cast fails
  foe.hp = 1;
  playSkill(world, "B", giveSkill(world, "B", "solenne.r", "solenne"), foe.uid, []);
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid, [], [foe.uid]);
  const hp = mirri.hp;
  settle(world);
  assert.equal(isAlive(foe), false);
  assert.equal(mirri.hp, hp, "copied Daybreak drops Solenne before her own Daybreak resolves");
});

test("Copycat passes its answered link into a borrowed reactive R", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "kaszhra");
  world.state.turn = "B";
  world.state.step = "main";
  world.state.players.A.mana = 200;
  playSkill(world, "B", giveSkill(world, "B", "kaszhra.q", "kaszhra"), foe.uid, [mirri.uid]);
  const answered = world.state.chain[0];
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid);
  const hp = mirri.hp;
  settle(world);
  assert.equal(mirri.hp, hp, "copied Leaf Veil excludes Mirri from the pending Q");
  assert.deepEqual(answered?.mod?.excludeUids, [mirri.uid], "the inner R modified the actual answered link");
});

test("Copycat fizzles if the opposite dies before resolution, without refunding mana", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  world.state.players.A.mana = 200;
  playSkill(world, "A", giveSkill(world, "A", "mirri.r", "mirri"), mirri.uid, [foe.uid]);
  const paidMana = world.state.players.A.mana;
  foe.hp = 0;
  foe.respawnRound = 3;
  const seed = world.state.rngSeed;
  settle(world);
  assert.equal(world.state.players.A.mana, paidMana);
  assert.equal(world.state.rngSeed, seed);
  assert.ok(!world.state.log.some((line) => line.startsWith("Mirri copy")));
});

test("Tank pull affects Hex Palm, but not Mirror Feast or Copycat's opposite source", () => {
  for (const skillId of ["mirri.q", "mirri.e", "mirri.r"]) {
    const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
    const tank = beside(world, foe, 1);
    tank.heroId = "borvik";
    tank.role = "tank";
    world.state.players.A.mana = 200;
    playSkill(world, "A", giveSkill(world, "A", skillId, "mirri"), mirri.uid, [foe.uid]);
    assert.equal(world.state.chain[0]!.targetUids[0], skillId === "mirri.q" ? tank.uid : foe.uid);
    assert.equal(!!tank.pullUsed, skillId === "mirri.q");
    settle(world);
    if (skillId === "mirri.r") assert.ok(world.state.log.some((line) => line.includes("Mirri copy") && line.endsWith("của lirien")));
  }
});

test("A redirected Copycat never borrows the guard's R instead of the opposite R", () => {
  const { world, ua: mirri, ub: foe } = duel("mirri", "lirien");
  const guard = beside(world, foe, 1);
  guard.heroId = "borvik";
  resolveSkill(world, mirri, "mirri.r", "own", [guard], [], 1, { fixedTargets: true });
  assert.ok(world.state.log.some((line) => line.includes("Mirri copy") && line.endsWith("của lirien")));
  assert.ok(!mirri.statuses.some((status) => status.id === "stun"));
});

test("Clasp can negate and steal Copycat; the stolen card copies the enemy opposite its new caster", () => {
  const { world, ua: mirri, ub: thief } = duel("mirri", "clasp");
  world.state.players.A.mana = world.state.players.B.mana = 200;
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  playSkill(world, "A", cid, mirri.uid, [thief.uid]);
  playSkill(world, "B", giveSkill(world, "B", "clasp.e", "clasp"), thief.uid);
  settle(world);
  assert.ok(!world.state.log.some((line) => line.startsWith("Mirri copy")));
  const stolen = world.state.players.B.hand.find((card) => card.cid === cid);
  assert.ok(stolen?.kind === "skill" && stolen.stolen);
  assert.equal(stolen.heroId, "clasp");
  assert.equal(skillCost(world, world.host.skills.get("mirri.r")!, thief), null, "opposite Mirri has Copycat");
  thief.lane = 1;
  const newOpposite = beside(world, mirri, 1);
  newOpposite.heroId = "lirien";
  const mana = world.state.players.B.mana;
  world.state.turn = "B";
  world.state.step = "main";
  playSkill(world, "B", cid, thief.uid, [newOpposite.uid]);
  settle(world);
  assert.equal(world.state.players.B.mana, mana - BALANCE.lirien.r0 - B.r0);
  assert.ok(world.state.log.some((line) => line.includes("Mirri copy") && line.endsWith("của lirien")));
});
