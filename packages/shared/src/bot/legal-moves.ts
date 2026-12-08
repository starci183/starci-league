import { freeLanes, recipeResult, RuleError, SPELL_PICKS, spellCandidates, summonable } from "../engine/game.ts";
import { RULES } from "../engine/rules.ts";
import type { World } from "../engine/host.ts";
import { isTempCard, otherSide, type Card, type GameState, type Side } from "../engine/types.ts";
import { applyAction, canAct, type Action } from "./action.ts";

/** A legal action together with the world it leads to (a clone; the chain it opened is still open). */
export type Expanded = { action: Action; after: World };

/** Options of the enumeration. */
export type ExpandOptions = {
  /** Seed written into every clone before the action runs, so a simulation does not foresee the real dice. */
  seed?: number;
};

/**
 * A copy of the world to try an action on. The host is shared (content is read-only); the state is deep-cloned without
 * its log, which the engine only appends to and which grows with the game.
 */
export const cloneWorld = (world: World, seed?: number): World => {
  const state: GameState = structuredClone({ ...world.state, log: [] });
  if (seed !== undefined) state.rngSeed = seed;
  return { host: world.host, state };
};

/**
 * Tries an action on a clone. Returns the clone after the action, or null when the engine refused it with a `RuleError`.
 * Any other error is a bug in the engine or in content and is thrown on, so it is never hidden as an illegal move.
 */
export const tryAction = (world: World, side: Side, action: Action, seed?: number): World | null => {
  const clone = cloneWorld(world, seed);
  try {
    applyAction(clone, side, action);
    return clone;
  } catch (error) {
    if (error instanceof RuleError) return null;
    throw error;
  }
};

/** Every subset of `items` of exactly `size` elements, in order. */
const subsets = <T>(items: T[], size: number): T[][] => {
  if (size === 0) return [[]];
  if (items.length < size) return [];
  const [head, ...rest] = items as [T, ...T[]];
  return [...subsets(rest, size - 1).map((s) => [head, ...s]), ...subsets(rest, size)];
};

/** A key that is equal for two cards that play the same way (same skill, caster and flags), so each is tried once. */
const playKey = (card: Card): string => JSON.stringify({ ...card, cid: "" });

