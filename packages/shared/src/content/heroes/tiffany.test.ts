import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveSkill } from "../../engine/cast.ts";
import { chooseSummon, createGame, endTurn as endTurnRaw, chooseDraw, discardCards } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { FANS, STREAK } from "./tiffany.ts";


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

const B = BALANCE.tiffany;
const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};
const duel = (a: string, b: string): { world: World; ua: Unit; ub: Unit } => {
  const world = createGame(contentHost(), { seed: 7, rosters: { A: [a], B: [b] } });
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
  return unit;
};

test("Fan Love: p1 of Tiffany's damage heals her lowest-HP ally", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  const hurt = addUnit(world, "A", "mordrek", 1);
  hurt.hp = 100;
  const before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.e", "own", []);
  const dealt = before - valbrand.hp;
  assert.equal(hurt.hp, 100 + Math.round(dealt * B.p1));
});

test("Encore Note bounces to another enemy for q3; Q stays weaker than E per target", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  const other = addUnit(world, "B", "mirri", 1);
  const [v, m] = [valbrand.hp, other.hp];
  resolveSkill(world, tiffany, "tiffany.q", "own", [valbrand]);
  assert.ok(v - valbrand.hp > 0 && m - other.hp > 0, "both enemies hit");
  assert.ok(B.q1 < B.e1 && B.q2 <= B.e2, "Q weaker than E");
});

test("Fans: every other living hero gives p2 at the start of her turn, no cap; R grows by r3 per Fan point", () => {
  const { world, ua: tiffany, ub: valbrand } = duel("tiffany", "valbrand");
  addUnit(world, "B", "mirri", 1);
  endTurn(world, "A");
  endTurn(world, "B");
  endTurn(world, "B");
  assert.ok((tiffany.stacks[FANS] ?? 0) >= 2 * B.p2, "two other heroes cheered in her Standby Phase");
  tiffany.stacks[FANS] = 100;
  const before = valbrand.hp;
  resolveSkill(world, tiffany, "tiffany.r", "own", []);
  assert.equal(before - valbrand.hp, Math.round(((B.r1 + B.r3 * 100) * 100) / (100 + valbrand.base.mr)));
});

test("Fans grow with time: the n-th turn of her alive streak adds n × p4 more, and death resets the streak", () => {
  const { world, ua: tiffany } = duel("tiffany", "valbrand");
  tiffany.stacks[FANS] = 0;
  tiffany.stacks[STREAK] = 3;
  world.state.turn = "A";
  for (const hooks of [world.host.heroes.get("tiffany")?.passive]) hooks?.onEvent?.(world, tiffany, { type: "standby", side: "A" });
  // 1 other hero (Valbrand) × p2 + streak 4 × p4.
  assert.equal(tiffany.stacks[FANS], 1 * B.p2 + 4 * B.p4);
  world.host.heroes.get("tiffany")?.passive?.onDeath?.(world, tiffany);
  assert.equal(tiffany.stacks[STREAK], 0);
});
