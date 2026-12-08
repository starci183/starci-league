import assert from "node:assert/strict";
import { test } from "node:test";
import { hasStatus, kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, endTurn as endTurnRaw, pass, playSkill, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { isTempCard, type Side, type Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { actingSides, applyAction, chooseAction } from "../../bot/index.ts";
import { allPlugins } from "../index.ts";
import { JADE_EDGE, R_HITS, SHADOW } from "./ravessa.ts";

/**
 * Ends a side's turn (discarding its first lasting cards when the End Phase asks for it, hand limit 6); when the next turn
 * waits in its Draw Phase (owner, 2026-12-02), takes the `deck` choice so the turn goes on.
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

const B = BALANCE.ravessa;
const AD = B.stats.ad;
/** Valbrand's armor 36: physical damage × 100 / 136. */
const throughValbrand = (raw: number): number => Math.round((raw * 100) / 136);
/** Her Q on Valbrand with `below` links under it on the chain. */
const qDamage = (below: number): number => throughValbrand(B.q1 + B.q3 * below + B.q2 * AD);

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A game where A summons `a` and B summons `b` into the middle lane, now in A's main phase, both pools full. */
const duel = (a: string, b: string, host = contentHost()): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(host, { seed: 7, rosters: { A: [a], B: [b] } });
  chooseSummon(world, "A", { heroId: a, lane: 2 });
  chooseSummon(world, "B", { heroId: b, lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  ua.statuses = [];
  ub.statuses = [];
  world.state.players.A.mana = 200;
  world.state.players.B.mana = 200;
  return { world, ua, ub };
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

const giveAttack = (world: World, side: Side): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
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

/** The side that added the top link passes after its opponent: two passes in a row resolve the chain. */
const resolveChain = (world: World, first: Side): void => {
  pass(world, first === "A" ? "B" : "A");
  pass(world, first);
};

/** Skill cards of Ravessa in a side's hand. */
const ravessaCards = (world: World, side: Side): number =>
  world.state.players[side].hand.filter((c) => c.kind === "skill" && c.heroId === "ravessa").length;

const q = (world: World): string => giveSkill(world, "A", "ravessa.q", "ravessa");
const r = (world: World): string => giveSkill(world, "A", "ravessa.r", "ravessa");

/**
 * Board for Shadow Step: A has Ravessa (lane 2) and Mordrek in lanes 1 and 3; B has Valbrand in lanes 1, 2 and 3. A's turn.
 */
const stepBoard = () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const a1 = addUnit(world, "A", "mordrek", 1);
  const a3 = addUnit(world, "A", "mordrek", 3);
  const b1 = addUnit(world, "B", "valbrand", 1);
  const b3 = addUnit(world, "B", "valbrand", 3);
  return { world, ravessa, valbrand, a1, a3, b1, b3 };
};

/** B builds harmless chains with Shadow Step while A's Ravessa plays no cards. */
const jadeBoard = () => {
  const { world, ua: ravessa, ub: rival } = duel("ravessa", "ravessa");
  const ally = addUnit(world, "A", "valbrand", 1);
  addUnit(world, "B", "mordrek", 1);
  endTurn(world, "A");
  const build = (length: number): void => {
    world.state.players.B.mana = 200;
    const target = rival.lane === ravessa.lane ? ally : ravessa;
    for (let i = 0; i < length; i++) {
      if (i > 0) pass(world, "A");
      playSkill(world, "B", giveSkill(world, "B", "ravessa.e", "ravessa"), rival.uid, [target.uid]);
    }
  };
  return { world, ravessa, rival, build };
};

test("Ravessa Jade Edge: opponent-only link 3 grants immediately, once per chain, without her casting", () => {
  const { world, ravessa, rival, build } = jadeBoard();
  const cards = ravessaCards(world, "A");
  build(2);
  assert.equal(ravessa.stacks[JADE_EDGE] ?? 0, 0, "two links are not enough");
  resolveChain(world, "B");
  build(3);
  assert.ok(world.state.chain.every((link) => link.side === "B"));
  assert.equal(ravessa.stacks[JADE_EDGE], 1, "granted before the chain resolves");
  assert.equal(rival.stacks[JADE_EDGE], 1, "either side benefits from the same chain");
  pass(world, "A");
  const target = world.state.units.find((unit) => unit.side === "A" && unit.lane !== rival.lane);
  assert.ok(target);
  playSkill(world, "B", giveSkill(world, "B", "ravessa.e", "ravessa"), rival.uid, [target.uid]);
  assert.equal(ravessa.stacks[JADE_EDGE], 1, "link 4 does not grant another mark");
  resolveChain(world, "B");
  assert.equal(ravessa.stacks[JADE_EDGE], 1, "resolution does not grant another mark");
  assert.equal(ravessaCards(world, "A"), cards, "no skill card without her own deep link");
  build(3);
  assert.equal(ravessa.stacks[JADE_EDGE], 2, "a new chain grants another mark");
  resolveChain(world, "B");
});

test("Ravessa Jade Edge: capped at p5 marks across 3 qualifying chains with no basic attack in between", () => {
  const { world, ravessa, build } = jadeBoard();
  assert.equal(B.p5, 2);
  for (let i = 0; i < 3; i++) {
    build(3);
    assert.equal(ravessa.stacks[JADE_EDGE], Math.min(i + 1, B.p5), `chain ${i + 1}`);
    resolveChain(world, "B");
  }
  assert.equal(ravessa.stacks[JADE_EDGE], B.p5, "the third chain's mark is lost at the cap");
});

test("Ravessa Jade Edge: capped at p5, skills preserve marks, next basic attack spends all once", () => {
  const { world, ravessa, build } = jadeBoard();
  for (let i = 0; i < 40; i++) {
    build(3);
    resolveChain(world, "B");
    assert.equal(ravessa.stacks[JADE_EDGE], Math.min(i + 1, B.p5));
  }
  // The first side alternates by round: B can get two consecutive turns at this boundary.
  do endTurn(world, world.state.turn); while (world.state.turn !== "A");
  const target = world.state.units.find((unit) => unit.side === "B" && unit.lane === ravessa.lane);
  assert.ok(target);
  // Keep the target alive to measure the entire capped bonus and the next unempowered attack.
  target.base.maxHp = 10000;
  target.hp = target.base.maxHp;
  playSkill(world, "A", q(world), ravessa.uid);
  resolveChain(world, "A");
  assert.equal(ravessa.stacks[JADE_EDGE], B.p5, "a skill never spends Jade Edge");
  ravessa.base.attackSpeed = 2;
  const hp = target.hp;
  attack(world, "A", ravessa.uid, target.uid, giveAttack(world, "A"));
  assert.equal(ravessa.stacks[JADE_EDGE], B.p5, "declaring an attack does not spend marks yet");
  resolveChain(world, "A");
  const mitigate = (raw: number): number => Math.round(raw * 100 / (100 + target.base.armor));
  assert.equal(hp - target.hp, mitigate(2 * AD + B.p5 * B.p3) + mitigate(2 * AD), "bonus only on the first hit");
  assert.equal(ravessa.stacks[JADE_EDGE], 0);
  const after = target.hp;
  attack(world, "A", ravessa.uid, target.uid, giveAttack(world, "A"));
  resolveChain(world, "A");
  assert.equal(after - target.hp, 2 * mitigate(2 * AD), "the next attack has no Jade Edge bonus");
});

test("Ravessa Jade Edge: marks survive death and respawn, then empower her next attack", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  ravessa.stacks[JADE_EDGE] = 2;
  kill(world, ravessa, valbrand);
  assert.equal(ravessa.stacks[JADE_EDGE], 2);
  const respawnRound = ravessa.respawnRound;
  assert.ok(respawnRound !== null);
  while (world.state.round < respawnRound) endTurn(world, world.state.turn);
  assert.equal(ravessa.respawnRound, null);
  assert.equal(ravessa.stacks[JADE_EDGE], 2);
  if (world.state.turn !== "A") endTurn(world, "B");
  const hp = valbrand.hp;
  attack(world, "A", ravessa.uid, valbrand.uid, giveAttack(world, "A"));
  resolveChain(world, "A");
  assert.equal(hp - valbrand.hp, throughValbrand(2 * AD + 2 * B.p3));
  assert.equal(ravessa.stacks[JADE_EDGE], 0);
});

test("chain: a side builds links 1-2-3 alone (the opponent passing each time); Ravessa's R is legal as her own link 3, then Fallen Blades gives a card", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const hp = valbrand.hp;
  // Link 1: her Q on an empty chain in her own turn. Her R would be link 2: refused.
  playSkill(world, "A", q(world), ravessa.uid);
  assert.equal(world.state.priority, "B", "after a link the opponent may answer first");
  assert.throws(() => playSkill(world, "A", r(world), ravessa.uid), /Chưa tới quyền/);
  pass(world, "B");
  assert.equal(world.state.priority, "A", "the opponent passed: priority comes back to the side that added the link");
  assert.throws(() => playSkill(world, "A", r(world), ravessa.uid), /chưa dùng được/, "R as link 2 is refused");
  // Link 2: another Q of her own; B passes again; link 3: her R.
  playSkill(world, "A", q(world), ravessa.uid);
  pass(world, "B");
  playSkill(world, "A", r(world), ravessa.uid);
  assert.equal(world.state.chain.length, 3);
  assert.ok(world.state.chain.every((l) => l.side === "A"));
  const cards = ravessaCards(world, "A");
  resolveChain(world, "A");
  // R, then Q with 1 link below, then Q with 0.
  assert.equal(hp - valbrand.hp, R_HITS * throughValbrand((2 * (B.r1 + B.r2 * AD)) / R_HITS) + qDamage(1) + qDamage(0));
  assert.equal(ravessaCards(world, "A"), cards + 1, "Fallen Blades: 1 skill card of hers once the chain has resolved");
  const given = world.state.players.A.hand.at(-1);
  assert.ok(given?.kind === "skill" && given.heroId === "ravessa" && !isTempCard(given), "a lasting card of hers");
});

test("Ravessa Fallen Blades: nothing when her deepest card was link 2; once per chain when she plays links 3 and 4", () => {
  const { world, ua: ravessa } = duel("ravessa", "valbrand");
  playSkill(world, "A", q(world), ravessa.uid);
  pass(world, "B");
  playSkill(world, "A", q(world), ravessa.uid);
  let cards = ravessaCards(world, "A");
  resolveChain(world, "A");
  assert.equal(ravessaCards(world, "A"), cards, "link 2 gives nothing");

  for (const card of [q, q, q, r]) {
    playSkill(world, "A", card(world), ravessa.uid);
    pass(world, "B");
  }
  assert.equal(world.state.chain.length, 4);
  cards = ravessaCards(world, "A");
  pass(world, "A");
  assert.equal(world.state.chain.length, 0);
  assert.equal(ravessaCards(world, "A"), cards + 1, "links 3 and 4 are hers: still one card for the chain");
});

test("Ravessa Q Chém Ngọc: +q3 per link already below it (0, 1 and 2 links)", () => {
  for (const below of [0, 1, 2]) {
    const { world, ravessa, valbrand, b1 } = stepBoard();
    // Links that do not hit Valbrand: her own Shadow Steps towards b1 (her Q on top resolves first, while she still faces him).
    for (let i = 0; i < below; i++) {
      playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [b1.uid]);
      pass(world, "B");
    }
    const hp = valbrand.hp;
    playSkill(world, "A", q(world), ravessa.uid);
    resolveChain(world, "A");
    assert.equal(hp - valbrand.hp, qDamage(below), `${below} link(s) below`);
  }
});

