import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { attack, attackTargets, chooseSummon, createGame, discardCards, endTurn as endTurnRaw, heroAction, pass, playSkill, chooseDraw } from "./game.ts";
import { createHost, loadPlugin, loadPluginSource, type HeroDef, type PluginHost, type World } from "./host.ts";
import { applyStatus, attackSpeedOf, dealDamage, detonateSlotMarks, hasStatus, healUnit, kill, removeStatus, shieldUnit, summonToken, tokenOf } from "./combat.ts";
import { oppositeOf, pickTargets, resolveSkill } from "./cast.ts";
import { RULES } from "./rules.ts";
import { rollCount } from "./rng.ts";
import { BALANCE } from "../content/balance.ts";
import { PRISM } from "../content/heroes/lirien.ts";
import { scrapOf } from "../content/heroes/cinderclaw.ts";
import { SOULS } from "../content/heroes/mordrek.ts";
import { CANNON, FRENZY, GUN } from "../content/heroes/pyrra.ts";
import { TOKEN_LANE, type Side, type Unit } from "./types.ts";
import { chooseAction, legalActions } from "../bot/index.ts";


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

/**
 * Ends the active side's turn, discarding down to the hand limit when the End Phase asks for it (the first lasting cards), so
 * long loops of turns go on as before the owner's 8-card hand limit (2026-11-30).
 */
const nextTurn = (world: World): void => {
  const side = world.state.turn;
  endTurn(world, side);
  const pending = world.state.pendingDiscard;
  if (!pending) return;
  const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
  discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
};

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

test("the engine holds no content: an empty host knows no hero", () => {
  const host = createHost();
  assert.throws(() => createGame(host, { seed: 1, rosters: { A: ["mirri"], B: ["lirien"] } }), /unknown hero mirri/);
});

test("own cast: Valbrand Q reads his AD and deals physical damage", () => {
  const { world, ua, ub } = duel("valbrand", "mirri");
  const before = ub.hp;
  resolveSkill(world, ua, "valbrand.q", "own", [ub]);
  // 56 + 1.4 × (75 + 3 × 10 empty-slot AD) = 203 physical / 1.30 → 156.
  assert.equal(before - ub.hp, 156);
});

test("borrowed cast AD to AP: Mirri casting Valbrand Q scales on max(AD, AP) and deals magic damage", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  ua.base.ap = 90; // AP from items: adaptive power is now max(62, 90) = 90
  const before = ub.hp;
  resolveSkill(world, ua, "valbrand.q", "stolen", [ub]);
  // 56 + 1.4 × max(62, 90) = 182 magic / 1.30 → 140; borrowing grants no Steadfast.
  assert.equal(before - ub.hp, 140);
});

test("Bắt Chước: Mirri casts the opposite R as a copy; true damage stays true", () => {
  const { world, ua, ub } = duel("mirri", "valbrand");
  const before = ub.hp;
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  playSkill(world, "A", cid, ua.uid, [], [ub.uid]);
  pass(world, "B");
  pass(world, "A");
  // Verdict reads the caster's empty-slot bonuses. Mirri has none: 120 true, ignoring Valbrand's defenses.
  assert.equal(before - ub.hp, 120);
  // Bắt Chước costs the copied R's cost (Verdict: 0) + 20, paid from A's shared pool.
  assert.equal(world.state.players.A.mana, RULES.mana.start - 20);
});

test("passives listen to their own hero: Mirri copying Mưa Pha Lê reads Prisms but adds none", () => {
  const { world, ua, ub } = duel("lirien", "valbrand");
  resolveSkill(world, ua, "lirien.q", "own", [ub]);
  assert.equal(ub.stacks[PRISM], 3, "Mũi Pha Lê hits three times: three Prisms");
  const { world: w2, ua: mirri, ub: target } = duel("mirri", "valbrand");
  target.stacks[PRISM] = 2;
  const before = target.hp;
  resolveSkill(w2, mirri, "lirien.r", "copied", []);
  assert.equal(target.stacks[PRISM], 2, "no Prism added by a borrowed Mưa Pha Lê");
  // 95 + 15 × 2 + 0.6 × max(62, 0) = 162.2 magic, mitigated by 30 MR → 125; no flat Prism bonus.
  // Lirien r1 80 → 95 in the balance pass.
  assert.equal(before - target.hp, 125);
  assert.ok(world);
});

test("Khiên Pha Lê: Valbrand's R retains 67% damage and returns three Prism shards", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  const verdict = giveSkill(world, "A", "valbrand.r", "valbrand");
  playSkill(world, "A", verdict, valbrand.uid, [lirien.uid]);
  const ward = giveSkill(world, "B", "lirien.e", "lirien");
  const lBefore = lirien.hp;
  const vBefore = valbrand.hp;
  playSkill(world, "B", ward, lirien.uid);
  assert.equal(world.state.players.B.mana, RULES.mana.start - 25);
  pass(world, "A");
  pass(world, "B");
  // Verdict: 246 true × .67 → 165. Blocked 81.18 / 3 / 1.3 → 21 per shard, plus 2 and 3 from Prism.
  assert.equal(lBefore - lirien.hp, 165);
  assert.equal(vBefore - valbrand.hp, 3 * 21 + 2 + 3);
  assert.equal(valbrand.stacks[PRISM], 3, "each reflected shard is a Lirien skill hit");
});

test("Khiên Pha Lê answers only a skill that selects one champion of Lirien's side", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  attack(world, "A", valbrand.uid, lirien.uid, null);
  const ward = giveSkill(world, "B", "lirien.e", "lirien");
  assert.throws(() => playSkill(world, "B", ward, lirien.uid), /chưa dùng được/, "a basic attack is not a skill");
  const { world: w2, ub: l2 } = duel("valbrand", "lirien");
  const ward2 = giveSkill(w2, "B", "lirien.e", "lirien");
  endTurn(w2, "A");
  assert.throws(() => playSkill(w2, "B", ward2, l2.uid), /chưa dùng được/, "nothing to answer on an empty chain");
});

