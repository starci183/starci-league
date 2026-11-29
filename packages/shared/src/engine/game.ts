import type { Lane } from "../index.ts";
import { aliveOf, oppositeOf, pickTargets, resolveSkill } from "./cast.ts";
import { attackSpeedOf, dealDamage, emit, isAlive, log, removeStatusWhere, removeToken, statusFlag, tokenOf } from "./combat.ts";
import { getHero, getSkill, type PluginHost, type World } from "./host.ts";
import type { SkillModule } from "./skill.ts";
import { nextId, random, shuffle } from "./rng.ts";
import { RULES } from "./rules.ts";
import { otherSide, type Card, type ChainLink, type GameState, type Player, type Side, type Unit } from "./types.ts";

/** A rule a player broke; the server turns it into a message for that player. */
export class RuleError extends Error {}

const fail = (message: string): never => {
  throw new RuleError(message);
};

/** Options of a new game: the seed and each side's five heroes in pick order. */
export type GameSetup = {
  seed: number;
  rosters: Record<Side, string[]>;
  /** Basic-attack cards in each side's shared deck (the other support cards arrive as content later). */
  sharedAttacks?: number;
};

const skillCards = (world: World, heroId: string): Card[] => {
  const hero = getHero(world.host, heroId);
  const cards: Card[] = [];
  for (const slot of ["Q", "E", "R"] as const) {
    for (let i = 0; i < RULES.skillCopies[slot]; i++) {
      cards.push({ cid: nextId(world.state, "c"), kind: "skill", skillId: hero.skills[slot].id, heroId });
    }
  }
  return cards;
};

const handCount = (player: Player): number => player.hand.filter((c) => !(c.kind === "skill" && c.temp)).length;

/** Puts a card in a hand, burning it to the graveyard when the hand is full. Temporary cards never count. */
const giveCard = (world: World, player: Player, card: Card): void => {
  const temp = card.kind === "skill" && card.temp === true;
  if (!temp && handCount(player) >= RULES.handLimit) {
    player.grave.push(card);
    log(world, `Tay ${player.side} đầy: một lá bị đốt vào mộ`);
    return;
  }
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

/** Creates a game on a plugin host: builds and shuffles both decks, deals the opening hands and starts round 1. */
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
    pendingSummon: undefined,
  });
  const state: GameState = {
    round: 0,
    turn: "A",
    phase: "summon",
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
    for (let i = 0; i < (setup.sharedAttacks ?? 80); i++) player.deck.push({ cid: nextId(state, "c"), kind: "attack" });
    for (const heroId of player.roster) player.deck.push(...skillCards(world, heroId));
    shuffle(state, player.deck);
    for (let i = 0; i < RULES.startHand; i++) draw(world, side);
  }
  startRound(world);
  return world;
};

/** The side that opens a round: A on odd rounds, B on even rounds, so neither always goes first. */
export const firstSide = (round: number): Side => (round % 2 === 1 ? "A" : "B");

