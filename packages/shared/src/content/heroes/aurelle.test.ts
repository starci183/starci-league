import assert from "node:assert/strict";
import { test } from "node:test";
import { legalActions } from "../../bot/legal-moves.ts";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, emit, kill } from "../../engine/combat.ts";
import { chooseSummon, createGame, discardCards, endTurn as endTurnRaw, heroAction, pass, playSkill, chooseDraw } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { LUMEN, study } from "./aurelle.ts";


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

const B = BALANCE.aurelle;
/** Valbrand's MR: every magic hit on him is × 100 / (100 + 30). */
const VALBRAND_MR = BALANCE.valbrand.stats.mr;
const magicOn = (amount: number): number => Math.round((amount * 100) / (100 + VALBRAND_MR));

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

const giveSkill = (world: World, side: Side, skillId: string, heroId: string): string => {
  const cid = `test-${world.state.nextId++}`;
  world.state.players[side].hand.push({ cid, kind: "skill", skillId, heroId });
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

/** Passes until the chain has resolved. */
const resolveAll = (world: World): void => {
  while (world.state.chain.length > 0) pass(world, world.state.priority ?? world.state.turn);
};

/** Ends the active side's turn, discarding down to the hand limit when the End Phase asks for it. */
const nextTurn = (world: World): void => {
  const side = world.state.turn;
  endTurn(world, side);
  const pending = world.state.pendingDiscard;
  if (!pending) return;
  const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
  discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
};

test("Lumen Study: every p1 mana her side spends gives Aurelle p2 AP for good; leftover kept, enemy spending ignored", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const mirri = addUnit(world, "A", "mirri", 1);
  // An ally's spending counts: Mirri's Q pays 15 mana from the shared pool = 3 steps.
  playSkill(world, "A", giveSkill(world, "A", "mirri.q", "mirri"), mirri.uid, [valbrand.uid]);
  resolveAll(world);
  const steps = Math.floor(BALANCE.mirri.q0 / B.p1);
  assert.equal(aurelle.base.ap, steps * B.p2);
  assert.equal(aurelle.stacks[LUMEN], steps * B.p2, "the mark shows the AP learnt");
  // Leftover: 7 mana is 1 step and 2 kept; 3 more makes the next step.
  study(aurelle, 7);
  assert.equal(aurelle.base.ap, (steps + 1) * B.p2);
  study(aurelle, 3);
  assert.equal(aurelle.base.ap, (steps + 2) * B.p2);
  // The enemy side paying mana teaches her nothing.
  emit(world, { type: "manaSpent", side: "B", amount: 50 });
  assert.equal(aurelle.base.ap, (steps + 2) * B.p2);
  // Permanent ("vĩnh viễn"): dying keeps every point.
  kill(world, aurelle, valbrand);
  assert.equal(aurelle.base.ap, (steps + 2) * B.p2);
  assert.equal(aurelle.stacks[LUMEN], (steps + 2) * B.p2);
});

test("Q Light Bind is Quick at any time: an answer in the opponent's turn to a link that does not target her", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const mirri = addUnit(world, "A", "mirri", 1);
  nextTurn(world);
  assert.equal(world.state.turn, "B");
  // Valbrand's R aims at Mirri, not at Aurelle; Aurelle still answers with Light Bind on Valbrand.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.r", "valbrand"), valbrand.uid, [mirri.uid]);
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "aurelle.q", "aurelle"), aurelle.uid, [valbrand.uid]);
  // The q0 she just paid is study too: the bolt already reads that AP.
  const ap = aurelle.base.ap;
  assert.equal(ap, Math.floor(B.q0 / B.p1) * B.p2);
  resolveAll(world);
  // (50 + 0.5 × 6) = 53 magic vs 30 MR → 40.8 → 41. No shield any more.
  assert.equal(before - valbrand.hp, magicOn(B.q1 + B.q2 * ap));
  assert.equal(aurelle.shield, 0);
});

test("Q stays weaker than E; E Lucent Orb is plain damage that never stuns", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  aurelle.base.ap = 200;
  let before = valbrand.hp;
  resolveSkill(world, aurelle, "aurelle.q", "own", [valbrand]);
  const q = before - valbrand.hp;
  before = valbrand.hp;
  resolveSkill(world, aurelle, "aurelle.e", "own", [valbrand]);
  const e = before - valbrand.hp;
  assert.equal(e, magicOn(B.e1 + B.e2 * 200));
  assert.ok(q < e);
  assert.ok(!valbrand.statuses.some((s) => s.id === "stun"));
});