/** One card of each kind of play in a hand, filtered by kind. */
const distinct = (hand: Card[], keep: (card: Card) => boolean): Card[] => {
  const seen = new Set<string>();
  return hand.filter((card) => {
    if (!keep(card)) return false;
    const key = playKey(card);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** The spend amounts tried for a `spend` skill: its minimum, a middle step and its maximum. */
const spendSteps = (spend: { min: number; max: number; step: number }): number[] => {
  const steps = Math.max(0, Math.floor((spend.max - spend.min) / spend.step));
  return [...new Set([spend.min, spend.min + Math.floor(steps / 2) * spend.step, spend.min + steps * spend.step])];
};

/**
 * Candidate moves for a side, before the engine has checked them. They come only from the state and the generic parts of
 * content (a skill's `TargetSpec` and `spend`, a hero's list of action ids), never from a hero id.
 */
const candidates = (world: World, side: Side): { action: Action; expand?: (base: Action) => Action[] }[] => {
  const { state, host } = world;
  const list: { action: Action; expand?: (base: Action) => Action[] }[] = [];
  if (state.phase === "summon") {
    for (const heroId of summonable(world, side)) for (const lane of freeLanes(world, side)) list.push({ action: { type: "summon", heroId, lane } });
    list.push({ action: { type: "skipSummon" } });
    return list;
  }
  const player = state.players[side];
  // The End-Phase discard is the only move while it waits: the least useful lasting cards go (a skill of a hero not on
  // the board first, then gold, basic attacks, item parts, spells, skills of heroes on the board, finished items).
  if (state.pendingDiscard) {
    if (state.pendingDiscard.side !== side) return list;
    const rank = (c: (typeof player.hand)[number]): number => {
      if (c.kind === "skill") return state.units.some((u) => u.side === side && u.heroId === c.heroId && !u.token) ? 5 : 0;
      if (c.kind === "attack") return 2;
      if (c.kind === "item") return host.items.get(c.itemId)?.component ? 3 : 6;
      return 4;
    };
    const lasting = player.hand.filter((c) => !isTempCard(c)).sort((x, y) => rank(x) - rank(y));
    list.push({ action: { type: "discard", cardIds: lasting.slice(0, state.pendingDiscard.count).map((c) => c.cid) } });
    return list;
  }
  // The Draw Phase waits for the side's draw choice: it is the only move then (a skill card for each own living hero, or
  // the deck).
  if (state.step === "draw") {
    if (state.turn !== side || state.chain.length > 0) return list;
    list.push({ action: { type: "chooseDraw", choice: { kind: "deck" } } });
    for (const unit of state.units) {
      if (unit.side !== side || unit.token || unit.respawnRound !== null) continue;
      // A hero with its own draw rule (Cinderclaw's Shell) offers one choice per option, best first; none = the normal roll.
      const picks = host.heroes.get(unit.heroId)?.drawPick?.options(world, unit) ?? [];
      if (picks.length === 0) list.push({ action: { type: "chooseDraw", choice: { kind: "skill", heroId: unit.heroId } } });
      for (const pick of picks) list.push({ action: { type: "chooseDraw", choice: { kind: "skill", heroId: unit.heroId, pick } } });
    }
    return list;
  }
  // A Standby that waits for a choice (Pyrra's gun, a Standby trigger) can be ended; any Main move ends it too.
  if (state.step === "standby" && state.turn === side && state.chain.length === 0) list.push({ action: { type: "endStandby" } });
  // Every living unit of each side, whatever kind it is: the engine refuses the ones a move may not use.
  const living = state.units.filter((u) => u.respawnRound === null);
  const allies = living.filter((u) => u.side === side);
  const enemies = living.filter((u) => u.side === otherSide(side));
  const chainOpen = state.chain.length > 0;

  for (const card of distinct(player.hand, (c) => c.kind === "skill")) {
    if (card.kind !== "skill") continue;
    const skill = host.skills.get(card.skillId);
    // On an open chain only Quick skills may answer: skip the rest without a clone.
    if (!skill || (chainOpen && skill.speed !== "quick")) continue;
    const spec = skill.target;
    for (const caster of allies.filter((u) => u.heroId === card.heroId)) {
      const targetSets: string[][] =
        spec.kind === "oneEnemy"
          ? enemies.map((u) => [u.uid])
          : spec.kind === "oneAlly"
            ? allies.map((u) => [u.uid])
            : spec.kind === "upToEnemies"
              ? subsets(enemies.map((u) => u.uid), Math.min(spec.count, enemies.length))
              : [[]];
      const spends = skill.spend ? spendSteps(skill.spend) : [undefined];
      targetSets.forEach((targetUids, index) => {
        for (const spend of spends) {
          const action: Action = { type: "skill", cardId: card.cid, casterUid: caster.uid, targetUids, innerTargetUids: [], ...(spend === undefined ? {} : { spend }) };
          // Inner targets (a skill cast through this one) are tried as each single enemy, only for skills whose own target is
          // picked by the engine (self, opposite, all): the engine cannot tell which skills read them, and a copy skill picks its
          // source that way, so its inner targets are the one choice left. Trying them everywhere would multiply the tries.
          const automatic = spec.kind === "self" || spec.kind === "opposite" || spec.kind === "oppositeAndAdjacent" || spec.kind === "allEnemies" || spec.kind === "allAllies";
          const expand =
            index === 0 && automatic
              ? (base: Action): Action[] => (base.type === "skill" ? enemies.map((u) => ({ ...base, innerTargetUids: [u.uid] })) : [])
              : undefined;
          list.push({ action, expand });
        }
      });
    }
  }

  // Spells: every choice of as many candidates as the spell's target kind takes (normal spells only on an empty chain).
  for (const card of distinct(player.hand, (c) => c.kind === "spell")) {
    if (card.kind !== "spell") continue;
    const spell = host.spells.get(card.spellId);
    if (!spell || (chainOpen && spell.speed !== "quick")) continue;
    const picks = SPELL_PICKS[spell.target];
    const candidates = spellCandidates(world, side, spell.target).map((u) => u.uid);
    const choices = picks === 0 ? [[]] : subsets(candidates, picks);
    for (const targetUids of choices) list.push({ action: { type: "spell", cardId: card.cid, targetUids } });
  }

  // Items, on the side's own turn with no chain: wear an item card on a hero with a free slot, or combine two components
  // that make a finished item (no gold needed).
  if (!chainOpen) {
    for (const card of distinct(player.hand, (c) => c.kind === "item")) {
      for (const unit of allies) {
        if (!unit.token && (unit.items?.length ?? 0) < RULES.itemSlots) list.push({ action: { type: "equip", cardId: card.cid, unitUid: unit.uid } });
      }
    }
    const parts = player.hand.filter((c) => c.kind === "item");
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const [a, b] = [parts[i], parts[j]];
        if (a?.kind === "item" && b?.kind === "item" && recipeResult(host, a.itemId, b.itemId)) {
          list.push({ action: { type: "combine", cardIds: [a.cid, b.cid] } });
        }
      }
    }
  }

  if (!chainOpen) {
    // A temporary attack card (the marksman's) first: it vanishes anyway.
    const attackCard = player.hand.find((c) => c.kind === "attack" && c.temp) ?? player.hand.find((c) => c.kind === "attack");
    for (const attacker of allies) {
      for (const target of enemies) {
        if (attackCard) list.push({ action: { type: "attack", attackerUid: attacker.uid, targetUid: target.uid, cardId: attackCard.cid } });
        if (attacker.role === "fighter" && !attacker.cardlessUsed) list.push({ action: { type: "attack", attackerUid: attacker.uid, targetUid: target.uid, cardId: null } });
      }
    }
    // Hero actions: those without HeroAction.options get the shapes that can be built from the state: none, one unit,
    // one hand card, and a hand skill card with a graveyard skill card.
    const handSkills = distinct(player.hand, (c) => c.kind === "skill");
    const graveSkills = distinct(player.grave, (c) => c.kind === "skill");
    const argSets: string[][] = [
      [],
      ...living.map((u) => [u.uid]),
      ...distinct(player.hand, () => true).map((c) => [c.cid]),
      ...handSkills.flatMap((h) => graveSkills.map((g) => [h.cid, g.cid])),
    ];
    for (const unit of allies) {
      for (const heroAction of host.heroes.get(unit.heroId)?.actions ?? []) {
        // An action that lists its own argument choices (HeroAction.options) is tried with exactly those; the others with
        // the generic shapes above.
        const choices = heroAction.options ? heroAction.options(world, unit) : argSets;
        for (const args of choices) list.push({ action: { type: "heroAction", unitUid: unit.uid, actionId: heroAction.id, args } });
      }
    }
    if (state.turn === side) list.push({ action: { type: "endTurn" } });
  } else {
    list.push({ action: { type: "pass" } });
  }
  return list;
};

/**
 * Every legal action of a side now, each with the world it leads to. Each candidate is run on a clone of the state and
 * kept only when the engine accepts it, so the bot needs no knowledge of any hero. Empty when the side may not act.
 */
export const expandActions = (world: World, side: Side, opts: ExpandOptions = {}): Expanded[] => {
  if (!canAct(world, side)) return [];
  const out: Expanded[] = [];
  const seenStates = new Set<string>();
  for (const { action, expand } of candidates(world, side)) {
    const after = tryAction(world, side, action, opts.seed);
    if (!after) continue;
    // Hero actions with arguments their hero ignores lead to the same state: keep the first of them only.
    if (action.type === "heroAction") {
      const key = JSON.stringify(after.state);
      if (seenStates.has(key)) continue;
      seenStates.add(key);
    }
    out.push({ action, after });
    for (const variant of expand?.(action) ?? []) {
      const next = tryAction(world, side, variant, opts.seed);
      if (next) out.push({ action: variant, after: next });
    }
  }
  return out;
};

/** Every legal action of a side now (empty when the side may not act). */
export const legalActions = (world: World, side: Side): Action[] => expandActions(world, side).map((e) => e.action);