test("Ravessa Q needs an enemy opposite her", () => {
  const { world } = duel("ravessa", "valbrand");
  const lonely = world.state.units[0] as Unit;
  lonely.lane = 0;
  assert.throws(() => playSkill(world, "A", q(world), lonely.uid), /chưa dùng được/);
});

test("Ravessa E Bước Bóng: she swaps with her living ally opposite the chosen enemy and leaves a Shadow; refused for a dead ally or herself", () => {
  const { world, ravessa, a1, b1, valbrand } = stepBoard();
  // The enemy opposite her: the ally there is herself.
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [valbrand.uid]), /chưa dùng được/);
  // The ally opposite b1 is dead (grey in its lane).
  a1.respawnRound = 99;
  assert.throws(() => playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [b1.uid]), /chưa dùng được/);
  a1.respawnRound = null;
  const mana = world.state.players.A.mana;
  playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [b1.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.lane, 1);
  assert.equal(a1.lane, 2);
  assert.equal(world.state.players.A.mana, mana - B.e0);
  assert.ok(hasStatus(ravessa, SHADOW));
  // Played in her own turn, it lasts until the end of that turn only.
  endTurn(world, "A");
  assert.ok(!hasStatus(ravessa, SHADOW), "gone at the end of the turn it was left in");
  const hp = ravessa.hp;
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), b1.uid, [ravessa.uid]);
  resolveChain(world, "B");
  assert.ok(ravessa.hp < hp, "the next turn's skill lands");
});

