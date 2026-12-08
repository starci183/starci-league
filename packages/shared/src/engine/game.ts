import type { Lane } from "../index.ts";
import { aliveOf, oppositeOf, pickTargets, resolveSkill } from "./cast.ts";
import { applyStatus, attackSpeedOf, dealDamage, detonateSlotMarks, emit, healUnit, hooksOf, isAlive, log, removeStatusWhere, removeToken, shieldUnit, statusFlag, tokenOf, withDamageAction } from "./combat.ts";
import type { DeckCard } from "./deck.ts";
import { getHero, getSkill, getSpell, getStatus, getTrigger, type HeroDef, type ItemDef, type PluginHost, type World } from "./host.ts";
import { addItemStats, critChanceOf, wearsAnyTarget } from "./items.ts";
import type { SpellDef, SpellTarget } from "./spell.ts";
import type { SkillModule } from "./skill.ts";
import { nextId, random, shuffle } from "./rng.ts";
import { RULES } from "./rules.ts";
import { isSingleTargetLink, randomOwnAlly } from "./retarget.ts";
import { isTempCard, otherSide, type Card, type ChainLink, type GameState, type Player, type Side, type Slot, type Unit } from "./types.ts";

/** A rule a player broke; the server turns it into a message for that player. */
export class RuleError extends Error {}

const fail = (message: string): never => {
  throw new RuleError(message);
};

/** Options of a new game: the seed, each side's five heroes in pick order, and each side's deck. */
export type GameSetup = {
  seed: number;
  rosters: Record<Side, string[]>;
  /**
   * Each side's deck (`DeckCard`s: spells and item components; see `validateDeck`), shuffled. No skill cards are added
   * (owner, 2026-12-02: the Draw Phase choice creates them). A side without one gets `sharedAttacks` basic-attack cards
   * instead: a filler deck for engine tests, never a real deck.
   */
  deck?: Partial<Record<Side, readonly DeckCard[]>>;
  /** Basic-attack cards of a side that has no `deck` (default 80; engine tests only). */
  sharedAttacks?: number;
};

/**
 * The slots of a hero that come as cards: every slot but one its `HeroDef.deckCopies` sets to 0 (Aurelle's R is a cardless
 * button). Only those are handed out by the Draw Phase choice, the mage's temporary card, the support's cards and items.
 */
export const cardSlots = (hero: HeroDef): Slot[] => (["Q", "E", "R"] as const).filter((s) => hero.deckCopies?.[s] !== 0);

/** Rolls a slot among a hero's card slots with the given odds (a cardless slot gives its share to the others); null if none. */
const rollSlot = (world: World, hero: HeroDef, odds: Record<Slot, number>): Slot | null => {
  const slots = cardSlots(hero);
  if (slots.length === 0) return null;
  const total = slots.reduce((sum, s) => sum + odds[s], 0);
  let roll = random(world.state) * total;
  return slots.find((s) => (roll -= odds[s]) < 0) ?? (slots[slots.length - 1] as Slot);
};

/** A new lasting skill card of a hero's slot. */
const newSkillCard = (world: World, hero: HeroDef, slot: Slot): Card => ({ cid: nextId(world.state, "c"), kind: "skill", skillId: hero.skills[slot].id, heroId: hero.id });

/**
 * Gives a side 1 new lasting skill card of a hero, its slot rolled with `RULES.skillDrawOdds` among the hero's card slots, as
 * the Draw Phase `skill` choice does (without its attack card). Content effects that hand out "1 lá chiêu" call it (Ravessa's
 * Fallen Blades). Returns the slot given, or null when the hero has no card slot.
 */
export const grantSkillCard = (world: World, side: Side, heroId: string): Slot | null => {
  const hero = getHero(world.host, heroId);
  const slot = rollSlot(world, hero, RULES.skillDrawOdds);
  if (slot) giveCard(world, world.state.players[side], newSkillCard(world, hero, slot));
  return slot;
};

/** A deck card as a game card with its own id (only the fields of its kind are copied). */
const deckCardToCard = (state: GameState, card: DeckCard): Card => {
  const cid = nextId(state, "c");
  return card.kind === "spell" ? { cid, kind: "spell", spellId: card.spellId } : { cid, kind: "item", itemId: card.itemId };
};

const handCount = (player: Player): number => player.hand.filter((c) => !isTempCard(c)).length;

/**
 * Puts a card in a hand. Nothing burns any more (owner, 2026-11-30): a hand above RULES.handLimit discards down to it in the
 * End Phase (`discardCards`).
 */
const giveCard = (_world: World, player: Player, card: Card): void => {
  player.hand.push(card);
};

/** Draws one card; a side that must draw from an empty deck loses. */
const draw = (world: World, side: Side): void => {
  const player = world.state.players[side];
  const card = player.deck.shift();
  if (!card) {
    world.state.winner = otherSide(side);
    world.state.phase = "over";
    log(world, `${side} cạn bài và thua`);
    return;
  }
  giveCard(world, player, card);
};

/** Creates a game on a plugin host: builds and shuffles both decks (no skill cards), deals the opening hands, starts round 1. */
export const createGame = (host: PluginHost, setup: GameSetup): World => {
  const blankPlayer = (side: Side): Player => ({
    side,
    roster: setup.rosters[side],
    deck: [],
    hand: [],
    grave: [],
    livesLost: 0,
    mana: RULES.mana.start,
    turnsTaken: 0,
    actsThisTurn: 0,
    manaSpentThisTurn: 0,
    pendingSummon: undefined,
  });
  const state: GameState = {
    round: 0,
    turn: "A",
    phase: "summon",
    step: null,
    pendingDiscard: null,
    openLanes: [],
    players: { A: blankPlayer("A"), B: blankPlayer("B") },
    units: [],
    chain: [],
    priority: null,
    passes: 0,
    rngSeed: setup.seed,
    nextId: 1,
    log: [],
    winner: null,
  };
  const world: World = { host, state };
  for (const side of ["A", "B"] as const) {
    const player = state.players[side];
    // Every drafted hero must be known to the host (an unknown id throws now, not at its summon).
    for (const heroId of player.roster) getHero(host, heroId);
    const deck = setup.deck?.[side];
    if (deck) for (const card of deck) player.deck.push(deckCardToCard(state, card));
    else for (let i = 0; i < (setup.sharedAttacks ?? 80); i++) player.deck.push({ cid: nextId(state, "c"), kind: "attack" });
    shuffle(state, player.deck);
    for (let i = 0; i < RULES.startHand; i++) draw(world, side);
  }
  startRound(world);
  return world;
};

/** The side that opens a round: A on odd rounds, B on even rounds, so neither always goes first. */
export const firstSide = (round: number): Side => (round % 2 === 1 ? "A" : "B");

/**
 * Starts a round: respawns units whose wait is over; in a summon round (RULES.summonRounds) it opens the next lane and asks
 * both sides to summon, in any other round it goes straight to the card play.
 */