/** Starts a round: opens the next lane, respawns units whose wait is over, and asks both sides to summon. */
const startRound = (world: World): void => {
  const { state } = world;
  state.round++;
  const lane = RULES.laneOrder[state.round - 1];
  if (lane !== undefined && !state.openLanes.includes(lane)) state.openLanes.push(lane);
  for (const unit of state.units) {
    if (unit.respawnRound !== null && unit.respawnRound <= state.round) {
      unit.respawnRound = null;
      unit.hp = unit.base.maxHp;
      log(world, `${unit.heroId} hồi sinh ở đường ${unit.lane}`);
    }
  }
  state.phase = "summon";
  for (const side of ["A", "B"] as const) {
    const player = state.players[side];
    player.pendingSummon = summonable(world, side).length === 0 ? null : undefined;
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
};

/**
 * Support privilege (law V2, owner's version): a support summoned for the first time (a respawn is no summon) brings 1 Q and
 * 1 E card of its own into the hand: taken from the deck when one is there, else created. A full hand burns it as usual.
 */
const supportCards = (world: World, side: Side, heroId: string): void => {
  const player = world.state.players[side];
  const hero = getHero(world.host, heroId);
  for (const slot of ["Q", "E"] as const) {
    const skillId = hero.skills[slot].id;
    const index = player.deck.findIndex((c) => c.kind === "skill" && c.skillId === skillId && c.heroId === heroId && !c.temp);
    const [card] = index >= 0 ? player.deck.splice(index, 1) : [{ cid: nextId(world.state, "c"), kind: "skill" as const, skillId, heroId }];
    if (card) giveCard(world, player, card);
  }
  log(world, `${heroId} (Trợ thủ) mang 1 lá Q và 1 lá E lên tay`);
};

/** A reward card every RULES.rewardItemEvery turns: an item component from the loaded content, or gold. */
const rewardCard = (world: World): Card => {
  const components = [...world.host.items.values()].filter((item) => item.component);
  const pick = Math.floor(random(world.state) * (components.length + 1));
  const item = components[pick];
  return item ? { cid: nextId(world.state, "c"), kind: "item", itemId: item.id } : { cid: nextId(world.state, "c"), kind: "gold" };
};

/**
 * Starts a side's turn: draw (not on its first turn), from turn 2 the free basic attack every turn and an item or gold card every
 * RULES.rewardItemEvery turns, mana regeneration of the shared pool, and a temporary skill card for each living mage.
 */
const startTurn = (world: World, side: Side): void => {
  const { state } = world;
  state.turn = side;
  const player = state.players[side];
  const turnNumber = player.turnsTaken + 1;
  for (const unit of state.units) if (unit.side === side) unit.cardlessUsed = false;
  player.actsThisTurn = 0;
  if (player.turnsTaken > 0) {
    for (let i = 0; i < RULES.drawPerTurn; i++) draw(world, side);
    if (state.winner) return;
    player.mana = Math.min(RULES.mana.max, player.mana + RULES.mana.regen);
  }
  if (turnNumber >= RULES.rewardsFromTurn) {
    if (turnNumber % RULES.freeBasicEvery === 0) giveCard(world, player, { cid: nextId(state, "c"), kind: "attack" });
    if (turnNumber % RULES.rewardItemEvery === 0) giveCard(world, player, rewardCard(world));
  }
  for (const unit of aliveOf(world, side)) {
    if (unit.role !== "mage") continue;
    const hero = getHero(world.host, unit.heroId);
    const roll = random(state);
    const odds = RULES.mageTempOdds;
    const skill = roll < odds.Q ? hero.skills.Q : roll < odds.Q + odds.E ? hero.skills.E : hero.skills.R;
    player.hand.push({ cid: nextId(state, "c"), kind: "skill", skillId: skill.id, heroId: unit.heroId, temp: true, tempUntil: otherSide(side) });
  }
  player.turnsTaken++;
  emit(world, { type: "turnStart", side });
};

const findUnit = (world: World, uid: string): Unit => world.state.units.find((u) => u.uid === uid) ?? fail("Không có tướng này");

/** Whether a side may add a link now: the active side on an empty chain, or the side holding priority on an open chain. */
const mayAct = (world: World, side: Side, quick: boolean): void => {
  const { state } = world;
  if (state.phase !== "main") fail("Không phải bước đánh bài");
  if (state.chain.length === 0) {
    if (state.turn !== side) fail("Chưa tới lượt của bạn");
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
  if (cost !== null) {
    const paid = Math.max(0, cost + spent - (card.discount ?? 0));
    if (player.mana < paid) fail(`Thiếu mana (cần ${paid}, còn ${player.mana})`);
    player.mana -= paid;
    if (paid > 0) emit(world, { type: "manaSpent", side, amount: paid });
  }
  player.hand = player.hand.filter((c) => c !== card);
  // Temporary cards and Shells vanish after use; every other skill card goes to the graveyard.
  if (!card.temp && !card.shell && !card.stolen) player.grave.push(card);
  const origin = card.shell ? "recycled" : card.stolen ? "stolen" : "own";
  if (world.state.turn === side) player.actsThisTurn++;
  pushLink(world, { side, casterUid, skillId: skill.id, origin, targetUids, innerTargetUids, spent, cardCid: card.cid });
  log(world, `${side}: ${caster.heroId} dùng ${skill.name}`);
};

/** Runs a hero action (see `HeroAction`) after the checks every action shares. */
export const heroAction = (world: World, side: Side, unitUid: string, actionId: string, args: string[] = []): void => {
  const { state } = world;
  if (state.phase !== "main" || state.turn !== side) fail("Chưa tới lượt của bạn");
  if (state.chain.length > 0) fail("Chuỗi chưa giải quyết xong");
  const unit = findUnit(world, unitUid);
  if (unit.side !== side || !isAlive(unit)) fail("Tướng này không hành động được");
  if (statusFlag(world, unit, "blocksActions")) fail("Tướng đang bị khống chế");
  const action = getHero(world.host, unit.heroId).actions?.find((a) => a.id === actionId) ?? fail("Tướng này không có hành động đó");
  action.run(world, unit, args);
};

/**
 * Who a basic attack may hit, by role: marksmen any enemy, everyone else the enemy opposite; every role may also hit the enemy
 * token in the summon slot. Taunt (law V2, tank row): while the enemy has a living, targetable tank, a marksman's basic attack
 * must hit a tank.
 */
export const attackTargets = (world: World, attacker: Unit): Unit[] => {
  const foeSide = otherSide(attacker.side);
  const targetable = (u: Unit) => !statusFlag(world, u, "untargetable");
  const enemies = aliveOf(world, foeSide).filter(targetable);
  const token = tokenOf(world, foeSide);
  const tokens = token && targetable(token) ? [token] : [];
  if (attacker.role === "marksman") {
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
  const target = findUnit(world, targetUid);
  if (!attackTargets(world, attacker).includes(target)) fail("Không đánh được mục tiêu này");
  if (cardId === null) {
    if (attacker.role !== "fighter") fail("Chỉ Đấu sĩ được đánh không cần lá");
    if (attacker.cardlessUsed) fail("Đấu sĩ đã đánh không cần lá lượt này");
    attacker.cardlessUsed = true;
  } else {
    const card = player.hand.find((c) => c.cid === cardId && c.kind === "attack") ?? fail("Không có lá Đánh thường này");
    player.hand = player.hand.filter((c) => c !== card);
    player.grave.push(card);
  }
  player.actsThisTurn++;
  pushLink(world, { side, casterUid: attackerUid, skillId: "attack", origin: "own", targetUids: [targetUid], attack: { cardless: cardId === null } });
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

/** A reflect put on a link by its answer: the answering unit deals back a share of what the link would have dealt unscaled. */
const reflectBack = (world: World, link: ChainLink, caster: Unit, dealt: number): void => {
  const mod = link.mod;
  const reflector = mod ? world.state.units.find((u) => u.uid === mod.byUid) : undefined;
  if (!mod || !reflector || !isAlive(reflector) || dealt <= 0 || mod.damageScale <= 0 || mod.reflect <= 0) return;
  const back = Math.round((dealt / mod.damageScale) * mod.reflect);
  log(world, `${reflector.heroId} phản ${back} về ${caster.heroId}`);
  dealDamage(world, reflector, caster, back, reflector.damageType, mod.bySkillId);
};

const resolveLink = (world: World, link: ChainLink): void => {
  if (link.mod?.negate) {
    log(world, `Một mắt xích bị né`);
    return;
  }
  const caster = world.state.units.find((u) => u.uid === link.casterUid);
  if (!caster || !isAlive(caster) || statusFlag(world, caster, "blocksActions")) {
    log(world, `Một mắt xích bị hụt: người dùng không còn hành động được`);
    return;
  }
  let targets = link.targetUids.map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u && isAlive(u));
  if (link.mod?.redirect) {
    const guard = world.state.units.find((u) => u.uid === link.mod?.byUid);
    if (guard && isAlive(guard)) targets = [guard];
  }
  // A partial dodge: the skill's targets are resolved from its spec now, the dodgers are taken out, the rest stay fixed.
  const excluded = link.mod?.excludeUids ?? [];
  let fixedTargets = !!link.mod?.redirect;
  if (excluded.length > 0) {
    if (!link.attack && !fixedTargets) {
      const skill = getSkill(world.host, link.skillId);
      targets = pickTargets(world, caster, skill.target, targets, skill.targetsTokens);
    }
    targets = targets.filter((u) => !excluded.includes(u.uid));
    fixedTargets = true;
    log(world, `Mắt xích bỏ qua ${excluded.length} mục tiêu đã né`);
  }
  if (link.attack) {
    const target = targets[0];
    if (!target) return;
    const mult = RULES.roleAttack[caster.role] * (link.attack.cardless ? RULES.fighterCardlessMult : 1);
    const hits = hitCount(world, attackSpeedOf(world, caster));
    let lost = 0;
    const scale = link.mod?.damageScale ?? 1;
    for (let i = 0; i < hits && isAlive(target) && isAlive(caster); i++) {
      lost += dealDamage(world, caster, target, caster.base.ad * mult * scale, caster.damageType, null);
    }
    emit(world, { type: "basicAttack", attacker: caster, target, damageDealt: lost });
    reflectBack(world, link, caster, lost);
    return;
  }
  if (statusFlag(world, caster, "blocksSkills")) {
    log(world, `Một mắt xích bị hụt: người dùng bị Câm Lặng`);
    return;
  }
  const inner = (link.innerTargetUids ?? []).map((uid) => world.state.units.find((u) => u.uid === uid)).filter((u): u is Unit => !!u);
  const answered = link.answers === undefined ? null : (world.state.chain[link.answers] ?? null);
  const damageScale = link.mod?.damageScale ?? 1;
  const dealt = resolveSkill(world, caster, link.skillId, link.origin, targets, inner, 1, { damageScale, answered, spent: link.spent, fixedTargets });
  reflectBack(world, link, caster, dealt);
};

/** Passes priority on the open chain. Two passes in a row resolve the whole chain, last link first. */
export const pass = (world: World, side: Side): void => {
  const { state } = world;
  if (state.chain.length === 0) fail("Không có chuỗi nào đang mở");
  if (state.priority !== side) fail("Chưa tới quyền của bạn");
  state.passes++;
  if (state.passes < 2) {
    state.priority = otherSide(side);
    return;
  }
  while (state.chain.length > 0 && !state.winner) resolveLink(world, state.chain.pop() as ChainLink);
  state.chain = [];
  state.priority = null;
  state.passes = 0;
};

/**
 * Ends a side's turn: its units' statuses count down (an expired one leaves through `onRemove`), its token's own turns count
 * down (at 0 it leaves the board), its temporary cards vanish, then the next turn or round starts.
 */
export const endTurn = (world: World, side: Side): void => {
  const { state } = world;
  if (state.phase !== "main" || state.turn !== side) fail("Chưa tới lượt của bạn");
  if (state.chain.length > 0) fail("Chuỗi chưa giải quyết xong");
  for (const unit of [...state.units]) {
    if (unit.side !== side) continue;
    for (const status of unit.statuses) status.turns--;
    removeStatusWhere(world, unit, (s) => s.turns <= 0);
    if (unit.token && unit.expiresTurns !== undefined && --unit.expiresTurns <= 0) removeToken(world, unit, null);
  }
  // Temporary cards vanish: this side's own ones, and any side's card that was to last until the end of this turn.
  for (const p of [state.players.A, state.players.B]) {
    p.hand = p.hand.filter((c) => !(c.kind === "skill" && c.temp && (c.tempUntil ? c.tempUntil === side : p.side === side)));
  }
  if (side === firstSide(state.round)) startTurn(world, otherSide(side));
  else startRound(world);
};