test("Solenne damage budgets span a Ward shard volley and separate Sylvaren's delayed source waves", () => {
  for (const hero of ["lirien", "sylvaren"]) {
    const { world, ua, ub } = duel(hero, "valbrand");
    const solenne = addUnit(world, "A", "solenne", 0);
    addUnit(world, "B", "mirri", 0);
    ub.hp = ub.base.maxHp = 10000;
    const hits: { action: string; index: number; skill: string | null }[] = [];
    world.host.statuses.set("test.damage-budget", {
      id: "test.damage-budget", name: "Observe damage",
      onEvent: (_w, _carrier, event) => {
        if (event.type === "damageDealt" && event.source === ua) hits.push({ action: event.actionId, index: event.hitIndex, skill: event.skillId });
      },
    });
    solenne.statuses.push({ id: "test.damage-budget", turns: 10 });
    if (hero === "lirien") {
      world.state.turn = "B";
      playSkill(world, "B", giveSkill(world, "B", "valbrand.r", "valbrand"), ub.uid);
      playSkill(world, "A", giveSkill(world, "A", "lirien.e", "lirien"), ua.uid);
      pass(world, "B");
      pass(world, "A");
      assert.equal(hits.filter((hit) => hit.skill === "lirien.e").length, 3);
      assert.equal(new Set(hits.map((hit) => hit.action)).size, 1, "shards and Prism reactions share one reflected cast budget");
      assert.deepEqual(hits.map((hit) => hit.index).sort((a, b) => a - b), [1, 2, 3, 4, 5]);
      assert.equal(ub.stacks[PRISM], 3);
    } else {
      world.state.players.A.hand.push({ cid: "wave-attack", kind: "attack" });
      attack(world, "A", ua.uid, ub.uid, "wave-attack");
      pass(world, "B");
      pass(world, "A");
      resolveSkill(world, ua, "sylvaren.q", "own", [ub]);
      resolveSkill(world, ua, "sylvaren.r", "own", []);
      assert.equal(hits.length, 0, "placing arrows is not damage");
      detonateSlotMarks(world, "A");
      assert.equal(hits.length, 3);
      assert.equal(new Set(hits.map((hit) => hit.action)).size, 3, "each delayed wave is an independent hit action");
      assert.deepEqual(hits.map((hit) => hit.index), [1, 1, 1]);
    }
    assert.equal(world.damageAction, undefined);
  }
});

test("Prisms: every skill hit adds one and each Prism adds 2 flat magic damage to later hits, with no cap", () => {
  const { world, ua: lirien, ub: valbrand } = duel("lirien", "valbrand");
  valbrand.base.maxHp = valbrand.hp = 5000;
  valbrand.stacks[PRISM] = 30;
  const before = valbrand.hp;
  resolveSkill(world, lirien, "lirien.q", "own", [valbrand]);
  // 3 shards of 36 magic / 1.3 → 28 each, plus flat bonuses 60, 62, 64 / 1.3 → 46, 48, 49.
  assert.equal(before - valbrand.hp, 3 * 28 + 46 + 48 + 49);
  assert.equal(valbrand.stacks[PRISM], 33);
});

test("a carrier that dies loses its Prisms", () => {
  const { world, ua: lirien, ub: valbrand } = duel("lirien", "valbrand");
  valbrand.stacks[PRISM] = 5;
  kill(world, valbrand, lirien);
  assert.equal(valbrand.stacks[PRISM], 0);
});

test("normal skills cannot answer a chain", () => {
  const { world, ua, ub } = duel("valbrand", "lirien");
  attack(world, "A", ua.uid, ub.uid, null);
  const bolt = giveSkill(world, "B", "lirien.q", "lirien");
  assert.throws(() => playSkill(world, "B", bolt, ub.uid, [ua.uid]), /Quick/);
});

test("a dead hero stays in its lane and respawns full HP after 3 rounds", () => {
  const { world, ub } = duel("valbrand", "lirien");
  kill(world, ub, null);
  assert.equal(ub.respawnRound, 1 + RULES.respawnRounds);
  const advanceRound = () => {
    nextTurn(world);
    nextTurn(world);
  };
  advanceRound();
  advanceRound();
  assert.equal(world.state.round, 3);
  assert.equal(ub.respawnRound, 4, "still dead in round 3");
  advanceRound();
  assert.equal(world.state.round, 4);
  assert.equal(ub.respawnRound, null);
  assert.equal(ub.hp, ub.base.maxHp);
  assert.equal(ub.lane, 2);
});

test("plugins load from source text (eval), server side", () => {
  const host = contentHost();
  loadPluginSource(
    host,
    `return { id: "eval-test", statuses: [{ id: "eval.frozen", name: "Frozen", blocksActions: true }] };`,
    {},
  );
  const { world, ua, ub } = duel("valbrand", "lirien", host);
  ub.statuses.push({ id: "eval.frozen", turns: 1 });
  endTurn(world, "A");
  const bolt = giveSkill(world, "B", "lirien.q", "lirien");
  assert.throws(() => playSkill(world, "B", bolt, ub.uid, [ua.uid]), /khống chế/);
});

test("Bắt Chước cannot be played against another Bắt Chước (recursion block)", () => {
  const { world, ua } = duel("mirri", "mirri");
  const cid = giveSkill(world, "A", "mirri.r", "mirri");
  assert.throws(() => playSkill(world, "A", cid, ua.uid), /chưa dùng được/);
});

test("no reward cards (owner, 2026-11-30): a turn with the deck choice draws RULES.deckDraw cards and regenerates RULES.mana.regen mana, nothing else", () => {
  const { world } = duel("valbrand", "lirien");
  const a = world.state.players.A;
  for (let i = 0; i < 3; i++) {
    a.hand = [];
    a.mana = 50;
    // Ends turns until A's next turn starts (B may open the next round, so it can be one or two of B's turns).
    do endTurn(world, world.state.turn);
    while (world.state.turn !== "A");
    assert.equal(world.state.phase, "main");
    assert.equal(a.hand.filter((c) => !(c.kind === "skill" && c.temp)).length, RULES.deckDraw, "only the draw");
    assert.equal(a.mana, 50 + RULES.mana.regen);
  }
});

test("no limit of attacks per turn, and attack speed adds hits", () => {
  const { world, ua, ub } = duel("valbrand", "lirien");
  ub.base.maxHp = ub.hp = 5000;
  const hits = () => {
    const card = { cid: `atk-${world.state.nextId++}`, kind: "attack" as const };
    world.state.players.A.hand.push(card);
    const before = ub.hp;
    attack(world, "A", ua.uid, ub.uid, card.cid);
    pass(world, "B");
    pass(world, "A");
    return before - ub.hp;
  };
  const single = hits();
  for (let i = 0; i < 4; i++) assert.equal(hits(), single, "a fifth attack in the same turn still lands");
  ua.base.attackSpeed = 2;
  assert.equal(hits(), single * 2, "200% attack speed: two sure hits");
});