const startRound = (world: World): void => {
  const { state } = world;
  state.round++;
  // Only summon rounds open a lane and ask for a summon (RULES.summonRounds); the others go straight to the card play.
  const summonIndex = (RULES.summonRounds as readonly number[]).indexOf(state.round);
  const lane = summonIndex >= 0 ? RULES.laneOrder[summonIndex] : undefined;
  if (lane !== undefined && !state.openLanes.includes(lane)) state.openLanes.push(lane);
  for (const unit of state.units) {
    if (unit.respawnRound !== null && unit.respawnRound <= state.round) {
      unit.respawnRound = null;
      unit.hp = unit.base.maxHp;
      log(world, `${unit.heroId} hồi sinh ở đường ${unit.lane}`);
    }
  }
  state.phase = "summon";
  state.step = null;
  for (const side of ["A", "B"] as const) {
    const player = state.players[side];
    player.pendingSummon = summonIndex < 0 || summonable(world, side).length === 0 ? null : undefined;
  }
  revealIfReady(world);
};

/** Heroes a side may still summon (picked but never summoned). */
export const summonable = (world: World, side: Side): string[] => {
  const onBoard = new Set(world.state.units.filter((u) => u.side === side).map((u) => u.heroId));
  return world.state.players[side].roster.filter((id) => !onBoard.has(id));
};

/** Open lanes where a side has no unit, alive or dead (a dead unit keeps its lane). */
export const freeLanes = (world: World, side: Side): Lane[] =>
  world.state.openLanes.filter((lane) => !world.state.units.some((u) => u.side === side && u.lane === lane));

/**
 * A side's hidden summon for this round: a hero and a lane, or null to skip. A side with no living unit must summon.
 * When both sides have chosen, the choices are revealed and placed together.
 */
export const chooseSummon = (world: World, side: Side, choice: { heroId: string; lane: Lane } | null): void => {
  const { state } = world;
  if (state.phase !== "summon") fail("Không phải bước gọi tướng");
  const player = state.players[side];
  if (player.pendingSummon !== undefined) fail("Đã chọn tướng cho vòng này");
  if (choice === null) {
    if (aliveOf(world, side).length === 0 && summonable(world, side).length > 0) fail("Chưa có tướng trên sân: phải gọi ít nhất 1");
  } else {
    if (!summonable(world, side).includes(choice.heroId)) fail("Tướng này không gọi được");
    if (!freeLanes(world, side).includes(choice.lane)) fail("Đường này chưa mở hoặc đã có tướng");
  }
  player.pendingSummon = choice;
  revealIfReady(world);
};

const revealIfReady = (world: World): void => {
  const { state } = world;
  if (state.players.A.pendingSummon === undefined || state.players.B.pendingSummon === undefined) return;
  for (const side of ["A", "B"] as const) {
    const choice = state.players[side].pendingSummon;
    if (choice) placeUnit(world, side, choice.heroId, choice.lane);
  }
  state.phase = "main";
  startTurn(world, firstSide(state.round));
};

const placeUnit = (world: World, side: Side, heroId: string, lane: Lane): void => {
  const hero = getHero(world.host, heroId);
  const unit: Unit = {
    uid: nextId(world.state, "u"),
    heroId,
    side,
    lane,
    role: hero.role,
    damageType: hero.damageType,
    base: { ...hero.stats },
    hp: hero.stats.maxHp,
    shield: 0,
    statuses: [],
    stacks: {},
    respawnRound: null,
    cardlessUsed: false,
  };
  world.state.units.push(unit);
  log(world, `${side} gọi ${heroId} vào đường ${lane}`);
  if (unit.role === "support") supportCards(world, side, heroId);
  emit(world, { type: "summoned", unit });
};

/**
 * Support privilege (law V2, owner's version): a support summoned for the first time (a respawn is no summon) brings 1 Q and
 * 1 E card of its own into the hand, created (the deck holds no skill cards), and with `RULES.supportRChance` also 1 R card
 * (owner, 2026-12-02). Cardless slots are skipped (no roll for a cardless R).
 */
const supportCards = (world: World, side: Side, heroId: string): void => {
  const player = world.state.players[side];
  const hero = getHero(world.host, heroId);
  const slots = cardSlots(hero);
  const given = (["Q", "E"] as const).filter((s) => slots.includes(s)) as Slot[];
  if (slots.includes("R") && random(world.state) < RULES.supportRChance) given.push("R");
  for (const slot of given) giveCard(world, player, newSkillCard(world, hero, slot));
  log(world, `${heroId} (Trợ thủ) mang ${given.map((s) => `1 lá ${s}`).join(", ")} lên tay`);
};

/**
 * Starts a side's turn in its Draw Phase. On the side's first turn there is no draw and the turn goes on at once; on every
 * other turn the Draw Phase waits (`step` "draw") for the side's `chooseDraw` (owner, 2026-12-02), then `finishDraw` goes on.
 */
const startTurn = (world: World, side: Side): void => {
  const { state } = world;
  state.turn = side;
  state.step = "draw";
  const player = state.players[side];
  for (const unit of state.units) {
    if (unit.side !== side) continue;
    unit.cardlessUsed = false;
    // A tank's pull ("câu chiêu", owner 2026-12-02) is once per turn, counted from its own side's turn start.
    delete unit.pullUsed;
  }
  player.actsThisTurn = 0;
  player.manaSpentThisTurn = 0;
  if (player.turnsTaken > 0) return;
  finishDraw(world, side);
};

/**
 * The Draw Phase choice of a side (owner, 2026-12-02, see `RULES.deckDraw`): a skill card and an attack for a hero, or 2 cards.
 * `pick` is for a hero with `HeroDef.drawPick` (Cinderclaw's Scrap Shell): one of its `options` (a graveyard card id); absent =
 * its first (best) option.
 */
export type DrawChoice = { kind: "deck" } | { kind: "skill"; heroId: string; pick?: string };

/**
 * The side's Draw Phase choice, every turn except its first (owner, 2026-12-02, replacing "draw 1 per turn"):
 * `{ kind: "skill", heroId }` gives 1 lasting skill card of that own living hero on the board, its slot rolled with
 * `RULES.skillDrawOdds` (among its card slots), plus 1 lasting basic-attack card, both created (a hero with `drawPick` and
 * options takes `take(pick)` in place of the rolled skill card: Cinderclaw's Shell); `{ kind: "deck" }` draws
 * `RULES.deckDraw` cards (an empty deck loses, as before). Then the turn goes on (`finishDraw`).
 */
export const chooseDraw = (world: World, side: Side, choice: DrawChoice): void => {
  const { state } = world;
  if (state.phase !== "main" || state.turn !== side) fail("Chưa tới lượt của bạn");
  if (state.step !== "draw") fail("Không phải Draw Phase của bạn");
  const player = state.players[side];
  if (choice?.kind === "skill") {
    const heroes = state.units.filter((u) => !u.token && u.heroId === choice.heroId);
    const unit = heroes.find((u) => u.side === side);
    if (!unit) fail(heroes.length > 0 ? "Tướng này không phải của bạn" : "Tướng này không có trên sân");
    if (!unit) return;
    if (!isAlive(unit)) fail("Tướng đang chờ hồi sinh");
    const hero = getHero(world.host, unit.heroId);
    // A hero with its own draw rule (Cinderclaw takes a graveyard Q/E as a Shell) uses it while it has options; an empty list
    // (nothing to take) falls back to the normal roll. A `pick` that is not an option now is refused.
    const picks = hero.drawPick?.options(world, unit) ?? [];
    if (choice.pick !== undefined && !picks.includes(choice.pick)) fail("Không chọn được lá này");
    if (hero.drawPick && picks.length > 0) {
      hero.drawPick.take(world, unit, choice.pick ?? (picks[0] as string));
    } else {
      const slot = rollSlot(world, hero, RULES.skillDrawOdds) ?? fail("Tướng này không có lá chiêu");
      giveCard(world, player, newSkillCard(world, hero, slot));
    }
    giveCard(world, player, { cid: nextId(state, "c"), kind: "attack" });
    log(world, `${side} rút 1 lá chiêu của ${unit.heroId} và 1 lá Đánh thường`);
  } else if (choice?.kind === "deck") {
    drawCards(world, side, RULES.deckDraw);
    if (state.winner) return;
    log(world, `${side} rút ${RULES.deckDraw} lá từ bộ bài`);
  } else fail("Chọn rút chiêu cho một tướng hoặc rút bài");
  finishDraw(world, side);
};

