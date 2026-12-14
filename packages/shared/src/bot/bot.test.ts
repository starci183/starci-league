import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { createGame } from "../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../engine/host.ts";
import type { Side } from "../engine/types.ts";
import { actingSides, applyAction, canAct, chooseAction, cloneWorld, legalActions, playTurn, type Action, type BotLevel } from "./index.ts";

/** A host with every content plugin loaded. */
const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** A small seeded generator for the test's own picks (rosters), separate from the game's seed. */
const lcg = (seed: number): (() => number) => {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
};

/** A game with random five-hero rosters drawn from every loaded hero. */
const randomGame = (host: PluginHost, seed: number): World => {
  const random = lcg(seed);
  const heroes = [...host.heroes.keys()];
  const roster = (): string[] => {
    const pool = [...heroes];
    const picked: string[] = [];
    while (picked.length < 5) picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0] as string);
    return picked;
  };
  return createGame(host, { seed, rosters: { A: roster(), B: roster() } });
};

/** Plays a game to its end, each side at its level. Returns the winner (null at the move cap) and the moves played. */
const playGame = (world: World, levels: Record<Side, BotLevel>, cap = 4000): { winner: Side | null; moves: Action[] } => {
  const moves: Action[] = [];
  while (!world.state.winner && moves.length < cap) {
    const sides = actingSides(world);
    assert.ok(sides.length > 0, "someone may always act until the game is over");
    for (const side of sides) {
      const action = chooseAction(world, side, levels[side]);
      assert.ok(action, `${side} may act, so the bot finds an action`);
      applyAction(world, side, action);
      moves.push(action);
    }
  }
  return { winner: world.state.winner, moves };
};

test("legal actions: the summon step lists every hero in the open lane, and the main phase only the acting side", () => {
  const host = contentHost();
  const world = randomGame(host, 11);
  const summons = legalActions(world, "A");
  // Round 1 opens the middle lane only; skipping is illegal with nobody on the board.
  assert.equal(summons.length, 5);
  assert.ok(summons.every((a) => a.type === "summon" && a.lane === 2));
  applyAction(world, "A", summons[0] as Action);
  assert.deepEqual(legalActions(world, "A"), [], "a side that has chosen waits");
  applyAction(world, "B", legalActions(world, "B")[0] as Action);
  while (world.state.priority && world.state.chain.at(-1)?.attack?.cardless) applyAction(world, world.state.priority, { type: "pass" });
  assert.equal(world.state.phase, "main");
  assert.equal(canAct(world, "A"), true);
  assert.deepEqual(legalActions(world, "B"), [], "not B's turn");
  const main = legalActions(world, "A");
  assert.ok(main.some((a) => a.type === "endTurn"));
  // Every listed action is accepted by the engine.
  for (const action of main) applyAction(cloneWorld(world), "A", action);
});

test("on an open chain the side with priority may pass or answer with Quick skills only", () => {
  const host = contentHost();
  const world = randomGame(host, 12);
  for (let i = 0; i < 400 && !world.state.winner; i++) {
    const side = actingSides(world)[0] as Side;
    if (world.state.chain.length > 0) {
      const actions = legalActions(world, side);
      assert.ok(actions.some((a) => a.type === "pass"));
      assert.ok(actions.every((a) => a.type === "pass" || a.type === "skill"));
      for (const a of actions) {
        if (a.type !== "skill") continue;
        const card = world.state.players[side].hand.find((c) => c.cid === a.cardId);
        assert.ok(card?.kind === "skill" && host.skills.get(card.skillId)?.speed === "quick");
      }
    }
    for (const s of actingSides(world)) applyAction(world, s, chooseAction(world, s, "normal") as Action);
  }
});

test("chooseAction never changes the world it reads, and is deterministic for a state", () => {
  const host = contentHost();
  const world = randomGame(host, 13);
  for (let i = 0; i < 60 && !world.state.winner; i++) {
    for (const side of actingSides(world)) {
      const before = JSON.stringify(world.state);
      const action = chooseAction(world, side, "hard");
      assert.equal(JSON.stringify(world.state), before);
      assert.deepEqual(chooseAction(world, side, "hard"), action);
      applyAction(world, side, action as Action);
    }
  }
});

test("playTurn acts until the side no longer may act", () => {
  const host = contentHost();
  const world = randomGame(host, 14);
  playTurn(world, "A");
  playTurn(world, "B");
  assert.equal(world.state.phase, "main");
  const turn = world.state.turn;
  const played = playTurn(world, turn);
  assert.ok(played.length > 0);
  assert.equal(canAct(world, turn), false);
});

test("bot vs bot: normal games over several seeds with random rosters end with a winner and never throw", () => {
  const host = contentHost();
  for (const seed of [101, 202, 303, 404, 505]) {
    const { winner, moves } = playGame(randomGame(host, seed), { A: "normal", B: "normal" });
    assert.ok(winner, `seed ${seed} ended within the move cap (${moves.length} moves)`);
  }
});

test("bot vs bot: easy and hard games end with a winner too", () => {
  const host = contentHost();
  assert.ok(playGame(randomGame(host, 606), { A: "easy", B: "easy" }).winner);
  assert.ok(playGame(randomGame(host, 707), { A: "hard", B: "hard" }).winner);
});

test("hard beats easy most of the time, on both sides of the board", () => {
  const host = contentHost();
  let hardWins = 0;
  const games = 8;
  for (let i = 0; i < games; i++) {
    const hardSide: Side = i % 2 === 0 ? "A" : "B";
    const levels: Record<Side, BotLevel> = hardSide === "A" ? { A: "hard", B: "easy" } : { A: "easy", B: "hard" };
    if (playGame(randomGame(host, 900 + i), levels).winner === hardSide) hardWins++;
  }
  assert.ok(hardWins >= games - 2, `hard won ${hardWins} of ${games}`);
});