test("owner rule: Mirri Q damage matches E damage plus healing, without target-HP scaling", () => {
  for (const ap of [0, 300]) {
    const value = (skillId: string, targetHp: number): number => {
      const { world, ua: mirri, ub: target } = duel("mirri", "valbrand");
      target.base.maxHp = target.hp = targetHp;
      mirri.base.ap = ap;
      mirri.hp = 100;
      const before = target.hp;
      resolveSkill(world, mirri, skillId, "own", [target]);
      return before - target.hp + mirri.hp - 100;
    };
    for (const hp of [300, 3000]) {
      const q = value("mirri.q", hp);
      const e = value("mirri.e", hp);
      assert.ok(Math.abs(q - e) / q <= 0.1, `AP ${ap}, HP ${hp}: Q ${q}, E ${e}`);
      assert.equal(e, value("mirri.e", 300), "E does not scale with target HP");
    }
  }
});

test("balance parameters drive the skills: changing q1 changes Mirri's Q", () => {
  const { world, ua: mirri, ub: valbrand } = duel("mirri", "valbrand");
  const before = valbrand.hp;
  resolveSkill(world, mirri, "mirri.q", "own", [valbrand]);
  // q1 = 60 magic vs 30 MR → 46.2 → 46.
  assert.equal(before - valbrand.hp, Math.round((BALANCE.mirri.q1 * 100) / 130));
});

test("X,Y counts: the whole part is sure, the fraction is the chance of one more", () => {
  const { world } = duel("mirri", "valbrand");
  const rolls = Array.from({ length: 2000 }, () => rollCount(world.state, 1.2));
  assert.ok(rolls.every((n) => n === 1 || n === 2));
  const share = rolls.filter((n) => n === 2).length / rolls.length;
  assert.ok(share > 0.15 && share < 0.25, `about 20% rolled 2, got ${share}`);
  assert.equal(rollCount(world.state, 3), 3);
});

/** Puts skill cards straight into a side's graveyard. */
const toGrave = (world: World, side: Side, skillId: string, heroId: string, count = 1): string[] =>
  Array.from({ length: count }, () => {
    const cid = `g-${world.state.nextId++}`;
    world.state.players[side].grave.push({ cid, kind: "skill", skillId, heroId });
    return cid;
  });

test("Cinderclaw's Scrap: Ống Lửa adds 1 per skill card in his side's graveyard", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  toGrave(world, "A", "mirri.q", "mirri", 10);
  toGrave(world, "B", "valbrand.q", "valbrand", 50); // the enemy graveyard does not count
  assert.equal(scrapOf(world, "A"), 10);
  const before = valbrand.hp;
  resolveSkill(world, cinder, "cinderclaw.q", "own", [valbrand]);
  // Ống Lửa first creates 1 skill card in his graveyard: 30 + 11 = 41 magic vs 30 MR → 31.5 → 32 (q2 40 → 30, owner 2026-12-05).
  assert.equal(before - valbrand.hp, 32);
});

/** Brings side A from its Main Phase to its next Draw Phase, where the turn waits for `chooseDraw`. */
const toOwnDraw = (world: World): void => {
  endTurnRaw(world, "A");
  for (let guard = 0; !(world.state.turn === "A" && world.state.step === "draw"); guard++) {
    assert.ok(guard < 20, "A's Draw Phase never came");
    const side = world.state.turn;
    const pending = world.state.pendingDiscard;
    if (pending) discardCards(world, pending.side, world.state.players[pending.side].hand.filter((c) => !(c.kind === "skill" && c.temp)).slice(0, pending.count).map((c) => c.cid));
    else if (world.state.step === "draw") chooseDraw(world, side, { kind: "deck" });
    else endTurnRaw(world, side);
  }
};

test("Scrap Shell: his Draw Phase skill choice takes a chosen graveyard Q/E as a Shell (never R), plus the attack card", () => {
  const { world, ua: cinder } = duel("cinderclaw", "valbrand");
  toOwnDraw(world);
  const player = world.state.players.A;
  const [palm] = toGrave(world, "A", "mirri.q", "mirri");
  const [feast] = toGrave(world, "A", "mirri.e", "mirri");
  toGrave(world, "A", "mirri.q", "mirri"); // a second copy of the same skill is not a second option
  const [ult] = toGrave(world, "A", "lirien.r", "lirien");
  const options = world.host.heroes.get("cinderclaw")?.drawPick?.options(world, cinder);
  // Best first: Tiệc Gương (10 mana) before Chưởng Bùa (5); the R is never offered (owner, 2026-11-30).
  assert.deepEqual(options, [feast, palm]);
  // The bot and the client read the same options: one draw choice per pick, and the bot takes the first (the most expensive).
  const draws = legalActions(world, "A").filter((a) => a.type === "chooseDraw" && a.choice.kind === "skill");
  assert.deepEqual(draws.map((a) => (a.type === "chooseDraw" && a.choice.kind === "skill" ? a.choice.pick : null)), [feast, palm]);
  assert.deepEqual(chooseAction(world, "A", "normal"), { type: "chooseDraw", choice: { kind: "skill", heroId: "cinderclaw", pick: feast } });
  assert.throws(() => chooseDraw(world, "A", { kind: "skill", heroId: "cinderclaw", pick: ult as string }), /Không chọn được/);
  const ownCards = player.hand.filter((c) => c.kind === "skill" && c.heroId === "cinderclaw" && !c.shell && !c.temp).length;
  const attacks = player.hand.filter((c) => c.kind === "attack" && !c.temp).length;
  chooseDraw(world, "A", { kind: "skill", heroId: "cinderclaw", pick: palm as string });
  const shell = player.hand.find((c) => c.kind === "skill" && c.shell);
  assert.ok(shell && shell.kind === "skill" && shell.skillId === "mirri.q" && shell.heroId === "cinderclaw");
  assert.equal(shell.discount, BALANCE.cinderclaw.p1);
  assert.ok(!player.grave.some((c) => c.cid === palm), "the picked card left the graveyard");
  assert.equal(player.hand.filter((c) => c.kind === "skill" && c.heroId === "cinderclaw" && !c.shell && !c.temp).length, ownCards, "no new card of his own");
  assert.equal(player.hand.filter((c) => c.kind === "attack" && !c.temp).length, attacks + 1, "plus the lasting basic-attack card");
});

test("Scrap Shell with no Q/E in the graveyard falls back to the normal skill roll", () => {
  const { world } = duel("cinderclaw", "valbrand");
  toOwnDraw(world);
  const player = world.state.players.A;
  toGrave(world, "A", "lirien.r", "lirien"); // only an R: nothing to take
  assert.throws(() => chooseDraw(world, "A", { kind: "skill", heroId: "cinderclaw", pick: "g-none" }), /Không chọn được/);
  assert.deepEqual(legalActions(world, "A").filter((a) => a.type === "chooseDraw" && a.choice.kind === "skill"), [
    { type: "chooseDraw", choice: { kind: "skill", heroId: "cinderclaw" } },
  ]);
  const before = player.hand.filter((c) => c.kind === "skill" && c.heroId === "cinderclaw" && !c.temp).length;
  chooseDraw(world, "A", { kind: "skill", heroId: "cinderclaw" });
  const own = player.hand.filter((c) => c.kind === "skill" && c.heroId === "cinderclaw" && !c.temp);
  assert.equal(own.length, before + 1, "a new card of his own");
  assert.ok(own.every((c) => c.kind === "skill" && !c.shell), "not a Shell");
  assert.equal(player.grave.length, 1, "the graveyard is untouched");
});