/**
 * The rest of the Draw Phase: mana regeneration of the shared pool (not on the side's first turn; no reward cards), a
 * temporary skill card for each living mage (free, at `RULES.mageTempPower`), a temporary attack card for each living marksman
 * (owner, 2026-12-02), then the engine's `turnStart` bookkeeping. Standby Phase: the `standby` event,
 * where every "Trong Standby Phase của bạn" effect resolves or puts its trigger on the chain; then the Main Phase when
 * nothing in the Standby is pending (`settleStandby`).
 */
const finishDraw = (world: World, side: Side): void => {
  const { state } = world;
  const player = state.players[side];
  if (player.turnsTaken > 0) player.mana = Math.min(RULES.mana.max, player.mana + RULES.mana.regen);
  for (const unit of aliveOf(world, side)) {
    if (unit.role !== "mage") continue;
    const hero = getHero(world.host, unit.heroId);
    const slot = rollSlot(world, hero, RULES.mageTempOdds);
    if (!slot) continue;
    // A mage's temporary card: never counts for the hand limit, never discarded, vanishes at the end of the opponent's next turn.
    // Owner, 2026-12-02: it costs RULES.mageTempCost mana and its amounts are scaled to RULES.mageTempPower.
    player.hand.push({
      ...newSkillCard(world, hero, slot),
      temp: true,
      tempUntil: otherSide(side),
      fixedCost: RULES.mageTempCost,
      power: RULES.mageTempPower,
    } as Card);
  }
  // Each living marksman gives its side a temporary basic-attack card, any hero may play it (owner, 2026-12-02).
  for (const unit of aliveOf(world, side)) {
    if (unit.role !== "marksman") continue;
    for (let i = 0; i < RULES.marksmanTempAttack; i++) player.hand.push({ cid: nextId(state, "c"), kind: "attack", temp: true, tempUntil: otherSide(side) });
  }
  player.turnsTaken++;
  emit(world, { type: "turnStart", side });
  if (state.winner) return;
  state.step = "standby";
  // Slot marks of this side (Sylvaren's arrows) detonate first, off the chain: they chose no target, the slot decides.
  detonateSlotMarks(world, side);
  if (state.winner) return;
  emit(world, { type: "standby", side });
  settleStandby(world);
};

/** Whether a side has a Standby choice left: a living hero free to act with a `step: "standby"` action (Pyrra's gun). */
const standbyChoice = (world: World, side: Side): boolean =>
  aliveOf(world, side).some(
    (u) => !statusFlag(world, u, "blocksActions") && (getHero(world.host, u.heroId).actions ?? []).some((a) => a.step === "standby"),
  );

/**
 * Ends the Standby Phase by itself when nothing in it is pending: no open chain (a Standby trigger waiting for answers) and
 * no Standby choice of the side. Otherwise the turn stays in Standby until the chain resolves, then until the side makes a
 * Main-Phase move or calls `endStandby`.
 */
const settleStandby = (world: World): void => {
  const { state } = world;
  if (state.phase !== "main" || state.step !== "standby" || state.chain.length > 0 || state.winner) return;
  if (!standbyChoice(world, state.turn)) state.step = "main";
};

/** A side ends its own Standby Phase (after Pyrra's gun choice, say) and enters its Main Phase. */
export const endStandby = (world: World, side: Side): void => {
  const { state } = world;
  if (state.phase !== "main" || state.turn !== side || state.step !== "standby") fail("Không phải Standby Phase của bạn");
  if (state.chain.length > 0) fail("Chuỗi chưa giải quyết xong");
  state.step = "main";
};

/**
 * The checks of a Main-Phase move of the side on an empty chain (a normal card, an attack, an item, a Main hero action, the end
 * of the turn): its own turn, in its Standby or Main Phase. `enterMain` then makes it the Main Phase: a Main-Phase move taken
 * from the Standby ends the Standby first. It is called only once the move has passed every check, so a refused move changes
 * nothing.
 */
const mainMove = (world: World, side: Side): void => {
  const { state } = world;
  if (state.phase !== "main" || state.turn !== side) fail("Chưa tới lượt của bạn");
  if (state.pendingDiscard) fail(discardMessage(state.pendingDiscard.count));
  if (state.chain.length > 0) fail("Chuỗi chưa giải quyết xong");
  if (state.step !== "standby" && state.step !== "main") fail("Không phải Main Phase của bạn");
};
const enterMain = (world: World): void => {
  if (world.state.step === "standby") world.state.step = "main";
};

const findUnit = (world: World, uid: string): Unit => world.state.units.find((u) => u.uid === uid) ?? fail("Không có tướng này");

/**
 * Whether a side may add a link now: the active side on an empty chain (a Quick card in its Standby or Main Phase, a normal
 * card or an attack in its Main Phase: from the Standby it ends the Standby, see `enterMain`), or the side holding priority on
 * an open chain with a Quick card, in any step and on either side's turn.
 */
const mayAct = (world: World, side: Side, quick: boolean): void => {
  const { state } = world;
  if (state.phase !== "main") fail("Không phải bước đánh bài");
  if (state.chain.length === 0) {
    if (quick) {
      if (state.turn !== side) fail("Chưa tới lượt của bạn");
      if (state.step !== "standby" && state.step !== "main") fail("Không phải Main Phase của bạn");
    } else mainMove(world, side);
  } else {
    if (state.priority !== side) fail("Chưa tới quyền phản ứng của bạn");
    if (!quick) fail("Chỉ chiêu Quick mới nối được chuỗi");
  }
};

const pushLink = (world: World, link: ChainLink): void => {
  if (world.state.chain.length > 0) link.answers = world.state.chain.length - 1;
  world.state.chain.push(link);
  world.state.priority = otherSide(link.side);
  world.state.passes = 0;
  emit(world, { type: "chainLinkAdded", link, length: world.state.chain.length });
};

/** A skill's mana cost for this caster now; null when the skill cannot be played (a computed cost found no valid use). */
export const skillCost = (world: World, skill: SkillModule, caster: Unit, targets: Unit[] = []): number | null =>
  typeof skill.cost === "number" ? skill.cost : skill.cost(world, caster, targets);

