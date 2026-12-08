// Board test scenarios (dev only, owner 2026-12-07 "check the 5 remaining parts"): a playable local match against the bot whose
// board is arranged so every layer of the match screen shows at once, without waiting for autoplay luck. Opened with
// `?scenario=stress` in the preview URL or `__app.scenario("stress")` in the console.
//
// No rule is bent: the units are placed on the board the way the VFX gallery places them (net/scenario-match.ts unitOf), then
// every effect comes from the engine itself, through the same legal actions a player has (skills, spells, items, attacks,
// endTurn, the Draw Phase choice). Only one thing is an engine call instead of a play, a public engine function:
//   - the 4th slot-mark group on one cell (`placeSlotMark` with no source, the engine's "independent hit" form), because one
//     Sylvaren can only make three source groups (passive, Q, R) and the "+N" chip needs four;
import { STARTER_DECKS } from "../shared/content/starter-decks";
import { applyAction, legalActions, type Action } from "../shared/bot/index";
import { placeSlotMark } from "../shared/engine/combat";
import { getHero, RULES, type DeckCard, type Side, type Unit, type World } from "../shared/engine/index";
import type { Lane } from "../shared/index";
import { startLocalMatch, type LocalMatch } from "./local-match";

/** The board of the stress scenario: side A (the person, bottom row) and side B (the bot), lanes 0..4. */
const STRESS = {
  A: ["zephyra", "orrund", "valbrand", "malus", "aurelle"],
  B: ["ravessa", "pyrra", "sylvaren", "velvette", "clasp"],
} as const;

export const BOARD_SCENARIOS = ["stress", "chain"] as const;
export type BoardScenario = (typeof BOARD_SCENARIOS)[number];

const unitOf = (world: World, side: Side, heroId: string, lane: Lane): Unit => {
  const hero = getHero(world.host, heroId);
  return {
    uid: `${side}-${heroId}`, heroId, side, lane, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
    hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
  };
};

/** Plays on a world with no screen attached: each helper adds the card to the hand, finds the engine's legal action, applies it. */
const player = (world: World) => {
  const { state } = world;
  let n = 0;
  const unit = (side: Side, heroId: string): Unit => {
    const u = state.units.find((x) => x.side === side && x.heroId === heroId && !x.token);
    if (!u) throw new Error(`stress: no ${heroId} on side ${side}`);
    return u;
  };
  /** Resolves the open chain (both sides pass). */
  const settle = (): void => {
    for (let guard = 0; state.chain.length > 0 && guard < 16; guard++) applyAction(world, state.priority ?? state.turn, { type: "pass" });
  };
  const ready = (side: Side): void => {
    const p = state.players[side];
    p.mana = RULES.mana.max;
    p.actsThisTurn = 0;
  };
  const run = (side: Side, what: string, act: Action | undefined): boolean => {
    if (!act) {
      console.info(`[scenario] engine refused ${what}`);
      return false;
    }
    applyAction(world, side, act);
    settle();
    return true;
  };
  return {
    unit,
    settle,
    /** A hero's skill card, aimed at `target` when given. */
    cast: (side: Side, hero: string, key: "Q" | "E" | "R", target?: Unit): boolean => {
      ready(side);
      const skill = getHero(world.host, hero).skills[key];
      const cid = `stress-${n++}`;
      state.players[side].hand.push({ cid, kind: "skill", skillId: skill.id, heroId: hero });
      const all = legalActions(world, side).filter((a) => a.type === "skill" && a.cardId === cid);
      const act = all.find((a) => a.type === "skill" && (!target || a.targetUids.includes(target.uid))) ?? (target ? undefined : all[0]);
      const ok = run(side, `${hero} ${key}`, act);
      if (!ok) state.players[side].hand = state.players[side].hand.filter((c) => c.cid !== cid);
      return ok;
    },
    /** A basic attack with an attack card. */
    attack: (side: Side, hero: string, target: Unit): boolean => {
      ready(side);
      const cid = `stress-${n++}`;
      const attacker = unit(side, hero);
      state.players[side].hand.push({ cid, kind: "attack" });
      const act = legalActions(world, side).find((a) => a.type === "attack" && a.cardId === cid && a.attackerUid === attacker.uid && a.targetUid === target.uid);
      const ok = run(side, `${hero} attack`, act);
      if (!ok) state.players[side].hand = state.players[side].hand.filter((c) => c.cid !== cid);
      return ok;
    },
    /** A spell card, aimed at `target` when given. */
    spell: (side: Side, spellId: string, target?: Unit): boolean => {
      ready(side);
      const cid = `stress-${n++}`;
      state.players[side].hand.push({ cid, kind: "spell", spellId });
      const act = legalActions(world, side).find((a) => a.type === "spell" && a.cardId === cid && (!target || a.targetUids.includes(target.uid)));
      return run(side, `spell ${spellId}`, act);
    },
    equip: (side: Side, hero: string, itemId: string): boolean => {
      ready(side);
      const cid = `stress-${n++}`;
      const wearer = unit(side, hero);
      state.players[side].hand.push({ cid, kind: "item", itemId });
      return run(side, `${hero} wears ${itemId}`, legalActions(world, side).find((a) => a.type === "equip" && a.cardId === cid && a.unitUid === wearer.uid));
    },
  };
};