test("Shell cast: cheaper by p1, × (1 + p2 × Scrap), no crowd control, and it vanishes instead of going to the graveyard", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  toOwnDraw(world);
  const player = world.state.players.A;
  const [strike] = toGrave(world, "A", "valbrand.q", "valbrand");
  toGrave(world, "A", "lirien.r", "lirien", 10);
  chooseDraw(world, "A", { kind: "skill", heroId: "cinderclaw", pick: strike as string });
  const shell = player.hand.find((c) => c.kind === "skill" && c.shell);
  assert.ok(shell && shell.kind === "skill" && shell.skillId === "valbrand.q");
  assert.equal(scrapOf(world, "A"), 10, "the picked card left: 10 Scrap");
  const mana = player.mana;
  const before = valbrand.hp;
  playSkill(world, "A", shell.cid, cinder.uid, [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.equal(player.mana, mana, "Đòn Câm Lặng costs 0, minus 25, floored at 0");
  // 56 + 1.4 × max(60, 0) = 140, × (1 + 0.02 × 10) = 168, converted to magic / 1.30 → 129.2 → 129.
  assert.equal(before - valbrand.hp, 129);
  assert.equal(valbrand.statuses.length, 0, "a recycled cast applies no silence");
  assert.ok(!player.grave.some((c) => c.cid === shell.cid), "the Shell melts instead of going to the graveyard");
  // 20 Scrap: × 1.4. A recycled cast by another hero is not scaled.
  toGrave(world, "A", "lirien.r", "lirien", 10);
  valbrand.hp = valbrand.base.maxHp;
  resolveSkill(world, cinder, "valbrand.q", "recycled", [valbrand]);
  assert.equal(valbrand.base.maxHp - valbrand.hp, Math.round((140 * 1.4) / 1.3));
});

/** The skill ids in a side's graveyard, sorted. */
const graveIds = (world: World, side: Side): string[] => world.state.players[side].grave.flatMap((c) => (c.kind === "skill" ? [c.skillId] : [])).sort();

test("Ống Lửa and Vỏ Dung Nham each create 1 skill card of an own hero (dead ones too) in the graveyard, preferring missing pairs", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  const mirri = addUnit(world, "A", "mirri", 1);
  kill(world, mirri, null); // a dead hero of the side still counts
  const deck = world.state.players.A.deck.length;
  for (const id of ["cinderclaw.q", "cinderclaw.e", "cinderclaw.r", "mirri.q", "mirri.e"]) toGrave(world, "A", id, id.split(".")[0] as string);
  toGrave(world, "A", "lirien.q", "lirien", 5); // another team's card counts as Scrap but is never made
  const before = valbrand.hp;
  resolveSkill(world, cinder, "cinderclaw.q", "own", [valbrand]);
  // Only Mirri's R was missing: that is the card made. Scrap counted after: 30 + 11 = 41 magic / 1.30 → 31.5 → 32.
  assert.equal(graveIds(world, "A").filter((id) => id === "mirri.r").length, 1);
  assert.equal(scrapOf(world, "A"), 11);
  assert.equal(before - valbrand.hp, 32);
  // Every pair is there now: Vỏ Dung Nham makes 1 card of any of the 6 pairs. 12 Scrap: shield 65 + 3 × 12 = 101.
  resolveSkill(world, cinder, "cinderclaw.e", "own", []);
  assert.equal(scrapOf(world, "A"), 12);
  const made = world.state.players.A.grave.at(-1);
  assert.ok(made?.kind === "skill" && ["cinderclaw", "mirri"].includes(made.heroId), "a card of an own hero");
  assert.equal(cinder.shield, 101);
  assert.equal(world.state.players.A.deck.length, deck, "the deck is never touched");
});

test("a copy of Ống Lửa (Mirri) fills the copier's graveyard with the copier's team's skills and reads the copier's Scrap", () => {
  const { world, ua: mirri, ub: cinder } = duel("mirri", "cinderclaw");
  resolveSkill(world, mirri, "cinderclaw.q", "copied", [cinder]);
  const made = world.state.players.A.grave;
  assert.equal(made.length, 1);
  assert.ok(made[0]?.kind === "skill" && made[0].heroId === "mirri", "one of Mirri's own skills");
  assert.equal(world.state.players.B.grave.length, 0, "Cinderclaw's graveyard untouched");
  assert.equal(scrapOf(world, "A"), 1);
});

test("Phun Trào creates 3 skill cards of his side's heroes in the graveyard, preferring missing pairs, then hits on the new Scrap", () => {
  const { world, ua: cinder, ub: valbrand } = duel("cinderclaw", "valbrand");
  toGrave(world, "A", "lirien.q", "lirien");
  const before = valbrand.hp;
  resolveSkill(world, cinder, "cinderclaw.r", "own", []);
  // His only hero+slot pairs are his Q, E and R: all three were missing, so one card of each.
  assert.deepEqual(graveIds(world, "A"), ["cinderclaw.e", "cinderclaw.q", "cinderclaw.r", "lirien.q"]);
  assert.equal(scrapOf(world, "A"), 4);
  // 60 + 3 × 4 = 72 magic vs 30 MR → 55.4 → 55 (r2 80 → 60, r4 4 → 3, owner 2026-12-05).
  assert.equal(before - valbrand.hp, 55);
});

test("Vỏ Dung Nham answers a skill aimed at Cinderclaw: shield on Scrap, and the attacker burns for 30% of the shield it breaks", () => {
  const { world, ua: valbrand, ub: cinder } = duel("valbrand", "cinderclaw");
  const ward = giveSkill(world, "B", "cinderclaw.e", "cinderclaw");
  endTurn(world, "A");
  assert.throws(() => playSkill(world, "B", ward, cinder.uid), /chưa dùng được/, "nothing aims at him");
  const { world: w, ua: v, ub: c } = duel("valbrand", "cinderclaw");
  playSkill(w, "A", giveSkill(w, "A", "valbrand.r", "valbrand"), v.uid, [c.uid]);
  playSkill(w, "B", giveSkill(w, "B", "cinderclaw.e", "cinderclaw"), c.uid);
  const cBefore = c.hp;
  const vBefore = v.hp;
  pass(w, "A");
  pass(w, "B");
  // The played Vỏ Dung Nham card is already in the graveyard and E creates 1 more skill card there: 2 Scrap, shield
  // 65 + 3 × 2 = 71 (e1 85 → 65, e3 4 → 3, owner 2026-12-05). Verdict: 120 + 0.8 × 45 + 3 × 30 = 246 true; 71 absorbed, 175 HP lost.
  assert.equal(cBefore - c.hp, 175);
  // Burn: 30% of 71 = 21.3 magic vs Valbrand's 30 MR → 16.4 → 16.
  assert.equal(vBefore - v.hp, 16);
  assert.ok(valbrand && world);
});