/** Plays a skill card from the hand: checks speed, caster, statuses and mana, pays, and adds the link to the chain. */
export const playSkill = (
  world: World,
  side: Side,
  cardId: string,
  casterUid: string,
  targetUids: string[] = [],
  innerTargetUids: string[] = [],
  spend?: number,
): void => {
  const player = world.state.players[side];
  const card = player.hand.find((c) => c.cid === cardId) ?? fail("Không có lá này trên tay");
  if (card.kind !== "skill") fail("Đây không phải lá chiêu");
  if (card.kind !== "skill") return;
  const skill = getSkill(world.host, card.skillId);
  mayAct(world, side, skill.speed === "quick");
  const caster = findUnit(world, casterUid);
  if (caster.side !== side || caster.heroId !== card.heroId) fail("Lá này không thuộc tướng đó");
  if (!isAlive(caster)) fail("Tướng đang chờ hồi sinh");
  if (statusFlag(world, caster, "blocksActions")) fail("Tướng đang bị khống chế");
  if (statusFlag(world, caster, "blocksSkills")) fail("Tướng đang bị Câm Lặng");
  const chosen = targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u);
  const cost = skillCost(world, skill, caster, pickTargets(world, caster, skill.target, chosen.filter(isAlive), skill.targetsTokens));
  if (cost === null) fail(`${skill.name} chưa dùng được lúc này`);
  let spent = 0;
  if (skill.spend) {
    const { min, max, step } = skill.spend;
    spent = spend ?? min;
    if (spent < min || spent > max || (spent - min) % step !== 0) fail(`Chọn chi từ ${min} đến ${max} mana, mỗi bước ${step}`);
  }
  // The tank's pull ("câu chiêu"): chosen after every check, so a refused play uses no pull.
  const puller = cost === null ? null : tankPuller(world, side, skill, caster, chosen);
  if (cost !== null) {
    // A fixed-cost card (the mage's temporary card) pays that instead of the skill's cost and spend; null above still refused it.
    const paid = card.fixedCost !== undefined ? card.fixedCost : Math.max(0, cost + spent - (card.discount ?? 0));
    if (player.mana < paid) fail(`Thiếu mana (cần ${paid}, còn ${player.mana})`);
    player.mana -= paid;
    if (world.state.turn === side) player.manaSpentThisTurn += paid;
    if (paid > 0) emit(world, { type: "manaSpent", side, amount: paid });
  }
  player.hand = player.hand.filter((c) => c !== card);
  // Temporary cards and Shells vanish after use; every other skill card goes to the graveyard.
  if (!card.temp && !card.shell && !card.stolen) player.grave.push(card);
  const origin = card.shell ? "recycled" : card.stolen ? "stolen" : "own";
  if (world.state.turn === side) player.actsThisTurn++;
  if (skill.speed !== "quick") enterMain(world);
  // Khoá theo tướng (owner 2026-12-05): an "opposite" skill locks the hero opposite the caster now; it keeps that unit even if a
  // swap, pull or dodge moves it before the link resolves. Other unit kinds already carry their chosen units.
  let finalTargets = skill.target.kind === "opposite" ? pickTargets(world, caster, skill.target, [], skill.targetsTokens).map((u) => u.uid) : targetUids;
  if (puller) {
    puller.pullUsed = true;
    finalTargets = [puller.uid];
  }
  pushLink(world, {
    side,
    casterUid,
    skillId: skill.id,
    origin,
    targetUids: finalTargets,
    ...frontOf(world, caster),
    innerTargetUids,
    spent,
    cardCid: card.cid,
    ...(card.power !== undefined && card.power !== 1 ? { amp: card.power } : {}),
  });
  log(world, `${side}: ${caster.heroId} dùng ${skill.name}`);
  // The pull is told after the cast it answers (the log reads cause, then effect).
  if (puller) log(world, `${getHero(world.host, puller.heroId).name} câu chiêu ${skill.name} về mình`);
};

/** The `frontUid` of a link `caster` puts on the chain now: the enemy hero opposite it (none for a token or an empty lane). */
const frontOf = (world: World, caster: Unit): { frontUid?: string } => {
  const front = oppositeOf(world, caster);
  return front ? { frontUid: front.uid } : {};
};

/**
 * The tank that pulls a skill being played ("câu chiêu", owner 2026-12-02, `RULES.tankPull`): for an enemy single-target skill
 * (`oneEnemy`; not area skills, spells or basic attacks) aimed at a hero of the tank's side in a lane next to the tank's, a
 * living tank of that side that has not pulled this turn and that the skill could pick itself (not untargetable, no other
 * taunting unit). Checked when the card is played, so the chain shows the tank as the target. null when none pulls.
 */
const tankPuller = (world: World, side: Side, skill: SkillModule, caster: Unit, chosen: Unit[]): Unit | null => {
  if (!RULES.tankPull || skill.target.kind !== "oneEnemy") return null;
  const [target] = pickTargets(world, caster, skill.target, chosen.filter(isAlive), skill.targetsTokens);
  if (!target || target.token || target.side === side) return null;
  return (
    aliveOf(world, target.side).find(
      (u) =>
        u.role === "tank" &&
        u !== target &&
        !u.pullUsed &&
        Math.abs(u.lane - target.lane) === 1 &&
        pickTargets(world, caster, skill.target, [u], skill.targetsTokens)[0] === u,
    ) ?? null
  );
};

/** Draws `count` cards for a side (spells that draw: Sacrifice, Foresight). Losing on an empty deck applies as usual. */
export const drawCards = (world: World, side: Side, count: number): void => {
  for (let i = 0; i < count && !world.state.winner; i++) draw(world, side);
};

/**
 * The units a spell's target kind allows for a side now, before the player's choice. Enemy heroes exclude stealthed
 * ones and are reduced to the taunting ones when there are any.
 */
export const spellCandidates = (world: World, side: Side, target: SpellTarget): Unit[] => {
  const foe = otherSide(side);
  const allies = aliveOf(world, side);
  const visible = aliveOf(world, foe).filter((u) => !statusFlag(world, u, "untargetable"));
  const taunting = visible.filter((u) => statusFlag(world, u, "taunts"));
  const enemies = taunting.length > 0 ? taunting : visible;
  switch (target) {
    case "oneAlly":
    case "twoAllies":
    case "allAllies":
      return allies;
    case "oneEnemy":
    case "twoEnemies":
      return enemies;
    case "allEnemies":
      return aliveOf(world, foe);
    case "deadAlly":
      return world.state.units.filter((u) => u.side === side && !u.token && u.respawnRound !== null);
    case "enemyToken": {
      const token = tokenOf(world, foe);
      return token ? [token] : [];
    }
    case "ownToken": {
      const token = tokenOf(world, side);
      return token ? [token] : [];
    }
    case "none":
      return [];
  }
  return [];
};

/** How many targets a spell's target kind takes from the player's choice (0: chosen by the engine). */
export const SPELL_PICKS: Record<SpellTarget, number> = {
  none: 0,
  oneAlly: 1,
  twoAllies: 2,
  oneEnemy: 1,
  twoEnemies: 2,
  allAllies: 0,
  allEnemies: 0,
  deadAlly: 1,
  enemyToken: 1,
  ownToken: 1,
};