test("Sunbeam: no R card in her deck; a cardless button for r0 mana, 1 per turn, in her side's Main Phase", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const player = world.state.players.A;
  const all = [...player.deck, ...player.hand];
  assert.equal(all.filter((c) => c.kind === "skill" && c.skillId === "aurelle.r").length, 0);
  // The deck holds no skill cards at all (owner, 2026-12-02).
  assert.equal(player.deck.filter((c) => c.kind === "skill").length, 0);
  // Not enough mana: refused, and no card is left behind.
  player.mana = B.r0 - 1;
  const hand = player.hand.length;
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", [valbrand.uid]), /Thiếu mana/);
  assert.equal(player.hand.length, hand);
  assert.deepEqual(world.host.heroes.get("aurelle")?.actions?.[0]?.options?.(world, aurelle), []);
  player.mana = 200;
  assert.deepEqual(world.host.heroes.get("aurelle")?.actions?.[0]?.options?.(world, aurelle), [[valbrand.uid]]);
  // The bot sees the button.
  assert.ok(legalActions(world, "A").some((a) => a.type === "heroAction" && a.actionId === "sunbeam"));
  const before = valbrand.hp;
  heroAction(world, "A", aurelle.uid, "sunbeam", [valbrand.uid]);
  assert.equal(player.mana, 200 - B.r0);
  assert.equal(player.hand.length, hand, "the temporary card was played, nothing stays in hand or graveyard");
  assert.ok(!player.grave.some((c) => c.kind === "skill" && c.skillId === "aurelle.r"));
  // The 120 mana is study too, before the beam resolves: 24 steps = 48 AP.
  const ap = (B.r0 / B.p1) * B.p2;
  assert.equal(aurelle.base.ap, ap);
  assert.equal(world.state.chain.length, 1, "it goes on the chain: the opponent may answer");
  resolveAll(world);
  // (300 + 0.9 × 48) = 343.2 magic vs 30 MR → 264.
  assert.equal(before - valbrand.hp, magicOn(B.r2 + B.r3 * ap));
  // Once per turn.
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", [valbrand.uid]), /đã dùng Sunbeam/);
  // Not in the opponent's turn; again in her side's next turn.
  nextTurn(world);
  assert.throws(() => heroAction(world, "B", aurelle.uid, "sunbeam", [valbrand.uid]), /không hành động|lượt/);
  while (world.state.turn !== "A" || world.state.phase !== "main") {
    if (world.state.phase === "summon") {
      for (const side of ["A", "B"] as const) if (world.state.players[side].pendingSummon === undefined) chooseSummon(world, side, null);
    } else nextTurn(world);
  }
  player.mana = 200;
  heroAction(world, "A", aurelle.uid, "sunbeam", [valbrand.uid]);
  resolveAll(world);
});

test("Sunbeam: refused when silenced or on a target that is not a pickable enemy", () => {
  const { world, ua: aurelle } = duel("aurelle", "valbrand");
  world.state.players.A.mana = 200;
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", [aurelle.uid]), /chọn 1 tướng địch/);
  applyStatus(world, aurelle, "silence", 1);
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", []), /khống chế/);
  assert.equal(world.state.players.A.mana, 200);
});

test("cardless R: Aurelle never gets an R card as a mage's temporary card nor from the Draw Phase skill choice", () => {
  const { world } = duel("aurelle", "valbrand");
  let temps = 0;
  let drawn = 0;
  for (let i = 0; i < 40 && !world.state.winner; i++) {
    const side = world.state.turn;
    endTurnRaw(world, side);
    const pending = world.state.pendingDiscard;
    if (pending) discardCards(world, side, world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp)).slice(0, pending.count).map((c) => c.cid));
    if (world.state.step === "draw") {
      const turn = world.state.turn;
      chooseDraw(world, turn, turn === "A" ? { kind: "skill", heroId: "aurelle" } : { kind: "deck" });
      if (turn === "A") drawn++;
    }
    const hand = world.state.players.A.hand;
    assert.ok(!hand.some((c) => c.kind === "skill" && c.skillId === "aurelle.r"));
    temps += hand.filter((c) => c.kind === "skill" && c.temp).length;
  }
  assert.ok(temps > 0, "she still gets her Q and E temporary cards");
  assert.ok(drawn > 10, "the skill choice was taken many times");
});