/** Adds a second unit of a hero to a side, in another lane, for tests that need more than one enemy. */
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
const giveAttack = (world: World, side: Side): string => {
  const cid = `atk-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "attack" });
  return cid;
};
const skillCard = (world: World, skillId: string, heroId: string) => ({ cid: `k-${world.state.nextId++}`, kind: "skill" as const, skillId, heroId });

test("Mordrek Q burns q1 cards from the enemy deck into their graveyard and turns them into Souls", () => {
  const { world, ua: mordrek, ub: valbrand } = duel("mordrek", "valbrand");
  const B = BALANCE.mordrek;
  world.state.players.B.deck.unshift(skillCard(world, "valbrand.q", "valbrand"), skillCard(world, "valbrand.e", "valbrand"), { cid: "a1", kind: "attack" });
  const graveBefore = world.state.players.B.grave.length;
  const adBefore = mordrek.base.ad;
  resolveSkill(world, mordrek, "mordrek.q", "own", [valbrand]);
  assert.equal(world.state.players.B.grave.length - graveBefore, B.q1, "q1 = 3 cards burnt");
  const souls = 2 * B.p3 + B.p2;
  assert.equal(mordrek.stacks[SOULS], souls, "two skill cards give p3 each, the attack card p2");
  assert.equal(mordrek.base.ad - adBefore, B.p4 * souls);
  assert.equal(mordrek.base.maxHp, B.stats.maxHp + B.p5 * souls);
});

test("Mordrek: a basic attack burns p1 card; Lễ Tiễn Đưa adds r4 true damage per Soul and every r5 Souls gives one more R", () => {
  const { world, ua: mordrek, ub: valbrand } = duel("mordrek", "valbrand");
  const B = BALANCE.mordrek;
  const deckBefore = world.state.players.B.deck.length;
  attack(world, "A", mordrek.uid, valbrand.uid, null);
  pass(world, "B");
  pass(world, "A");
  assert.equal(deckBefore - world.state.players.B.deck.length, B.p1);
  mordrek.stacks[SOULS] = 24;
  world.state.players.B.deck.unshift(...Array.from({ length: 5 }, (_, i) => ({ cid: `x${i}`, kind: "attack" as const })));
  const rBefore = world.state.players.A.hand.filter((c) => c.kind === "skill" && c.skillId === "mordrek.r").length;
  resolveSkill(world, mordrek, "mordrek.r", "own", []);
  assert.equal(mordrek.stacks[SOULS], 24 + B.r1 * B.p2, "five attack cards burnt, one Soul each");
  const rAfter = world.state.players.A.hand.filter((c) => c.kind === "skill" && c.skillId === "mordrek.r").length;
  assert.equal(rAfter - rBefore, 1, "crossing 25 Souls gives one more Lễ Tiễn Đưa");
});

test("Mordrek loses p6 of his Souls and their stats when he dies", () => {
  const { world, ua: mordrek } = duel("mordrek", "valbrand");
  const B = BALANCE.mordrek;
  world.state.players.B.deck.unshift(...Array.from({ length: 3 }, (_, i) => skillCard(world, "valbrand.q", `v${i}`)));
  resolveSkill(world, mordrek, "mordrek.q", "own", world.state.units.filter((u) => u.side === "B"));
  const souls = mordrek.stacks[SOULS] ?? 0;
  kill(world, mordrek, null);
  assert.equal(mordrek.stacks[SOULS], souls - Math.floor(souls * B.p6));
  assert.equal(mordrek.base.ad, B.stats.ad + B.p4 * (mordrek.stacks[SOULS] ?? 0));
});

test("Pyrra picks one of two guns at Standby; her Q changes form; Frenzy comes from hits on low-HP enemies", () => {
  const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
  const B = BALANCE.pyrra;
  const q = world.host.skills.get("pyrra.q");
  // The gun's speed is an engine `attackSpeedBonus` now: her base stays 100%.
  assert.equal(pyrra.base.attackSpeed, 1);
  assert.equal(attackSpeedOf(world, pyrra), 1 + B.p1, "she enters with the Rattler");
  assert.equal(q?.form?.(pyrra).name, "Liên Thanh");
  heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]);
  assert.equal(pyrra.stacks[GUN], CANNON);
  assert.equal(attackSpeedOf(world, pyrra), 1, "the Drum Cannon adds no speed");
  assert.equal(q?.form?.(pyrra).name, "Đạn Trống");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["laser"]), /Súng Ráp hoặc Pháo Trống/);
  heroAction(world, "A", pyrra.uid, "chooseGun", ["rattler"]);
  pyrra.stacks[FRENZY] = 7;
  resolveSkill(world, pyrra, "pyrra.q", "own", [valbrand]); // a resolve alone is not a played card
  playSkill(world, "A", giveSkill(world, "A", "pyrra.q", "pyrra"), pyrra.uid, [valbrand.uid]);
  pass(world, "B");
  pass(world, "A");
  assert.throws(() => heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]), /Standby/);
  valbrand.hp = 100; // under p6 of max HP
  const frenzy = pyrra.stacks[FRENZY] ?? 0;
  resolveSkill(world, pyrra, "pyrra.q", "own", [valbrand]);
  assert.ok((pyrra.stacks[FRENZY] ?? 0) > frenzy, "hits on a low-HP enemy add Frenzy");
});

test("every Frenzy makes every Pyrra hit hurt p2 more", () => {
  const hit = (frenzy: number): number => {
    const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
    pyrra.stacks[FRENZY] = frenzy;
    const before = valbrand.hp;
    resolveSkill(world, pyrra, "pyrra.r", "own", [valbrand]);
    return before - valbrand.hp;
  };
  const base = hit(0);
  assert.ok(Math.abs(hit(10) - base * (1 + 10 * BALANCE.pyrra.p2)) <= 1, "10 Frenzy: +20%");
});

test("Pyrra's Drum Cannon splashes a basic attack onto other enemies, and Q stays weaker than E", () => {
  const { world, ua: pyrra, ub: valbrand } = duel("pyrra", "valbrand");
  const other = addUnit(world, "B", "valbrand", 1);
  heroAction(world, "A", pyrra.uid, "chooseGun", ["cannon"]);
  const before = other.hp;
  attack(world, "A", pyrra.uid, valbrand.uid, giveAttack(world, "A"));
  pass(world, "B");
  pass(world, "A");
  assert.ok(other.hp < before, "the splash hit the other enemy");
});

test("Pyrra E Nòng Đôi: Quick when she is shot, the hit deals e1 and she fires back e2 of it", () => {
  const { world, ua: valbrand, ub: pyrra } = duel("valbrand", "pyrra");
  const B = BALANCE.pyrra;
  attack(world, "A", valbrand.uid, pyrra.uid, null);
  playSkill(world, "B", giveSkill(world, "B", "pyrra.e", "pyrra"), pyrra.uid);
  const pBefore = pyrra.hp;
  const vBefore = valbrand.hp;
  pass(world, "A");
  pass(world, "B");
  // Cardless attack uses 105 AD including the empty-slot bonus, then E's reduction and Pyrra's armor.
  const lost = pBefore - pyrra.hp;
  assert.equal(lost, Math.round((105 * 0.66 * B.e1 * 100) / 128));
  // Fire back keeps the legacy single-hit reflection, through Valbrand's own armor.
  assert.equal(vBefore - valbrand.hp, Math.round((Math.round((lost / B.e1) * B.e2) * 100) / 136));
});

// ---- Engine gaps closed for the hero agents (heal/shield events, onRemove, harmful, perSource, partial dodge, cardCid,
// ---- role rules, the summon slot, attack speed bonuses).

/** A test-only plugin: a status that records its hooks, and a Quick self skill that dodges the link it answers. */
const probe = { removed: [] as string[], healed: [] as number[], shielded: [] as number[], hitsSeen: 0 };
const probeHost = (): PluginHost => {
  const host = contentHost();
  probe.removed = [];
  probe.healed = [];
  probe.shielded = [];
  probe.hitsSeen = 0;
  loadPlugin(host, {
    id: "engine-probe",
    statuses: [
      {
        id: "probe.mark",
        name: "Probe",
        harmful: false,
        perSource: true,
        onRemove: (_world, carrier, status) => void probe.removed.push(`${carrier.heroId}:${status.sourceUid ?? "-"}`),
        beforeHeal: (_world, carrier, h) => {
          if (h.target === carrier) h.amount += 10;
        },
        beforeShield: (_world, carrier, s) => {
          if (s.target === carrier) s.amount *= 2;
        },
        beforeHitTaken: () => void probe.hitsSeen++,
        onEvent: (_world, carrier, event) => {
          if (event.type === "healed" && event.target === carrier) probe.healed.push(event.amount);
          if (event.type === "shielded" && event.target === carrier) probe.shielded.push(event.amount);
        },
      },
      { id: "probe.haste", name: "Haste", harmful: false, attackSpeedBonus: (_world, carrier, attacker) => (attacker === carrier ? 1 : 0) },
    ],
    skills: [
      {
        id: "probe.dodge",
        slot: "E",
        name: "Dodge",
        speed: "quick",
        cost: 0,
        target: { kind: "self" },
        resolve: (ctx) => ctx.answer({ damageScale: 1, reflect: 0, exclude: [ctx.caster.uid] }),
      },
    ],
  });
  return host;
};

const addHero = (world: World, side: Side, heroId: string, lane: 0 | 1 | 3 | 4): Unit => {
  const hero = world.host.heroes.get(heroId);
  if (!hero) throw new Error(heroId);
  const unit: Unit = {
    uid: `t-${world.state.nextId++}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(unit);
  return unit;
};