/** A spell's targets from the player's choice: checked against the candidates, distinct, exactly as many as it takes. */
const spellTargets = (world: World, side: Side, spell: SpellDef, targetUids: string[]): Unit[] => {
  const candidates = spellCandidates(world, side, spell.target);
  const picks = SPELL_PICKS[spell.target];
  if (picks === 0) return spell.target === "none" ? [] : candidates;
  const chosen = [...new Set(targetUids)].map((uid) => candidates.find((u) => u.uid === uid)).filter((u): u is Unit => !!u);
  if (chosen.length !== picks) fail(picks === 1 ? "Chọn 1 mục tiêu hợp lệ" : `Chọn ${picks} mục tiêu hợp lệ`);
  return chosen;
};

/** A spell's mana cost for a side now; null when it has no valid use (a Quick answer with nothing to answer). */
export const spellCost = (world: World, spell: SpellDef, side: Side, targets: Unit[] = []): number | null =>
  typeof spell.cost === "number" ? spell.cost : spell.cost(world, side, targets);

/**
 * Plays a spell card from the hand (art/spells/BRIEF.md): a normal spell on the side's own turn with an empty chain, a Quick
 * spell also as an answer on an open chain. It pays from the side's mana pool and goes on the chain like a skill.
 */
export const playSpell = (world: World, side: Side, cardId: string, targetUids: string[] = []): void => {
  const player = world.state.players[side];
  const card = player.hand.find((c) => c.cid === cardId) ?? fail("Không có lá này trên tay");
  if (card.kind !== "spell") return fail("Đây không phải lá phép");
  const spell = getSpell(world.host, card.spellId);
  mayAct(world, side, spell.speed === "quick");
  const targets = spellTargets(world, side, spell, targetUids);
  const cost = spellCost(world, spell, side, targets);
  if (cost === null) return fail(`${spell.name} chưa dùng được lúc này`);
  if (player.mana < cost) fail(`Thiếu mana (cần ${cost}, còn ${player.mana})`);
  player.mana -= cost;
  if (world.state.turn === side) player.manaSpentThisTurn += cost;
  if (cost > 0) emit(world, { type: "manaSpent", side, amount: cost });
  player.hand = player.hand.filter((c) => c !== card);
  player.grave.push(card);
  if (world.state.turn === side) player.actsThisTurn++;
  if (spell.speed !== "quick") enterMain(world);
  pushLink(world, { side, casterUid: "", skillId: spell.id, origin: "own", targetUids: targets.map((u) => u.uid), spell: true, cardCid: card.cid });
  log(world, `${side}: dùng phép ${spell.name}`);
};

/** Resolves a spell link: rebuilds its targets (alive ones, or dead ones for a revive) and runs the spell module. */
const resolveSpell = (world: World, link: ChainLink): void => {
  const spell = getSpell(world.host, link.skillId);
  const revive = spell.target === "deadAlly";
  const targets = link.targetUids
    .map((uid) => world.state.units.find((u) => u.uid === uid))
    .filter((u): u is Unit => !!u && (revive ? u.respawnRound !== null : isAlive(u)));
  const answered = link.answers === undefined ? null : (world.state.chain[link.answers] ?? null);
  spell.resolve({
    world,
    side: link.side,
    spellId: spell.id,
    targets,
    answered,
    deal: (target, amount, type) => dealDamage(world, null, target, amount, type, spell.id),
    heal: (target, amount) => healUnit(world, null, target, amount),
    shield: (target, amount, kind) => shieldUnit(world, null, target, amount, kind),
    status: (target, id, turns) => applyStatus(world, target, id, turns, undefined, spell.id),
    log: (text) => log(world, text),
  });
  emit(world, { type: "spellResolved", side: link.side, spellId: spell.id, targets });
};

/**
 * Puts a triggered effect on the chain (see `TriggerDef`): `carrier`'s effect `triggerId`, aimed at `targets` (chosen now,
 * re-checked when it resolves). Content calls it from a hook, typically on the `standby` event; the opponent of the carrier
 * gets priority and may answer with a Quick card. Nothing is put on the chain without a target.
 */
export const activateTrigger = (world: World, carrier: Unit, triggerId: string, targets: Unit[]): void => {
  const trigger = getTrigger(world.host, triggerId);
  if (targets.length === 0 || world.state.winner) return;
  pushLink(world, { side: carrier.side, casterUid: carrier.uid, skillId: trigger.id, origin: "own", targetUids: targets.map((u) => u.uid), trigger: true });
  log(world, `${carrier.side}: ${carrier.heroId} kích hoạt ${trigger.name}`);
};

/** Resolves a trigger link: fizzles when its carrier is gone, else runs the trigger on its re-checked targets. */
const resolveTrigger = (world: World, link: ChainLink, carrier: Unit | undefined, targets: Unit[]): void => {
  const trigger = getTrigger(world.host, link.skillId);
  if (!carrier || !isAlive(carrier)) {
    log(world, `${trigger.name} bị hụt: nguồn không còn trên sân`);
    return;
  }
  const scale = link.mod?.damageScale ?? 1;
  let dealt = 0;
  trigger.resolve({
    world,
    carrier,
    targets,
    link,
    deal: (target, amount, type) => {
      const lost = dealDamage(world, carrier, target, amount * scale, type, trigger.skillId ?? null);
      if (target.side !== carrier.side) dealt += lost;
      return lost;
    },
    status: (target, id, turns) => applyStatus(world, target, id, turns, carrier.uid, trigger.skillId),
    log: (text) => log(world, text),
  });
  reflectBack(world, link, carrier, dealt);
};

/** Runs a hero action (see `HeroAction`) after the checks every action shares. */
export const heroAction = (world: World, side: Side, unitUid: string, actionId: string, args: string[] = []): void => {
  const { state } = world;
  mainMove(world, side);
  const unit = findUnit(world, unitUid);
  if (unit.side !== side || !isAlive(unit)) fail("Tướng này không hành động được");
  if (statusFlag(world, unit, "blocksActions")) fail("Tướng đang bị khống chế");
  const action = getHero(world.host, unit.heroId).actions?.find((a) => a.id === actionId) ?? fail("Tướng này không có hành động đó");
  if (action.step === "standby") {
    if (state.step !== "standby") fail(`${action.name}: chỉ dùng trong Standby Phase của bạn`);
    action.run(world, unit, args);
    return;
  }
  // A Main-Phase action taken from the Standby ends the Standby, unless the action refuses (then nothing changed).
  const before = state.step;
  enterMain(world);
  try {
    action.run(world, unit, args);
  } catch (error) {
    state.step = before;
    throw error;
  }
};

/** The finished item two components make (`ItemDef.recipe`, order free), or null. */
export const recipeResult = (host: PluginHost, a: string, b: string): ItemDef | null => {
  for (const item of host.items.values()) {
    const r = item.recipe;
    if (r && ((r[0] === a && r[1] === b) || (r[0] === b && r[1] === a))) return item;
  }
  return null;
};

/**
 * Combines items: 2 component item cards in the hand become 1 finished item card in the hand (owner, 2026-11-30: no gold card
 * any more, "ghép đồ k cần vàng"), not worn
 * yet. In the side's own main phase with no open chain; it is no play (Standby stays). Returns the new card.
 */