test("Ravessa Shadow: negates the first enemy skill that lands on her this turn, not the second", () => {
  const { world, ravessa, a1, a3, b1, b3 } = stepBoard();
  endTurn(world, "A");
  // b1's Q aims at a1; Ravessa answers by stepping in front of b3 (swap with a3): that link does not land on her, so she keeps
  // the Shadow and b1's Q hits a1.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), b1.uid, [a1.uid]);
  const a1hp = a1.hp;
  playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [b3.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.lane, 3);
  assert.equal(a3.lane, 2);
  assert.ok(a1.hp < a1hp);
  assert.ok(hasStatus(ravessa, SHADOW));
  // b3's Q lands on her now (she is opposite): the Shadow takes it.
  const hp = ravessa.hp;
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), b3.uid, [ravessa.uid]);
  resolveChain(world, "B");
  assert.equal(ravessa.hp, hp, "fully negated");
  assert.ok(!hasStatus(ravessa, SHADOW), "spent");
  assert.ok(world.state.log.some((l) => l.startsWith("Bóng của Ravessa đỡ")));
  // The second one lands.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), b3.uid, [ravessa.uid]);
  resolveChain(world, "B");
  assert.ok(ravessa.hp < hp);
});

test("Ravessa Shadow: negates the first enemy basic attack that lands on her this turn, not the second", () => {
  const { world, ravessa, a1, b1, b3 } = stepBoard();
  endTurn(world, "A");
  attack(world, "B", b1.uid, a1.uid, giveAttack(world, "B"));
  const a1hp = a1.hp;
  playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [b3.uid]);
  resolveChain(world, "A");
  assert.ok(a1.hp < a1hp, "the attack on her ally lands");
  assert.ok(hasStatus(ravessa, SHADOW));
  const hp = ravessa.hp;
  attack(world, "B", b3.uid, ravessa.uid, giveAttack(world, "B"));
  resolveChain(world, "B");
  assert.equal(ravessa.hp, hp, "the first attack on her hits the Shadow");
  assert.ok(!hasStatus(ravessa, SHADOW));
  attack(world, "B", b3.uid, ravessa.uid, giveAttack(world, "B"));
  resolveChain(world, "B");
  assert.ok(ravessa.hp < hp, "the second one lands");
});