/**
 * The stress board (round 6, side A's Main Phase, empty chain):
 *   - B's turn first: Sylvaren marks Orrund's cell with his basic attack (passive), Q and R (R also marks lanes 2 and 3), one
 *     independent mark more (4 groups on one cell: "+N"); Trăng Máu on side A.
 *   - B ends its turn; A's Draw Phase (deck) and Standby run for real (Orrund's Mountain Core refreshes on the whole side).
 *   - A's turn: Thánh Địa (whole side), Thánh Quang (a Shield on every ally), Malus R (Cây Hộ Vệ token), Orrund Q
 *     (Núi Hút band on the 3 enemy cells in front of him), Valbrand wears 3 items (Tim Băng and Giáp Vai Nguyệt Thần bands),
 *     Aurelle wears 3 items, and Pyrra (B, lane 1) gets 5+ effects from four spells and Aurelle's Q.
 *   - Velvette (B) adds her passive aura over side A: side A's column holds 4 whole-side effects ("+N").
 */
const stress = (world: World): void => {
  const { state } = world;
  const p = player(world);
  state.openLanes = [0, 1, 2, 3, 4];
  state.units = [
    ...STRESS.A.map((h, i) => unitOf(world, "A", h, i as Lane)),
    ...STRESS.B.map((h, i) => unitOf(world, "B", h, i as Lane)),
  ];
  state.phase = "main";
  state.step = "main";
  state.pendingDiscard = null;
  state.round = 6;
  state.turn = "B";
  state.priority = null;
  for (const side of ["A", "B"] as const) {
    const pl = state.players[side];
    pl.hand = [];
    pl.mana = RULES.mana.max;
    pl.pendingSummon = undefined;
    pl.turnsTaken = 3;
  }
  // ---- B's turn
  // Orrund (a tank) draws Sylvaren's single-target shots, so every group lands on his cell (lane 1); R also marks lanes 2 and 3
  const orrund = p.unit("A", "orrund");
  const sylvaren = p.unit("B", "sylvaren");
  p.attack("B", "sylvaren", orrund);
  p.cast("B", "sylvaren", "Q", orrund);
  p.cast("B", "sylvaren", "R");
  placeSlotMark(world, sylvaren, orrund.lane, 40, "physical", "sylvaren.q");
  p.spell("B", "blood-moon");
  state.players.B.hand = [];
  applyAction(world, "B", { type: "endTurn" });
  // ---- A's turn: Draw Phase (deck), Standby, then Main
  for (let guard = 0; guard < 6 && (state.turn as Side) === "A" && (state.step as string) !== "main"; guard++) {
    const legal = legalActions(world, "A");
    const act = legal.find((a) => a.type === "chooseDraw" && a.choice.kind === "deck") ?? legal.find((a) => a.type === "endStandby") ?? legal[0];
    if (!act) break;
    applyAction(world, "A", act);
  }
  p.settle();
  p.spell("A", "sanctuary");
  p.spell("A", "holy-light");
  p.cast("A", "malus", "R");
  const pyrra = p.unit("B", "pyrra");
  p.cast("A", "orrund", "Q");
  for (const item of ["giap_warmog", "tim_bang", "khien_hu_vo"]) p.equip("A", "valbrand", item);
  for (const item of ["mu_rabadon", "quy_thu", "truong_truong_sinh"]) p.equip("A", "aurelle", item);
  // Pyrra: 4+ effects on one hero: four spells and Aurelle's Q, all aimed at her
  for (const spellId of ["frost", "blind", "ignite", "silence"]) p.spell("A", spellId, pyrra);
  p.cast("A", "aurelle", "Q", pyrra);
  // a playable hand for the shots: two skill cards and a spell, full mana
  state.players.A.hand = [
    { cid: "stress-h1", kind: "skill", skillId: getHero(world.host, "zephyra").skills.Q.id, heroId: "zephyra" },
    { cid: "stress-h2", kind: "skill", skillId: getHero(world.host, "valbrand").skills.E.id, heroId: "valbrand" },
    { cid: "stress-h3", kind: "spell", spellId: "holy-light" },
  ];
  state.players.A.mana = RULES.mana.max;
  state.players.A.actsThisTurn = 0;
};