export const combineItems = (world: World, side: Side, cardA: string, cardB: string): Card => {
  const { state } = world;
  mainMove(world, side);
  const player = state.players[side];
  const find = (cid: string) => player.hand.find((c) => c.cid === cid) ?? fail("Không có lá này trên tay");
  const [a, b] = [find(cardA), find(cardB)];
  if (a === b) fail("Cần 2 lá Đồ khác nhau");
  if (a.kind !== "item" || b.kind !== "item") fail("Cần 2 lá mảnh Đồ");
  if (a.kind !== "item" || b.kind !== "item") return fail("Cần 2 lá mảnh Đồ");
  const result = recipeResult(world.host, a.itemId, b.itemId) ?? fail("Hai mảnh này không ghép được");
  enterMain(world);
  player.hand = player.hand.filter((c) => c !== a && c !== b);
  const card: Card = { cid: nextId(state, "c"), kind: "item", itemId: result.id };
  giveCard(world, player, card);
  log(world, `${side} ghép ${result.name}`);
  return card;
};

/**
 * Equips an item card (law V2): played in the side's own main phase with no open chain on one of its living heroes with a free
 * item slot (RULES.itemSlots). The stats are added to the hero's base (HP ×RULES.itemScale, max and current), the item's hooks
 * join the hero's, and it stays through death and respawn. A component may be worn alone (old law: it takes a slot).
 */
export const equipItem = (world: World, side: Side, cardId: string, unitUid: string): void => {
  const { state } = world;
  mainMove(world, side);
  const player = state.players[side];
  const card = player.hand.find((c) => c.cid === cardId) ?? fail("Không có lá này trên tay");
  if (card.kind !== "item") return fail("Đây không phải lá Đồ");
  const item = world.host.items.get(card.itemId) ?? fail("Không có món này");
  const unit = findUnit(world, unitUid);
  if (unit.side !== side || unit.token || !isAlive(unit)) fail("Chỉ đeo được cho tướng mình đang trên sân");
  const worn = (unit.items ??= []);
  if (worn.length >= RULES.itemSlots) fail(`Tướng đã đủ ${RULES.itemSlots} món`);
  enterMain(world);
  player.hand = player.hand.filter((c) => c !== card);
  worn.push(item.id);
  addItemStats(unit, item);
  player.actsThisTurn++;
  log(world, `${side}: ${unit.heroId} đeo ${item.name}`);
  emit(world, { type: "itemEquipped", unit, itemId: item.id });
};

/**
 * Who a basic attack may hit, by role: marksmen any enemy, everyone else the enemy opposite; every role may also hit the enemy
 * token in the summon slot, except fighters who only attack opposite. Taunt (law V2, tank row): while the enemy has a living, targetable tank, a marksman's basic attack
 * must hit a tank.
 */
export const attackTargets = (world: World, attacker: Unit): Unit[] => {
  const foeSide = otherSide(attacker.side);
  const targetable = (u: Unit) => !statusFlag(world, u, "untargetable");
  const enemies = aliveOf(world, foeSide).filter(targetable);
  const token = tokenOf(world, foeSide);
  const tokens = token && targetable(token) ? [token] : [];
  // Taunted by a unit (Orrund's Q, shared "taunted"): every basic attack goes to that unit while it is alive and targetable.
  const drawer = attacker.statuses
    .filter((s) => getStatus(world.host, s.id).drawsAttacksToSource && s.sourceUid)
    .map((s) => enemies.find((u) => u.uid === s.sourceUid))
    .find((u) => u !== undefined);
  if (drawer) return [drawer];
  // A taunting enemy (the Taunt spell) takes every basic attack while it is targetable.
  const taunting = enemies.filter((u) => statusFlag(world, u, "taunts"));
  if (attacker.role === "fighter") {
    const opposite = oppositeOf(world, attacker);
    return opposite && enemies.includes(opposite) && (taunting.length === 0 || taunting.includes(opposite)) ? [opposite] : [];
  }
  if (taunting.length > 0) return taunting;
  if (attacker.role === "marksman" || wearsAnyTarget(world, attacker)) {
    const tanks = enemies.filter((u) => u.role === "tank");
    return tanks.length > 0 ? tanks : [...enemies, ...tokens];
  }
  const opposite = oppositeOf(world, attacker);
  return [...(opposite && enemies.includes(opposite) ? [opposite] : []), ...tokens];
};

/**
 * A basic attack, with an attack card or (fighters, once per turn) without one. It goes on the chain so a Quick answer
 * such as a reflect can respond to it. There is no limit of attacks per turn.
 */
export const attack = (world: World, side: Side, attackerUid: string, targetUid: string, cardId: string | null): void => {
  mayAct(world, side, false);
  const player = world.state.players[side];
  const attacker = findUnit(world, attackerUid);
  if (attacker.side !== side || !isAlive(attacker) || attacker.token) fail("Tướng này không đánh được");
  if (statusFlag(world, attacker, "blocksActions")) fail("Tướng đang bị khống chế");
  if (statusFlag(world, attacker, "blocksAttacks")) fail("Tướng đang bị Xích Chân");
  const target = findUnit(world, targetUid);
  if (!attackTargets(world, attacker).includes(target)) fail("Không đánh được mục tiêu này");
  if (cardId === null) {
    if (attacker.role !== "fighter") fail("Chỉ Đấu sĩ được đánh không cần lá");
    if (attacker.cardlessUsed) fail("Đấu sĩ đã đánh không cần lá lượt này");
    attacker.cardlessUsed = true;
  } else {
    const card = player.hand.find((c) => c.cid === cardId && c.kind === "attack") ?? fail("Không có lá Đánh thường này");
    player.hand = player.hand.filter((c) => c !== card);
    // A temporary attack card (the marksman's) vanishes after use; a lasting one goes to the graveyard.
    if (!isTempCard(card)) player.grave.push(card);
  }
  player.actsThisTurn++;
  enterMain(world);
  pushLink(world, { side, casterUid: attackerUid, skillId: "attack", origin: "own", targetUids: [targetUid], ...frontOf(world, attacker), attack: { cardless: cardId === null } });
};

/**
 * Hits one basic attack makes for an attack speed: one sure hit per full 100%, plus one more with the chance of the
 * remainder (160% = 1 hit and 60% for a second). Below 100% it is still one hit until the owner decides otherwise.
 */
export const hitCount = (world: World, attackSpeed: number): number => {
  const sure = Math.max(1, Math.floor(attackSpeed));
  const extra = attackSpeed > 1 ? attackSpeed - Math.floor(attackSpeed) : 0;
  return sure + (extra > 0 && random(world.state) < extra ? 1 : 0);
};

/**
 * The hits of one basic attack of `caster` on `target`, and its `basicAttack` event: what a resolving attack link does, without
 * the link (no chain, no answer, no reflect). The attack link calls it; content calls it for a basic attack that an effect makes
 * a hero perform (Noctua's Moth Swarm), so every hit runs the same hooks (misses, crits, passives). `cardless` takes the
 * fighter's cardless share; `scale` multiplies every hit (an answer's damage scale). Returns the HP the target lost.
 */