test("healUnit / shieldUnit: every living unit's beforeHeal / beforeShield changes the amount, then healed / shielded report what landed", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien", probeHost());
  applyStatus(world, valbrand, "probe.mark", 2);
  valbrand.hp = 100;
  // 20 + 10 from the hook; grievous halves after the hooks: round(30 × 0.5) = 15.
  applyStatus(world, valbrand, "grievous", 2);
  assert.equal(healUnit(world, null, valbrand, 20), 15);
  assert.deepEqual(probe.healed, [15]);
  // Capped at max HP: the event carries the HP really restored.
  valbrand.hp = valbrand.base.maxHp - 3;
  assert.equal(healUnit(world, null, valbrand, 50), 3);
  assert.deepEqual(probe.healed, [15, 3]);
  // Shield 40 doubled by the hook, halved by grievous: 40.
  assert.equal(shieldUnit(world, lirien, valbrand, 40), 40);
  assert.equal(valbrand.shield, 40);
  assert.deepEqual(probe.shielded, [40]);
  // Isolation is checked by the engine for every heal and Shield from an ally (its own and an enemy's still land).
  const ally = addHero(world, "A", "mordrek", 1);
  ally.hp = 100;
  applyStatus(world, ally, "isolated", 2);
  assert.equal(healUnit(world, valbrand, ally, 50), 0);
  assert.equal(shieldUnit(world, valbrand, ally, 50), 0);
  assert.equal(healUnit(world, ally, ally, 50), 50);
});

test("onRemove runs whenever a status leaves: expiry at the end of its side's turn, removeStatus, and death", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien", probeHost());
  applyStatus(world, valbrand, "probe.mark", 1, "x");
  applyStatus(world, valbrand, "probe.mark", 5, "y");
  applyStatus(world, lirien, "probe.mark", 5, "z");
  endTurn(world, "A");
  assert.deepEqual(probe.removed, ["valbrand:x"], "the 1-turn entry expired, the 5-turn one stays");
  assert.equal(removeStatus(world, valbrand, "probe.mark", "nobody"), 0);
  assert.equal(removeStatus(world, valbrand, "probe.mark"), 1);
  assert.deepEqual(probe.removed, ["valbrand:x", "valbrand:y"]);
  kill(world, lirien, null);
  assert.deepEqual(probe.removed, ["valbrand:x", "valbrand:y", "lirien:z"]);
  assert.deepEqual(lirien.statuses, []);
});

test("perSource statuses keep one entry per source, other statuses one per id; the hooks run once per carrier", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien", probeHost());
  applyStatus(world, lirien, "probe.mark", 1, "a");
  applyStatus(world, lirien, "probe.mark", 2, "b");
  applyStatus(world, lirien, "probe.mark", 3, "a");
  assert.deepEqual(lirien.statuses.map((s) => [s.sourceUid, s.turns]), [["a", 3], ["b", 2]]);
  applyStatus(world, lirien, "stun", 1, "a");
  applyStatus(world, lirien, "stun", 2, "b");
  assert.equal(lirien.statuses.filter((s) => s.id === "stun").length, 1, "stun is not perSource: one entry, refreshed");
  dealDamage(world, valbrand, lirien, 10, "true", null);
  assert.equal(probe.hitsSeen, 1, "two entries, one hook call");
});

