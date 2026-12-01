import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { chooseSummon, createGame, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { random } from "../../engine/rng.ts";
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

test("Mirri's numbers: Q and E are cheap and light (owner 2026-11-30), Q stays weaker than E", () => {
  assert.ok(B.q0 <= 5 && B.e0 <= 10, "Q/E are fishing cards");
  assert.ok(B.q1 < B.e1 && B.q2 <= B.e2, "Q weaker than E");
  assert.ok(B.p1 > 0 && B.p1 < 1, "p1 is a chance (X,Y count below 1)");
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
  // Lirien casting Mirri's stolen cards: Lirien is not Mirri
  resolveSkill(world, foe, "mirri.q", "stolen", [mirri]);
  resolveSkill(world, foe, "mirri.e", "stolen", [mirri]);
  assert.equal(world.state.rngSeed, seed, "no roll was made");
  assert.equal(handA(), a0);
  assert.equal(handB(), b0);
});
