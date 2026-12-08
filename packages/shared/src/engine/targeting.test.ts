import assert from "node:assert/strict";
import { test } from "node:test";
import { allPlugins } from "../content/index.ts";
import { kill, swapLanes } from "./combat.ts";
import { attack, chooseSummon, createGame, pass, playSkill } from "./game.ts";
import { createHost, loadPlugin, type HeroDef, type World } from "./host.ts";
import type { TargetSpec } from "./skill.ts";
import type { Side, Unit } from "./types.ts";

/**
 * Khoá theo tướng (owner 2026-12-05): a unit-target link keeps the units it locked when it was put on the chain, even after they
 * move (swap, pull, dodge); an area link names a place and is re-read at resolution.
 */

const hit = (id: string, kind: TargetSpec["kind"]) => ({
  id, slot: "Q" as const, name: id, speed: "normal" as const, cost: 0, target: { kind } as TargetSpec,
  resolve: (ctx: { targets: Unit[]; deal: (t: Unit, n: number, type: "true") => number }) => { for (const t of ctx.targets) ctx.deal(t, 40, "true"); },
});

const lockA: HeroDef = {
  id: "lock-a", name: "Lock A", role: "mage", damageType: "magic",
  stats: { maxHp: 400, ad: 50, ap: 0, armor: 30, mr: 30 },
  skills: { Q: hit("lock.opposite", "opposite"), E: hit("lock.one", "oneEnemy"), R: hit("lock.area", "oppositeAndAdjacent") },
};
const lockB: HeroDef = {
  id: "lock-b", name: "Lock B", role: "mage", damageType: "magic",
  stats: { maxHp: 400, ad: 50, ap: 0, armor: 30, mr: 30 },
  skills: {
    Q: hit("lock.b.q", "oneEnemy"),
    // A Quick swap with a chosen ally: the move a dodge or a pull would make mid-chain.
    E: { id: "lock.swap", slot: "E", name: "Swap", speed: "quick", cost: 0, target: { kind: "oneAlly" },
      resolve: (ctx) => { const ally = ctx.targets[0]; if (ally && ally !== ctx.caster) swapLanes(ctx.world, ctx.caster, ally); } },
    R: hit("lock.b.r", "oneEnemy"),
  },
};

const setup = (): { world: World; ua: Unit; ub: Unit; other: Unit } => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  loadPlugin(host, { id: "lock-tests", heroes: [lockA, lockB] });
  const world = createGame(host, { seed: 7, rosters: { A: ["lock-a"], B: ["lock-b"] }, sharedAttacks: 100 });
  chooseSummon(world, "A", { heroId: "lock-a", lane: 2 });
  chooseSummon(world, "B", { heroId: "lock-b", lane: 2 });
  const [ua, ub] = world.state.units as [Unit, Unit];
  const other: Unit = {
    uid: `t-${world.state.nextId++}`, heroId: "lock-b", side: "B", lane: 4, role: "mage", damageType: "magic", base: { ...lockB.stats },
    hp: lockB.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
  world.state.units.push(other);
  return { world, ua, ub, other };
};

const card = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `c-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
  return cid;
};

/** B answers the open link with a Quick swap of `mover` and `with`, then both sides pass so the chain resolves. */
const swapAndResolve = (world: World, mover: Unit, partner: Unit): void => {
  playSkill(world, "B", card(world, "B", "lock.swap", "lock-b"), mover.uid, [partner.uid]);
  pass(world, "A");
  pass(world, "B");
};

for (const [skillId, chooses] of [["lock.opposite", false], ["lock.one", true]] as const) {
  test(`${skillId}: the unit locked at cast is still hit after a swap moves it, in its new lane`, () => {
    const { world, ua, ub, other } = setup();
    playSkill(world, "A", card(world, "A", skillId, "lock-a"), ua.uid, chooses ? [ub.uid] : []);
    assert.deepEqual(world.state.chain[0]?.targetUids, [ub.uid], "the link stores the unit it locked");
    swapAndResolve(world, ub, other);
    assert.deepEqual([ub.lane, other.lane], [4, 2]);
    assert.equal(ub.base.maxHp - ub.hp, 40);
    assert.equal(other.hp, other.base.maxHp, "the hero now standing opposite is not hit");
  });
}

test("opposite: a locked unit that dies before resolution drops out; the hero now opposite is not hit instead", () => {
  const { world, ua, ub, other } = setup();
  playSkill(world, "A", card(world, "A", "lock.opposite", "lock-a"), ua.uid);
  swapLanes(world, ub, other);
  kill(world, ub, null);
  pass(world, "B");
  pass(world, "A");
  assert.equal(other.hp, other.base.maxHp);
});

test("a basic attack keeps its declared target after a swap", () => {
  const { world, ua, ub, other } = setup();
  const cid = world.state.players.A.hand.find((c) => c.kind === "attack")?.cid;
  assert.ok(cid);
  attack(world, "A", ua.uid, ub.uid, cid);
  swapAndResolve(world, ub, other);
  assert.ok(ub.hp < ub.base.maxHp);
  assert.equal(other.hp, other.base.maxHp);
});

test("an area skill (oppositeAndAdjacent) re-reads the board at resolution: it names a place, not a unit", () => {
  const { world, ua, ub, other } = setup();
  playSkill(world, "A", card(world, "A", "lock.area", "lock-a"), ua.uid);
  swapAndResolve(world, ub, other);
  assert.equal(ub.hp, ub.base.maxHp, "moved out of the area: missed");
  assert.equal(other.base.maxHp - other.hp, 40, "moved into the area: hit");
});