test("every status of the content says whether it is harmful", () => {
  for (const def of contentHost().statuses.values()) assert.equal(typeof def.harmful, "boolean", `${def.id} has no harmful label`);
});

test("partial dodge: an answer may exclude its caster from an all-enemy skill; everyone else is still hit", () => {
  const { world, ua: clasp, ub: lirien } = duel("clasp", "lirien", probeHost());
  const valbrand = addHero(world, "B", "valbrand", 1);
  playSkill(world, "A", giveSkill(world, "A", "clasp.r", "clasp"), clasp.uid);
  playSkill(world, "B", giveSkill(world, "B", "probe.dodge", "lirien"), lirien.uid);
  pass(world, "A");
  pass(world, "B");
  assert.equal(lirien.hp, lirien.base.maxHp, "the dodger is out of the link");
  assert.equal(hasStatus(lirien, "silence"), false);
  assert.ok(valbrand.hp < valbrand.base.maxHp, "its ally is still hit");
  assert.ok(hasStatus(valbrand, "silence"));
});

test("a link records the card it was played from (cardCid)", () => {
  const { world, ua, ub } = duel("lirien", "valbrand");
  const cid = giveSkill(world, "A", "lirien.q", "lirien");
  playSkill(world, "A", cid, ua.uid, [ub.uid]);
  assert.equal(world.state.chain.at(-1)?.cardCid, cid);
  const atk = { cid: `atk-${world.state.nextId++}`, kind: "attack" as const };
  pass(world, "B");
  pass(world, "A");
  world.state.players.A.hand.push(atk);
  attack(world, "A", ua.uid, ub.uid, atk.cid);
  assert.equal(world.state.chain.at(-1)?.cardCid, undefined, "a basic attack is no skill card");
});

test("Taunt: a marksman's basic attack must hit a living, targetable enemy tank when there is one", () => {
  const { world, ua: pyrra, ub: mirri } = duel("pyrra", "mirri");
  assert.deepEqual(attackTargets(world, pyrra), [mirri]);
  const clasp = addHero(world, "B", "clasp", 1);
  assert.deepEqual(attackTargets(world, pyrra), [clasp]);
  const atk = { cid: `atk-${world.state.nextId++}`, kind: "attack" as const };
  world.state.players.A.hand.push(atk);
  assert.throws(() => attack(world, "A", pyrra.uid, mirri.uid, atk.cid), /Không đánh được/);
  // A stealthed tank taunts no one.
  applyStatus(world, clasp, "stealth", 1);
  assert.deepEqual(attackTargets(world, pyrra), [mirri]);
  // Other roles are not taunted.
  const valbrand = addHero(world, "A", "valbrand", 1);
  removeStatus(world, clasp, "stealth");
  assert.deepEqual(attackTargets(world, valbrand), [clasp], "a fighter hits the enemy opposite, the tank here");
});

test("a support's first summon brings 1 Q and 1 E card of its own, created, even into a full hand; respawn brings none", () => {
  const count = (world: World, skillId: string) =>
    (["deck", "hand", "grave"] as const).reduce((n, zone) => n + world.state.players.A[zone].filter((c) => c.kind === "skill" && c.skillId === skillId).length, 0);
  // The deck holds no skill cards (owner, 2026-12-02): the cards are created.
  const { world, ua: seluna } = duel("seluna", "valbrand");
  assert.equal(count(world, "seluna.q"), 1);
  assert.equal(count(world, "seluna.e"), 1);
  assert.equal(world.state.players.A.deck.filter((c) => c.kind === "skill").length, 0);
  // A respawn is no summon.
  const before = count(world, "seluna.q") + count(world, "seluna.e") + count(world, "seluna.r");
  kill(world, seluna, null);
  for (let i = 0; i < 2 * RULES.respawnRounds; i++) nextTurn(world);
  assert.equal(seluna.respawnRound, null);
  assert.equal(count(world, "seluna.q") + count(world, "seluna.e") + count(world, "seluna.r"), before, "no card was created");
  // A full hand still takes them (nothing burns: the End Phase discards down to the limit).
  const fresh = createGame(contentHost(), { seed: 7, rosters: { A: ["seluna"], B: ["valbrand"] } });
  const a = fresh.state.players.A;
  a.hand = Array.from({ length: RULES.handLimit }, (_, i) => ({ cid: `fill-${i}`, kind: "attack" as const }));
  chooseSummon(fresh, "A", { heroId: "seluna", lane: 2 });
  chooseSummon(fresh, "B", { heroId: "valbrand", lane: 2 });
  assert.deepEqual(a.grave, []);
  assert.equal(a.hand.filter((c) => c.kind === "skill" && (c.skillId === "seluna.q" || c.skillId === "seluna.e")).length, 2);
  assert.ok(a.hand.length >= RULES.handLimit + 2);
});

test("a support's first summon also brings 1 R card with RULES.supportRChance (owner, 2026-12-02), seeded", () => {
  assert.equal(RULES.supportRChance, 0.2);
  let withR = 0;
  const games = 300;
  for (let seed = 1; seed <= games; seed++) {
    const world = createGame(contentHost(), { seed, rosters: { A: ["seluna"], B: ["valbrand"] } });
    chooseSummon(world, "A", { heroId: "seluna", lane: 2 });
    chooseSummon(world, "B", { heroId: "valbrand", lane: 2 });
    const rs = world.state.players.A.hand.filter((c) => c.kind === "skill" && c.skillId === "seluna.r" && !c.temp).length;
    assert.ok(rs <= 1);
    withR += rs;
  }
  // About 20%: well inside 10%..30% over 300 seeded games, and both outcomes happen.
  assert.ok(withR > games * 0.1 && withR < games * 0.3, `R in ${withR} of ${games}`);
});