test("Ravessa E as an answer to a link that targets her: that link is negated (an 'opposite' skill does not fall on the ally taking her lane)", () => {
  const { world, ravessa, valbrand, a1, b1 } = stepBoard();
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
  const [hp, a1hp] = [ravessa.hp, a1.hp];
  playSkill(world, "A", giveSkill(world, "A", "ravessa.e", "ravessa"), ravessa.uid, [b1.uid]);
  resolveChain(world, "A");
  assert.equal(ravessa.lane, 1);
  assert.equal(a1.lane, 2, "her ally now stands opposite Valbrand");
  assert.equal(ravessa.hp, hp);
  assert.equal(a1.hp, a1hp, "the answered link is negated, not moved onto the ally");
  assert.ok(!hasStatus(ravessa, SHADOW), "the Shadow was spent on that link");
});

test("Ravessa R Sen Ngọc: refused below chain link 3; at link 3 it slashes the enemy opposite (2x) and both adjacent lanes (1x)", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const left = addUnit(world, "B", "valbrand", 1);
  const right = addUnit(world, "B", "valbrand", 3);
  const far = addUnit(world, "B", "valbrand", 4);
  // Empty chain: link 1.
  assert.throws(() => playSkill(world, "A", r(world), ravessa.uid), /chưa dùng được/);
  endTurn(world, "A");
  // Valbrand's Q is link 1, her R would be link 2: refused.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
  assert.throws(() => playSkill(world, "A", r(world), ravessa.uid), /chưa dùng được/);
  // Her Q is link 2; B passes, and her R is link 3.
  playSkill(world, "A", q(world), ravessa.uid);
  pass(world, "B");
  const mana = world.state.players.A.mana;
  const hp = [valbrand.hp, left.hp, right.hp, far.hp];
  playSkill(world, "A", r(world), ravessa.uid);
  assert.equal(world.state.chain.length, 3);
  assert.equal(world.state.players.A.mana, mana - B.r0);
  resolveChain(world, "A");
  // R lands as R_HITS equal hits per target (1-2-3 x3), each mitigated and rounded on its own
  const lotus = R_HITS * throughValbrand((B.r1 + B.r2 * AD) / R_HITS);
  const centre = R_HITS * throughValbrand((2 * (B.r1 + B.r2 * AD)) / R_HITS);
  assert.equal(hp[0]! - valbrand.hp, centre + qDamage(1), "the one opposite takes double and also took her Q (1 link below)");
  assert.equal(hp[1]! - left.hp, lotus);
  assert.equal(hp[2]! - right.hp, lotus);
  assert.equal(hp[3]! - far.hp, 0, "lane 4 is not next to her lane");
});