export const strike = (world: World, caster: Unit, target: Unit, opts: { cardless?: boolean; scale?: number } = {}): number => withDamageAction(world, () => {
  const mult = RULES.roleAttack[caster.role] * (opts.cardless ? RULES.fighterCardlessMult : 1);
  const hits = hitCount(world, attackSpeedOf(world, caster));
  let lost = 0;
  const scale = opts.scale ?? 1;
  const critChance = critChanceOf(world, caster);
  for (let i = 0; i < hits && isAlive(target) && isAlive(caster); i++) {
    // A hit crits with the attacker's crit chance (items); no roll is made at 0, so heroes without crit keep the same seed.
    const crit = critChance > 0 && random(world.state) < critChance;
    const amount = caster.base.ad * mult * scale * (crit ? RULES.critDamage : 1);
    lost += dealDamage(world, caster, target, amount, caster.damageType, null, crit);
  }
  emit(world, { type: "basicAttack", attacker: caster, target, damageDealt: lost });
  return lost;
});

/**
 * A compelled basic attack as a real chain link (Noctua's Moonlit Ball): `attacker` attacks `target` once, spending nothing (the
 * caller already burned the card), and both sides get priority on it like on any attack, so Quick cards answer it. Meant for
 * content running while the chain resolves: `pass` then stops and waits for the two passes before resolving it. It fizzles as
 * any attack link does (attacker stunned or Rooted, target gone). Returns false when nobody can attack or be attacked.
 */
export const pushForcedAttack = (world: World, attacker: Unit, target: Unit): boolean => {
  if (!isAlive(attacker) || attacker.token || !isAlive(target) || world.state.winner) return false;
  if (statusFlag(world, target, "untargetable")) return false;
  log(world, `${attacker.heroId} bị buộc đánh thường ${target.heroId}`);
  pushLink(world, { side: attacker.side, casterUid: attacker.uid, skillId: "attack", origin: "own", targetUids: [target.uid], ...frontOf(world, attacker), attack: { cardless: false }, window: true });
  return true;
};

/** One compelled basic attack: no action checks, cards, mana or cardless allowance; all ordinary attack hooks still run. */
export const forceAttackOwnAlly = (world: World, attacker: Unit): boolean => {
  if (!isAlive(attacker) || attacker.token || world.state.winner) return false;
  const target = randomOwnAlly(world, attacker, true);
  if (!target) return false;
  log(world, `${attacker.heroId} buộc đánh đồng minh ${target.heroId}`);
  strike(world, attacker, target);
  return true;
};

/** Returns an answer's blocked budget as skill shards, or preserves the legacy single-hit percentage reflection. */
const reflectBack = (world: World, link: ChainLink, caster: Unit, dealt: number, blocked = 0): void => {
  const mod = link.mod;
  const reflector = mod ? world.state.units.find((u) => u.uid === mod.byUid) : undefined;
  if (!mod || !reflector || !isAlive(reflector)) return;
  if (mod.reflectShards !== undefined) {
    if (blocked <= 0 || mod.reflectShards <= 0) return;
    // Keep the original caster object: movement never changes who receives the shards.
    const shards = mod.reflectShards;
    withDamageAction(world, () => {
      for (let shard = 0; shard < shards && isAlive(caster) && isAlive(reflector); shard++) {
        dealDamage(world, reflector, caster, blocked / shards, reflector.damageType, mod.bySkillId);
      }
    });
    return;
  }
  if (dealt <= 0 || mod.damageScale <= 0 || mod.reflect <= 0) return;
  const back = Math.round((dealt / mod.damageScale) * mod.reflect);
  log(world, `${reflector.heroId} phản ${back} về ${caster.heroId}`);
  dealDamage(world, reflector, caster, back, reflector.damageType, mod.bySkillId);
};

/** Resolves one link with `world.resolving` set to it, so `inFront` knows the hero the link locked as "in front". */
const resolveLink = (world: World, link: ChainLink): void => {
  const outer = world.resolving;
  world.resolving = link;
  try {
    resolveLinkNow(world, link);
  } finally {
    world.resolving = outer;
  }
};

const resolveLinkNow = (world: World, link: ChainLink): void => {
  if (link.mod?.negate) {
    log(world, link.spell ? `Một phép bị vô hiệu` : `Một mắt xích bị né`);
    return;
  }
  if (link.spell) {
    resolveSpell(world, link);
    return;
  }
  const caster = world.state.units.find((u) => u.uid === link.casterUid);
  if (link.trigger) {
    // A trigger is no action: a stun does not stop it, and its targets were fixed when it triggered.
    let targets = link.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
    const guard = link.mod?.redirect ? world.state.units.find((u) => u.uid === (link.mod?.redirectUid ?? link.mod?.byUid)) : undefined;
    if (guard && isAlive(guard)) targets = [guard];
    const excluded = link.mod?.excludeUids ?? [];
    resolveTrigger(world, link, caster, targets.filter((u) => !excluded.includes(u.uid)));
    return;
  }
  if (!caster || !isAlive(caster) || statusFlag(world, caster, "blocksActions")) {
    log(world, `Một mắt xích bị hụt: người dùng không còn hành động được`);
    return;
  }
  let targets = link.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  if (link.mod?.redirect) {
    // The answering unit takes the hit (Borvik's Bulwark), or the ally it names (`redirectUid`, Sylvaren's Leafstep).
    const guard = world.state.units.find((u) => u.uid === (link.mod?.redirectUid ?? link.mod?.byUid));
    if (guard && isAlive(guard)) targets = [guard];
  }
  if (!link.attack && statusFlag(world, caster, "blocksSkills")) {
    log(world, `Một mắt xích bị hụt: người dùng bị Câm Lặng`);
    return;
  }
  // Root (owner, 2026-12-02, with Aurelle's Light Bind): a basic attack whose attacker is Rooted when it resolves misses,
  // as a Silence stops a skill link.
  if (link.attack && statusFlag(world, caster, "blocksAttacks")) {
    log(world, `Một mắt xích bị hụt: người đánh bị Xích Chân`);
    return;
  }
  let fixedTargets = !!link.mod?.redirect;
  if (isSingleTargetLink(world, link)) {
    // An explicit hostile redirect wins over passive retargeting: never roll twice or bounce the link back.
    let replacement = link.mod?.redirectToOwnAlly ? randomOwnAlly(world, caster, !!link.attack) : undefined;
    if (!link.mod?.redirectToOwnAlly) {
      for (const hooks of hooksOf(world, caster)) {
        replacement = hooks.retargetLink?.(world, caster, link);
        if (replacement) break;
      }
      if (!replacement) {
        for (const other of world.state.units.filter((u) => u.side !== caster.side && isAlive(u))) {
          for (const hooks of hooksOf(world, other)) {
            replacement = hooks.retargetOpponentLink?.(world, other, caster, link);
            if (replacement) break;
          }
          if (replacement) break;
        }
      }
    }
    if (replacement && isAlive(replacement) && !statusFlag(world, replacement, "untargetable")) {
      targets = [replacement];
      fixedTargets = true;
      log(world, `${caster.heroId} đổi mục tiêu sang ${replacement.heroId}`);
    }
  }
  // The units the link lands on now: a unit skill's locked targets, an area skill's spec re-read (unless redirected), an
  // attack's own target. A locked unit that moved is still hit in its new lane (Khoá theo tướng, owner 2026-12-05).
  const skill = link.attack ? null : getSkill(world.host, link.skillId);
  const landing = skill && !fixedTargets ? pickTargets(world, caster, skill.target, targets, skill.targetsTokens, true) : targets;
  // Partial dodges put on the link by an answer, then every unit a `dodgeLink` hook takes out (Ravessa's Shadow).
  const excluded = [...(link.mod?.excludeUids ?? [])];
  const dodgers = linkDodgers(world, link, caster, landing.filter((u) => !excluded.includes(u.uid)));
  if (dodgers.length > 0 && landing.every((u) => excluded.includes(u.uid) || dodgers.includes(u.uid))) {
    log(world, `Mắt xích bị né trọn`);
    return;
  }
  excluded.push(...dodgers);
  // A partial dodge: the skill's targets are resolved from its spec now, the dodgers are taken out, the rest stay fixed.
  if (excluded.length > 0) {
    targets = landing.filter((u) => !excluded.includes(u.uid));
    fixedTargets = true;
    log(world, `Mắt xích bỏ qua ${excluded.length} mục tiêu đã né`);
  }
  if (link.attack) {
    const target = targets[0];
    if (!target || statusFlag(world, target, "untargetable")) return;
    const lost = strike(world, caster, target, { cardless: link.attack.cardless, scale: link.mod?.damageScale ?? 1 });
    reflectBack(world, link, caster, lost);
    return;
  }
  const inner = (link.innerTargetUids ?? []).map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u);
  const answered = link.answers === undefined ? null : (world.state.chain[link.answers] ?? null);
  const damageScale = link.mod?.damageScale ?? 1;
  let blocked = 0;
  const onDamageBlocked = link.mod?.reflectShards === undefined ? undefined : (amount: number): void => { blocked += amount; };
  const dealt = resolveSkill(world, caster, link.skillId, link.origin, targets, inner, link.amp ?? 1, { damageScale, answered, spent: link.spent, fixedTargets, locked: true, frontUid: link.frontUid ?? null, onDamageBlocked });
  reflectBack(world, link, caster, dealt, blocked);
};

