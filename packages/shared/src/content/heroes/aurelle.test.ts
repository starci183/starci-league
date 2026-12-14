import assert from "node:assert/strict";
import { passOpening } from "../../../test/opening.ts";
import { test } from "node:test";
import { legalActions } from "../../bot/legal-moves.ts";
import { resolveSkill } from "../../engine/cast.ts";
import { applyStatus, emit, kill } from "../../engine/combat.ts";
import { attack, chooseSummon, createGame, discardCards, drawSkillPile, endTurn as endTurnRaw, heroAction, pass, playSkill } from "../../engine/game.ts";
import { createHost, loadPlugin, type PluginHost, type World } from "../../engine/host.ts";
import { RULES } from "../../engine/rules.ts";
import type { Side, Unit } from "../../engine/types.ts";
import { BALANCE } from "../balance.ts";
import { allPlugins } from "../index.ts";
import { LUMEN, manaThisTurn, study } from "./aurelle.ts";


/**
 * Ends a side's turn (discarding its first lasting cards when the End Phase asks for it, hand limit 6). The next turn's
 * Draw Phase runs on its own (owner, 2026-12-10).
 */
const endTurn = (world: World, side: Side): void => {
  endTurnRaw(world, side);
  const pending = world.state.pendingDiscard;
  if (pending?.side === side) {
    const lasting = world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp));
    discardCards(world, side, lasting.slice(0, pending.count).map((c) => c.cid));
  }
  passOpening(world);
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

const addUnit = (world: World, side: Side, heroId: string, lane: 0 | 1 | 2 | 3 | 4): Unit => {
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

test("Q Xích Ánh Sáng is Quick at any time: an answer in the opponent's turn to a link that does not target her; it Roots", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const mirri = addUnit(world, "A", "mirri", 1);
  // Keep paired, occupied lanes: Valbrand faces Mirri, with another enemy opposite Aurelle.
  valbrand.lane = 1;
  addUnit(world, "B", "mirri", 2);
  nextTurn(world);
  assert.equal(world.state.turn, "B");
  // Valbrand's R aims at Mirri, not at Aurelle; Aurelle still answers with Xích Ánh Sáng on Valbrand.
  playSkill(world, "B", giveSkill(world, "B", "valbrand.r", "valbrand"), valbrand.uid, [mirri.uid]);
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "aurelle.q", "aurelle"), aurelle.uid, [valbrand.uid]);
  // The q0 she just paid is study too: the bolt already reads that AP.
  const ap = aurelle.base.ap;
  assert.equal(ap, Math.floor(B.q0 / B.p1) * B.p2);
  // Paid in the opponent's turn: study, but not M of her side's turn.
  assert.equal(world.state.players.A.manaSpentThisTurn, 0);
  resolveAll(world);
  assert.equal(before - valbrand.hp, magicOn(B.q1 + B.q2 * ap));
  // Root (Xích Chân) lands; a Root does not stop a skill link (Valbrand R still hit Mirri).
  assert.ok(valbrand.statuses.some((s) => s.id === "root"));
  assert.ok(mirri.hp < mirri.base.maxHp);
});

test("Root rule: Xích Ánh Sáng answering a basic attack makes the Rooted attacker's attack miss, and he cannot attack again", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  nextTurn(world);
  assert.equal(world.state.turn, "B");
  // Valbrand's cardless attack (fighter) on Aurelle, link 1; Aurelle answers with Q on Valbrand, link 2.
  world.state.players.B.hand.push({ cid: "test-basic", kind: "attack" });
  attack(world, "B", valbrand.uid, aurelle.uid, "test-basic");
  playSkill(world, "A", giveSkill(world, "A", "aurelle.q", "aurelle"), aurelle.uid, [valbrand.uid]);
  const hp = aurelle.hp;
  resolveAll(world);
  assert.equal(aurelle.hp, hp, "the Rooted attacker's link misses");
  assert.ok(world.state.log.some((l) => String(l).includes("Xích Chân")));
  const cid = `atk-${world.state.nextId++}`;
  world.state.players.B.hand.push({ cid, kind: "attack" });
  assert.throws(() => attack(world, "B", valbrand.uid, aurelle.uid, cid), /Xích Chân/);
});

test("Q recycled (Cinderclaw's Shell) deals its damage but never Roots", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  resolveSkill(world, aurelle, "aurelle.q", "recycled", [valbrand]);
  assert.ok(valbrand.hp < valbrand.base.maxHp);
  assert.ok(!valbrand.statuses.some((s) => s.id === "root"));
});