/**
 * The stress board with an OPEN chain of two links waiting on the person (the chain panel, its answer timer, the arrows):
 * A plays Aurelle's Q (Xích Ánh Sáng) on Velvette, B answers with a Quick card of its own (the first legal one among its
 * heroes' Quick skills), then priority is A's. Every link is a legal action; nothing resolves.
 */
const chain = (world: World): void => {
  stress(world);
  const { state } = world;
  const at = (side: Side, heroId: string): Unit | undefined => state.units.find((u) => u.side === side && u.heroId === heroId && !u.token);
  const velvette = at("B", "velvette");
  state.players.A.mana = RULES.mana.max;
  const qCard = { cid: "chain-a1", kind: "skill" as const, skillId: getHero(world.host, "aurelle").skills.Q.id, heroId: "aurelle" };
  state.players.A.hand.push(qCard);
  const first = legalActions(world, "A").find((a) => a.type === "skill" && a.cardId === qCard.cid && (!velvette || a.targetUids.includes(velvette.uid)));
  if (!first) return void console.info("[scenario] chain: Aurelle Q refused");
  applyAction(world, "A", first);
  state.players.B.mana = RULES.mana.max;
  for (const hero of ["sylvaren", "velvette", "ravessa", "clasp", "pyrra"]) {
    for (const slot of ["E", "Q", "R"] as const) {
      const skill = getHero(world.host, hero).skills[slot];
      if (skill.speed !== "quick") continue;
      state.players.B.hand.push({ cid: `chain-b-${hero}-${slot}`, kind: "skill", skillId: skill.id, heroId: hero });
    }
  }
  if (state.priority === "B") {
    const answer = legalActions(world, "B").find((a) => a.type === "skill");
    if (answer) applyAction(world, "B", answer);
    else console.info("[scenario] chain: B has no legal Quick answer");
  }
  // the unused Quick cards leave B's hand again (they were only offered to find a legal answer)
  state.players.B.hand = state.players.B.hand.filter((c) => !c.cid.startsWith("chain-b-"));
};

const BUILD: Record<BoardScenario, (world: World) => void> = { stress, chain };

/** The seed of every board scenario's match. */
const SCENARIO_SEED = 20261207;

/** A local match against the bot on the scenario's board (its own Main Phase, empty chain). */
export const startBoardScenario = (name: BoardScenario): LocalMatch => {
  const rosters = { A: [...STRESS.A], B: [...STRESS.B] };
  const decks: Record<Side, DeckCard[]> = { A: STARTER_DECKS[0]?.cards ?? [], B: STARTER_DECKS[1]?.cards ?? [] };
  // A fixed seed: the deck shuffles, crits and dodges of the setup are the same on every load (owner 2026-12-07: "deterministic").
  const match = startLocalMatch({ kind: "bot", level: "normal" }, rosters, decks, SCENARIO_SEED);
  BUILD[name](match.world);
  return match;
};