/**
 * The units of the other side among `landing` that dodge this skill or attack link through a `dodgeLink` hook (each hook decides
 * and consumes its own reason, e.g. Ravessa's Shadow). Asked unit by unit, once per unit.
 */
const linkDodgers = (world: World, link: ChainLink, caster: Unit, landing: Unit[]): string[] =>
  landing
    .filter((u) => u.side !== link.side && isAlive(u) && hooksOf(world, u).some((h) => h.dodgeLink?.(world, u, link, caster) === true))
    .map((u) => u.uid);

/**
 * Passes priority on the open chain. Two passes in a row resolve the whole chain, last link first, then the `chainResolved`
 * event carries the links. One pass hands priority back to the side that added the top link, which may add another link of its
 * own (a side may chain onto its own links: owner, 2026-12-02) or pass too.
 */
export const pass = (world: World, side: Side): void => {
  const { state } = world;
  if (state.chain.length === 0) fail("Không có chuỗi nào đang mở");
  if (state.priority !== side) fail("Chưa tới quyền của bạn");
  state.passes++;
  if (state.passes < 2) {
    state.priority = otherSide(side);
    return;
  }
  const links = [...state.chain];
  while (state.chain.length > 0 && !state.winner) {
    const below = state.chain.length - 1;
    resolveLink(world, state.chain.pop() as ChainLink);
    // A link that opened a window (`pushForcedAttack`) waits for its own two passes; the rest of the chain stays under it.
    if (!state.winner && state.chain.length > below && state.chain.at(-1)?.window) return;
  }
  state.chain = [];
  state.priority = null;
  state.passes = 0;
  if (!state.winner) emit(world, { type: "chainResolved", links });
  // A chain opened in the Standby (a Standby trigger, a Quick card) has resolved: the Standby ends unless a choice is left.
  settleStandby(world);
};

/**
 * Ends a side's turn from its Main Phase (or its Standby, which then ends first). End Phase: the `turnEnd` event, its units'
 * statuses count down (an expired one leaves through `onRemove`), its token's own turns count down (at 0 it leaves the board),
 * its temporary cards vanish, then the next turn or round starts.
 */
export const endTurn = (world: World, side: Side): void => {
  const { state } = world;
  if (state.pendingDiscard?.side === side) fail(discardMessage(state.pendingDiscard.count));
  mainMove(world, side);
  state.step = "end";
  emit(world, { type: "turnEnd", side });
  for (const unit of [...state.units]) {
    if (unit.side !== side) continue;
    for (const status of unit.statuses) if (!getStatus(world.host, status.id).permanent) status.turns--;
    removeStatusWhere(world, unit, (s) => !getStatus(world.host, s.id).permanent && s.turns <= 0, "expire");
    if (unit.token && unit.expiresTurns !== undefined && --unit.expiresTurns <= 0) removeToken(world, unit, null);
  }
  // Temporary cards vanish: this side's own ones, and any side's card that was to last until the end of this turn.
  for (const p of [state.players.A, state.players.B]) {
    p.hand = p.hand.filter((c) => !(isTempCard(c) && (("tempUntil" in c && c.tempUntil) ? c.tempUntil === side : p.side === side)));
  }
  // Hand limit: above RULES.handLimit lasting cards, the turn waits in the End Phase for the discard.
  const excess = handCount(state.players[side]) - RULES.handLimit;
  if (excess > 0) {
    state.pendingDiscard = { side, count: excess };
    log(world, `${side} phải bỏ ${excess} lá trên tay xuống Mộ (tối đa ${RULES.handLimit} lá)`);
    return;
  }
  passTurn(world, side);
};

const discardMessage = (count: number): string => `Phải bỏ ${count} lá trên tay xuống Mộ trước khi hết lượt (tối đa ${RULES.handLimit} lá)`;

/** The End Phase is over: the next side's turn, or the next round. */
const passTurn = (world: World, side: Side): void => {
  if (side === firstSide(world.state.round)) startTurn(world, otherSide(side));
  else startRound(world);
};

/**
 * The End-Phase discard (RULES.handLimit): the side named by `pendingDiscard` sends exactly `count` distinct lasting cards of
 * its hand (any kind; temporary cards cannot be chosen, they never count) to its graveyard, then its turn passes.
 */
export const discardCards = (world: World, side: Side, cardIds: string[]): void => {
  const { state } = world;
  const pending = state.pendingDiscard;
  if (!pending || pending.side !== side) fail("Không có lá nào phải bỏ");
  if (!pending) return;
  const ids = [...new Set(cardIds)];
  if (ids.length !== cardIds.length) fail("Mỗi lá chỉ chọn một lần");
  if (ids.length !== pending.count) fail(`Chọn đúng ${pending.count} lá để bỏ`);
  const player = state.players[side];
  const cards = ids.map((cid) => player.hand.find((c) => c.cid === cid) ?? fail("Không có lá này trên tay"));
  if (cards.some(isTempCard)) fail("Lá tạm không cần bỏ: nó tự biến mất");
  player.hand = player.hand.filter((c) => !cards.includes(c));
  player.grave.push(...cards);
  state.pendingDiscard = null;
  log(world, `${side} bỏ ${cards.length} lá xuống Mộ`);
  passTurn(world, side);
};