test("Ravessa R Sen Ngọc: nine hits, one by one 1-2-3 x3 across the three targets, each a third of the amount", () => {
  const { world, ua: ravessa, ub: valbrand } = duel("ravessa", "valbrand");
  const left = addUnit(world, "B", "valbrand", 1);
  const right = addUnit(world, "B", "valbrand", 3);
  endTurn(world, "A");
  playSkill(world, "B", giveSkill(world, "B", "valbrand.q", "valbrand"), valbrand.uid, [ravessa.uid]);
  playSkill(world, "A", q(world), ravessa.uid);
  pass(world, "B");
  playSkill(world, "A", r(world), ravessa.uid);
  const hits: { target: string; amount: number }[] = [];
  // listen through Valbrand's passive (this world's own host), keeping what it already does; only the one opposite records
  const vb = world.host.heroes.get("valbrand")!;
  const old = vb.passive;
  vb.passive = {
    ...old,
    onEvent: (w, carrier, ev) => {
      old?.onEvent?.(w, carrier, ev);
      if (carrier === valbrand && ev.type === "damageDealt" && ev.skillId === "ravessa.r") hits.push({ target: ev.target.uid, amount: ev.amount });
    },
  };
  resolveChain(world, "A");
  assert.equal(hits.length, 3 * R_HITS, "three hits on each of the three targets");
  const order = hits.slice(0, 3).map((h) => h.target);
  assert.equal(new Set(order).size, 3, "round 1 touches each target once");
  hits.forEach((h, i) => assert.equal(h.target, order[i % 3], "rounds 2 and 3 keep the same 1-2-3 order"));
  const byUid = (uid: string): number => hits.filter((h) => h.target === uid).reduce((n, h) => n + h.amount, 0);
  assert.equal(byUid(valbrand.uid), R_HITS * throughValbrand((2 * (B.r1 + B.r2 * AD)) / R_HITS));
  assert.equal(byUid(left.uid), R_HITS * throughValbrand((B.r1 + B.r2 * AD) / R_HITS));
  assert.equal(byUid(right.uid), byUid(left.uid));
});

test("bot vs bot: games with Ravessa on both sides end with a winner and never throw", () => {
  const host = contentHost();
  for (const seed of [11, 22, 33]) {
    const world = createGame(host, {
      seed,
      rosters: { A: ["ravessa", "valbrand", "seluna", "pyrra", "borvik"], B: ["ravessa", "malus", "lirien", "krillmaw", "clasp"] },
    });
    let moves = 0;
    while (!world.state.winner && moves < 4000) {
      const sides = actingSides(world);
      assert.ok(sides.length > 0, "someone may always act until the game is over");
      for (const side of sides) {
        const action = chooseAction(world, side, "normal");
        assert.ok(action, `${side} may act, so the bot finds an action`);
        applyAction(world, side, action);
        moves++;
      }
    }
    assert.ok(world.state.winner, `seed ${seed} ended within the move cap (${moves} moves)`);
  }
});