test("E Cầu Quang Minh adds e3 × M, every mana her side paid this turn (its own cost included); M resets at her next turn", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  const mirri = addUnit(world, "A", "mirri", 1);
  world.state.players.A.mana = 200;
  playSkill(world, "A", giveSkill(world, "A", "mirri.q", "mirri"), mirri.uid, [valbrand.uid]);
  resolveAll(world);
  assert.equal(manaThisTurn(world, aurelle), BALANCE.mirri.q0);
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "aurelle.e", "aurelle"), aurelle.uid, [valbrand.uid]);
  const m = BALANCE.mirri.q0 + B.e0;
  assert.equal(manaThisTurn(world, aurelle), m);
  const ap = aurelle.base.ap;
  resolveAll(world);
  assert.equal(before - valbrand.hp, magicOn(B.e1 + B.e3 * m + B.e2 * ap));
  // The opponent's turn and her next turn start from 0.
  nextTurn(world);
  assert.equal(world.state.players.B.manaSpentThisTurn, 0);
  world.state.players.A.manaSpentThisTurn = 99;
  while (world.state.turn !== "A") nextTurn(world);
  assert.equal(manaThisTurn(world, aurelle), 0, "reset at her side's turn start");
});

test("Q and E are equal in power: Q alone and E alone (M = its own cost) sit within 10% of each other at 0 AP", () => {
  const q = B.q1;
  const e = B.e1 + B.e3 * B.e0;
  assert.ok(Math.abs(q - e) / e <= 0.1, `Q ${q} vs E ${e}`);
});

test("Tia Nắng then Cầu Quang Minh: the button's r0 mana is M too, and its study lands before the beam", () => {
  const { world, ua: aurelle, ub: valbrand } = duel("aurelle", "valbrand");
  world.state.players.A.mana = 200;
  valbrand.base.maxHp = 2000;
  valbrand.hp = 2000;
  heroAction(world, "A", aurelle.uid, "sunbeam", [valbrand.uid]);
  resolveAll(world);
  const before = valbrand.hp;
  playSkill(world, "A", giveSkill(world, "A", "aurelle.e", "aurelle"), aurelle.uid, [valbrand.uid]);
  resolveAll(world);
  const m = B.r0 + B.e0;
  const ap = Math.floor(m / B.p1) * B.p2;
  assert.equal(aurelle.base.ap, ap);
  assert.equal(before - valbrand.hp, magicOn(B.e1 + B.e3 * m + B.e2 * ap));
});

test("Tia Nắng: no R card in her deck; a cardless button for r0 mana, 1 per turn, in her side's Main Phase", () => {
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
  // (r2 + r3 × 48) magic vs 30 MR.
  assert.equal(before - valbrand.hp, magicOn(B.r2 + B.r3 * ap));
  // Once per turn.
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", [valbrand.uid]), /đã dùng Tia Nắng/);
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

test("Tia Nắng: refused when silenced or on a target that is not a pickable enemy", () => {
  const { world, ua: aurelle } = duel("aurelle", "valbrand");
  world.state.players.A.mana = 200;
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", [aurelle.uid]), /chọn 1 tướng địch/);
  applyStatus(world, aurelle, "silence", 1);
  assert.throws(() => heroAction(world, "A", aurelle.uid, "sunbeam", []), /khống chế/);
  assert.equal(world.state.players.A.mana, 200);
});

test("cardless R: Aurelle never gets an R card as a mage's temporary card nor from the Draw Phase skill pile", () => {
  const { world } = duel("aurelle", "valbrand");
  let temps = 0;
  let drawn = 0;
  for (let i = 0; i < 40 && !world.state.winner; i++) {
    const side = world.state.turn;
    passOpening(world);
    endTurnRaw(world, side);
    const pending = world.state.pendingDiscard;
    if (pending) discardCards(world, side, world.state.players[side].hand.filter((c) => !(c.kind === "skill" && c.temp)).slice(0, pending.count).map((c) => c.cid));
    if (world.state.turn === "A") drawn++;
    const hand = world.state.players.A.hand;
    assert.ok(!hand.some((c) => c.kind === "skill" && c.skillId === "aurelle.r"));
    temps += hand.filter((c) => c.kind === "skill" && c.temp).length;
  }
  assert.ok(temps > 0, "she still gets her Q and E temporary cards");
  assert.ok(drawn > 10, "A drew many times");
  // The skill pile itself, many times: skill cards of Aurelle, never her R.
  const before = world.state.players.A.hand.length;
  const given = Array.from({ length: 200 }, () => drawSkillPile(world, "A")).filter((h) => h === "aurelle").length;
  assert.ok(given > 50, `${given} skill cards of Aurelle`);
  assert.ok(!world.state.players.A.hand.slice(before).some((c) => c.kind === "skill" && c.skillId === "aurelle.r"));
});