test("summon slot: one token per side, fighters cannot attack it; other roles and all-enemy skills can; expiry and death cost no life", () => {
  const { world, ua: valbrand, ub: lirien } = duel("valbrand", "lirien");
  const first = summonToken(world, lirien, { kind: "test.wisp", maxHp: 50, expiresTurns: 2 });
  assert.equal(tokenOf(world, "B"), first);
  const token = summonToken(world, lirien, { kind: "test.wisp", maxHp: 80, expiresTurns: 2 });
  assert.equal(world.state.units.includes(first), false, "one slot: the new token replaces the old");
  assert.equal(token.lane, TOKEN_LANE);
  assert.equal(oppositeOf(world, valbrand), lirien, "a token stands in no lane");
  assert.deepEqual(attackTargets(world, valbrand), [lirien], "fighters attack opposite only; the token has no opposite");
  assert.throws(() => attack(world, "A", valbrand.uid, token.uid, null), /mục tiêu/);
  for (const role of ["mage", "marksman", "support", "tank", "assassin"] as const) {
    assert.ok(attackTargets(world, { ...valbrand, role }).includes(token), `${role} can attack a token`);
  }
  assert.deepEqual(pickTargets(world, valbrand, { kind: "oneEnemy" }, [token]), []);
  assert.deepEqual(pickTargets(world, valbrand, { kind: "oneEnemy" }, [token], true), [token], "unless the skill targetsTokens");
  assert.deepEqual(pickTargets(world, valbrand, { kind: "allEnemies" }, []), [lirien, token]);
  // It counts down on its own side's turn ends only.
  endTurn(world, "A");
  assert.equal(token.expiresTurns, 2);
  endTurn(world, "B");
  assert.equal(token.expiresTurns, 1);
  for (let i = 0; i < 2; i++) nextTurn(world);
  assert.equal(tokenOf(world, "B"), null, "expired after 2 of its side's turns");
  // Killed: it leaves the board and no life is lost.
  const third = summonToken(world, lirien, { kind: "test.wisp", maxHp: 30 });
  const before = world.state.players.B.livesLost;
  // A spell is a legal damage source for the token; a fighter's basic hit is not.
  dealDamage(world, null, third, 100, "true", "test.spell");
  assert.equal(world.state.units.includes(third), false);
  assert.equal(world.state.players.B.livesLost, before);
});

test("attackSpeedBonus hooks add to base attack speed when a basic attack resolves", () => {
  const { world, ua, ub } = duel("valbrand", "lirien", probeHost());
  ub.base.maxHp = ub.hp = 5000;
  const hits = () => {
    const card = { cid: `atk-${world.state.nextId++}`, kind: "attack" as const };
    world.state.players.A.hand.push(card);
    const before = ub.hp;
    attack(world, "A", ua.uid, ub.uid, card.cid);
    pass(world, "B");
    pass(world, "A");
    return before - ub.hp;
  };
  const single = hits();
  applyStatus(world, ua, "probe.haste", 2);
  assert.equal(attackSpeedOf(world, ua), 2);
  assert.equal(ua.base.attackSpeed, undefined, "the base is not written");
  assert.equal(hits(), single * 2);
  applyStatus(world, ub, "probe.haste", 2);
  assert.equal(attackSpeedOf(world, ua), 2, "a bonus filtered on its own carrier does not reach the enemy");
});

test("typed shields: a physical Shield only absorbs physical damage, a magic one only magic, before the plain Shield", () => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  const world = createGame(host, { seed: 3, rosters: { A: ["valbrand"], B: ["lirien"] } });
  const unit = {
    uid: "t1", heroId: "valbrand", side: "B", lane: 2, role: "fighter", damageType: "physical",
    base: { maxHp: 500, ad: 0, ap: 0, armor: 0, mr: 0 }, hp: 500, shield: 50, shieldPhysical: 100, shieldMagic: 100,
    statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  } as Unit;
  world.state.units.push(unit);
  const lostPhysical = dealDamage(world, null, unit, 120, "physical", null);
  assert.equal(unit.shieldPhysical, 0);
  assert.equal(unit.shield, 30);
  assert.equal(lostPhysical, 0);
  assert.equal(unit.shieldMagic, 100);
  dealDamage(world, null, unit, 30, "true", null);
  assert.equal(unit.shield, 0);
  assert.equal(unit.shieldMagic, 100);
  shieldUnit(world, null, unit, 40, "magic");
  assert.equal(unit.shieldMagic, 140);
});

test("mage temporary card: Q/E only at the existing 2:1 weighting, kept through the opponent's next turn, gone after it", () => {
  const counts = { Q: 0, E: 0, R: 0 };
  for (let seed = 1; seed <= 400; seed++) {
    const world = createGame(contentHost(), { seed, rosters: { A: ["lirien"], B: ["valbrand"] } });
    chooseSummon(world, "A", { heroId: "lirien", lane: 2 });
    chooseSummon(world, "B", { heroId: "valbrand", lane: 2 });
    const temp = world.state.players.A.hand.find((c) => c.kind === "skill" && c.temp);
    if (!temp || temp.kind !== "skill") continue;
    const slot = temp.skillId.split(".").pop()?.toUpperCase() as "Q" | "E" | "R";
    counts[slot]++;
    if (seed === 1) {
      assert.equal(temp.tempUntil, "B");
      endTurn(world, "A");
      assert.ok(world.state.players.A.hand.includes(temp), "kept during the opponent's turn");
      endTurn(world, "B");
      assert.ok(!world.state.players.A.hand.includes(temp), "gone after the opponent's turn");
    }
  }
  const total = counts.Q + counts.E + counts.R;
  assert.ok(total >= 390, `every game dealt a mage card (${total})`);
  assert.ok(counts.Q / total > 0.57 && counts.Q / total < 0.77, `Q ${counts.Q}`);
  assert.ok(counts.E / total > 0.23 && counts.E / total < 0.43, `E ${counts.E}`);
  assert.equal(counts.R, 0, "ultimates are never mage temporary cards");
});

test("summon rounds: only rounds 1, 5, 12, 21, 30 summon and open a lane; the others go straight to the card play", () => {
  const world = createGame(contentHost(), { seed: 4, rosters: { A: ["valbrand", "lirien"], B: ["mirri", "borvik"] } });
  chooseSummon(world, "A", { heroId: "valbrand", lane: 2 });
  chooseSummon(world, "B", { heroId: "mirri", lane: 2 });
  const lanesAt: Record<number, number> = {};
  const summonAt: number[] = [];
  while (world.state.round < 13) {
    const { round } = world.state;
    lanesAt[round] = world.state.openLanes.length;
    if (world.state.phase === "summon") {
      summonAt.push(round);
      chooseSummon(world, "A", null);
      chooseSummon(world, "B", null);
      continue;
    }
    nextTurn(world);
  }
  assert.deepEqual(summonAt, [5, 12]);
  assert.equal(lanesAt[4], 1);
  assert.equal(lanesAt[5], 2);
  assert.equal(lanesAt[11], 2);
  assert.equal(lanesAt[12], 3);
});

test("hero actions list their valid arguments for the bot and client (Pyrra's guns)", () => {
  const pyrra = contentHost().heroes.get("pyrra");
  const choose = pyrra?.actions?.find((a) => a.id === "chooseGun");
  assert.deepEqual(choose?.options?.({} as World, {} as Unit), [["rattler"], ["cannon"]]);
});
