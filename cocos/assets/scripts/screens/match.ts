// The match screen, laid out after the old game's approved mockups (starci-league-2/docs/mockups/match/chain.png and
// targeting.png):
//   left   the inspector of the selected hero (stats, skills, statuses) and the match log
//   top    each side's name, lives and team mana pool; the round, whose turn, the enemy hand as card backs
//   centre the board: five lanes, enemy row on top, own row below; a closed lane is dimmed
//   right of the board: each side's deck and graveyard
//   right  the chain (top link resolves first), both benches (heroes waiting to be summoned or to respawn), the buttons
//   bottom the hand
// HP bars show HP and, after it, the plain Shield (white), the physical Shield (yellow) and the magic Shield (blue).
// It knows no hero: every choice it offers comes from the legal actions of the shared bot module.
import { Graphics, Node, tween, Vec3 } from "cc";
import type { Action } from "../shared/bot/index";
import type { HiddenPick } from "../shared/draft";
import { isTempCard, recipeResult, RULES, TOKEN_LANE, type Stats, type Card, type ChainLink, type GameState, type Side, type Unit } from "../shared/engine/index";
import type { Change, LocalMatch } from "../net/local-match";
import { engineOf } from "../vfx/particles";
import { playChangeFx } from "./match-fx";
import { C, alpha, bar, box, button, clear, image, onTap, rect, skin, text } from "../ui/kit";
import { drawCard, drawCardBack, type CardFace } from "../ui/card";
import { SKILL_TEXT } from "../data/skill-text";
import { explain } from "../ui/skill-text";
import { Color } from "cc";

/** Speed of effects in a match (1 = the gallery's speed; lower is slower). */
const VFX_MATCH_SPEED = 0.6;
/** Pause after a change's effects before the next action (ms). */
const PAUSE_AFTER_EFFECTS_MS = 1200;
/** Width of a card in the hand. */
const HAND_CARD_W = 130;
/** x of the i-th of n cards in the hand. */
const handX = (n: number, i: number): number => BOARD_X + (i - (n - 1) / 2) * Math.min(140, 900 / Math.max(1, n));
/** Durations of the card animations (s). */
const ANIM = { draw: 0.55, toShowcase: 0.45, hold: 0.55, toChain: 0.35, castGlow: 0.5 } as const;

/** Pause after a change without effects (a card put on the chain, a summon) before the next action (ms). */
const PAUSE_AFTER_PLAY_MS = 500;

/** Lane centres on the board, 0–4 from left to right. */
const LANE_X = [-453, -243, -33, 177, 387];
/** x of a lane's centre. */
export const laneX = (lane: number): number => LANE_X[lane] ?? -560;
/** y of each row: the enemy row on top, the own row below. */
export const ROW_Y: Record<"top" | "bottom", number> = { top: 205, bottom: -135 };
/** A slot's size, for screens that draw a unit as a card (the VFX gallery). */
export const SLOT_W = 150;
export const SLOT_H = 190;
/** The square portrait of a unit on the board. */
const PORTRAIT = 118;
const BOARD_X = -33;
const BOARD_Y = 35;
const PILE_X = 560;
const LEFT_X = -785;
const RIGHT_X = 785;
const HAND_Y = -438;
/** Where a played card is shown big before it joins the chain, and where the chain's top link sits. */
const SHOWCASE = { x: BOARD_X, y: BOARD_Y };
const CHAIN_TOP = { x: RIGHT_X, y: 430 };


const ROLE: Record<string, string> = { fighter: "Đấu sĩ", tank: "Đỡ đòn", assassin: "Sát thủ", marksman: "Xạ thủ", mage: "Pháp sư", support: "Hỗ trợ" };
const DAMAGE: Record<string, string> = { physical: "Sát thương vật lý", magic: "Sát thương phép" };
const SHIELD_PLAIN = new Color(236, 240, 248, 255);
const SHIELD_PHYSICAL = new Color(240, 196, 80, 255);
const SHIELD_MAGIC = new Color(90, 150, 255, 255);
const STATUS_CHIP = new Color(190, 160, 255, 255);
const STACK_CHIP = new Color(240, 196, 80, 255);
/** A stack key ("lirien.prism") as a short label ("prism"). */
const stackName = (key: string): string => key.split(".").pop() ?? key;

/** The order in which the fields of an action are chosen on screen; array fields are chosen by clicking a unit they hold. */
const FIELDS: Record<string, string[]> = {
  skill: ["casterUid", "targetUids", "innerTargetUids", "spend"],
  spell: ["targetUids"],
  equip: ["unitUid"],
  combine: ["cardIds"],
  attack: ["attackerUid", "targetUid"],
  heroAction: ["actionId", "args"],
  summon: ["heroId", "lane"],
};
const ARRAY_FIELDS = new Set(["targetUids", "innerTargetUids", "args"]);

const fieldOf = (action: Action, field: string): unknown => (action as Record<string, unknown>)[field];
const keyOf = (action: Action, field: string): string => {
  const value = fieldOf(action, field);
  return Array.isArray(value) ? [...value].sort().join(",") : String(value ?? "");
};

type Pick = { field: string; value: string };

/** Narrows candidate actions by the picks made so far. A unit picked for an array field keeps the widest set that holds it. */
const narrow = (cands: Action[], picks: Pick[]): Action[] => {
  let out = cands;
  for (const pick of picks) {
    if (ARRAY_FIELDS.has(pick.field)) {
      const holding = out.filter((a) => (fieldOf(a, pick.field) as string[] | undefined)?.includes(pick.value));
      const widest = holding.reduce<Action | null>((best, a) => (!best || (fieldOf(a, pick.field) as string[]).length > (fieldOf(best, pick.field) as string[]).length ? a : best), null);
      out = widest ? holding.filter((a) => keyOf(a, pick.field) === keyOf(widest, pick.field)) : [];
    } else out = out.filter((a) => keyOf(a, pick.field) === pick.value);
  }
  return out;
};

/** The first field whose value still differs among the candidates, or null when they all agree (ready to play). */
const openField = (cands: Action[]): string | null => {
  const first = cands[0];
  if (!first) return null;
  for (const field of FIELDS[first.type] ?? []) if (new Set(cands.map((a) => keyOf(a, field))).size > 1) return field;
  return null;
};

/**
 * Drops inner-target variants when the plain cast (no inner target) is legal too: the engine accepts inner targets on
 * any skill and ignores them unless the skill casts another one, so only a copy skill should ask for them.
 */
const preferPlain = (cands: Action[]): Action[] => {
  const sig = (a: Action): string => (a.type === "skill" ? `${a.cardId}|${a.casterUid}|${keyOf(a, "targetUids")}|${a.spend ?? ""}` : "");
  const plainKeys = new Set(cands.filter((a) => a.type !== "skill" || a.innerTargetUids.length === 0).map(sig));
  return cands.filter((a) => a.type !== "skill" || a.innerTargetUids.length === 0 || !plainKeys.has(sig(a)));
};

type Selection = { kind: "card"; cardId: string } | { kind: "unit"; uid: string } | { kind: "summon" } | null;

/**
 * Builds the match screen under `root` and keeps it in sync with the match until `onExit`. `hidden` holds each side's
 * face-down last pick from the draft: the viewer sees the other side's as a card back until it is summoned.
 */
export const buildMatch = (root: Node, match: LocalMatch, onExit: () => void, hidden: Record<Side, HiddenPick | null> = { A: null, B: null }): void => {
  /** The board is redrawn on every change; the VFX layer above it keeps playing across redraws. */
  const board = box("board", root, 1920, 1080);
  /** The left detail panel (Yu-Gi-Oh Master Duel style): redrawn alone when the pointer moves over something. */
  const detail = box("detail", root, 1920, 1080);
  const fx = box("fx", root, 1920, 1080);
  /** The state shown while a change's effects play (HP drops beat by beat); null shows the live state. */
  let shown: GameState | null = null;
  const S = (): GameState => shown ?? match.world.state;
  /** Input stays locked a moment after every change (owner, 2026-11-30: things moved too fast to follow). */
  let locked = false;
  /** Waits, then unlocks input and redraws. */
  const pause = (ms: number): Promise<void> =>
    new Promise((resolve) =>
      setTimeout(() => {
        locked = false;
        render();
        resolve();
      }, ms),
    );
  // Effects play slower in a match than in the gallery, so a whole skill can be followed (VfxEngine reads __vfxScale).
  (globalThis as Record<string, unknown>).__vfxScale = VFX_MATCH_SPEED;
  const leave = (): void => {
    match.stop();
    engineOf(fx).clearAll();
    onExit();
  };
  const { world } = match;
  const host = world.host;
  let selection: Selection = null;
  let picks: Pick[] = [];
  let notice = "";
  /** When a unit offers several kinds of action, the kind the person chose. */
  let onlyType: Action["type"] | null = null;
  /** The unit shown in the inspector. */
  let inspected: string | null = null;
  /** What the pointer is over: shown in the left panel instead of the inspected unit while it lasts. */
  type Peek = { kind: "card"; card: Card; side: Side } | { kind: "unit"; uid: string } | { kind: "hero"; heroId: string; side: Side };
  let peek: Peek | null = null;
  /** Cards picked for the End-Phase discard (hand limit 8). */
  let discardPick = new Set<string>();

  const heroName = (heroId: string): string => host.heroes.get(heroId)?.name ?? heroId;
  const skillOf = (skillId: string) => host.skills.get(skillId);
  const unitBy = (uid: string): Unit | undefined => S().units.find((u) => u.uid === uid);
  // Online (net/online-match.ts) the person sits on side `mode.me`, which may be B; its foe is a named player or the bot.
  const online = match.mode.kind === "online" ? match.mode : null;
  const bottomSide = (): Side => (online ? online.me : match.mode.kind === "hotseat" ? (match.controlled() ?? S().turn) : "A");
  const sideLabel = (side: Side): string =>
    online ? (side === online.me ? "Bạn" : online.foe) : match.mode.kind === "bot" ? (side === "A" ? "Bạn" : "Bot") : match.mode.kind === "watch" ? `Bot ${side}` : `Người chơi ${side}`;
  /** The side of the person against a bot or an online foe (the result banner and the hidden hand read it). */
  const personSide: Side | null = online ? online.me : match.mode.kind === "bot" ? "A" : null;
  const cardLabel = (card: Card | undefined): string => {
    if (!card) return "?";
    if (card.kind === "skill") return `${heroName(card.heroId)} · ${skillOf(card.skillId)?.name ?? card.skillId}`;
    if (card.kind === "attack") return "Đánh thường";
    if (card.kind === "spell") return host.spells.get(card.spellId)?.name ?? card.spellId;
    return host.items.get(card.itemId)?.name ?? card.itemId;
  };
  /** The stats a hero's skills read now: its unit on the board (items and all), else the hero's base stats. */
  const statsOf = (heroId: string, side?: Side): Stats | null =>
    S().units.find((u) => u.heroId === heroId && !u.token && (!side || u.side === side))?.base ?? host.heroes.get(heroId)?.stats ?? null;

  /** Tooltip lines of a skill for a caster: name, cost and speed, then its text with the numbers worked out. */
  const skillLines = (skillId: string, heroId: string, side?: Side): string[] => {
    const skill = skillOf(skillId);
    if (!skill) return [skillId];
    const cost = typeof skill.cost === "number" ? `${skill.cost} mana` : "mana theo lúc dùng";
    return [`${skill.slot} · ${skill.name}`, `${heroName(heroId)} · ${cost}${skill.speed === "quick" ? " · Quick" : ""}`, explain(SKILL_TEXT[skillId], statsOf(heroId, side))];
  };

  /** The hero a skill belongs to (for its icon), from the content host. */
  const skillHero = (skillId: string): string => {
    for (const hero of host.heroes.values()) if (Object.values(hero.skills).some((s) => s.id === skillId)) return hero.id;
    return "";
  };
  /** A unit's board point. */
  const slotOf = (side: Side, lane: number): { x: number; y: number } => ({
    x: lane === TOKEN_LANE ? BOARD_X - 470 : laneX(lane),
    y: side === bottomSide() ? ROW_Y.bottom : ROW_Y.top,
  });

  const reset = (): void => {
    selection = null;
    picks = [];
    onlyType = null;
  };

  /** Candidate actions of the current selection, before picks. */
  const baseCandidates = (legal: Action[]): Action[] => {
    if (!selection) return [];
    if (selection.kind === "summon") return legal.filter((a) => a.type === "summon");
    if (selection.kind === "card") {
      const cardId = selection.cardId;
      return preferPlain(
        legal.filter(
          (a) =>
            ((a.type === "skill" || a.type === "attack" || a.type === "spell" || a.type === "equip") && a.cardId === cardId) ||
            (a.type === "combine" && a.cardIds.includes(cardId)),
        ),
      );
    }
    const uid = selection.uid;
    return legal.filter((a) => ((a.type === "attack" && a.cardId === null && a.attackerUid === uid) || (a.type === "heroAction" && a.unitUid === uid)) && (!onlyType || a.type === onlyType));
  };

  const play = (action: Action): void => {
    const refused = match.act(action);
    notice = refused ?? "";
    reset();
    render();
  };

  /** Plays the selection when every field is decided; otherwise redraws to ask for the next field. */
  const advance = (): void => {
    const cands = narrow(baseCandidates(match.legal()), picks);
    if (cands.length > 0 && new Set(cands.map((a) => a.type)).size === 1 && openField(cands) === null) {
      play(cands[0] as Action);
      return;
    }
    if (cands.length === 0) reset();
    render();
  };

  const pick = (field: string, value: string): void => {
    picks.push({ field, value });
    advance();
  };

  // ---------- drawing helpers ----------

  /** An HP bar: HP, then plain (white), physical (yellow) and magic (blue) Shield, over a dark track. */
  const hpBar = (parent: Node, unit: Unit, w: number, h: number, x: number, y: number, hpColor: Color): void => {
    const shields = [unit.shield, unit.shieldPhysical ?? 0, unit.shieldMagic ?? 0];
    const total = Math.max(unit.base.maxHp, unit.hp + shields[0] + shields[1] + shields[2]);
    rect(parent, w + 4, h + 4, x, y, alpha(C.bg, 230), C.line, 3, 1);
    let left = x - w / 2;
    const seg = (amount: number, color: Color): void => {
      if (amount <= 0) return;
      const sw = (w * amount) / total;
      rect(parent, sw, h, left + sw / 2, y, color, undefined, 1);
      left += sw;
    };
    seg(unit.hp, hpColor);
    seg(shields[0] as number, SHIELD_PLAIN);
    seg(shields[1] as number, SHIELD_PHYSICAL);
    seg(shields[2] as number, SHIELD_MAGIC);
  };

  /** Seven pips, the lost ones dimmed. */
  const lives = (parent: Node, lost: number, x: number, y: number, color: Color): void => {
    for (let i = 0; i < RULES.lives; i++) rect(parent, 16, 22, x + i * 22, y, i < RULES.lives - lost ? color : alpha(C.line, 160), undefined, 8);
  };

  // ---------- render ----------

  const render = (): void => {
    clear(board);
    const state = S();
    const me = bottomSide();
    const foe: Side = me === "A" ? "B" : "A";
    // While effects play, and a moment after, nothing is clickable.
    const legal = shown || locked ? [] : match.legal();
    if (!selection && state.phase === "summon" && legal.some((a) => a.type === "summon")) selection = { kind: "summon" };
    const cands = narrow(baseCandidates(legal), picks);
    const types = new Set(cands.map((a) => a.type));
    const field = types.size === 1 ? openField(cands) : null;

    // Units (and empty slots for a summon) the person may click for the open field.
    const clickUnits = new Map<string, () => void>();
    const clickLanes = new Map<number, () => void>();
    if (field && (field === "casterUid" || field === "attackerUid" || field === "targetUid" || field === "unitUid")) {
      for (const a of cands) clickUnits.set(String(fieldOf(a, field)), () => pick(field, String(fieldOf(a, field))));
    } else if (field === "targetUids" || field === "innerTargetUids") {
      for (const a of cands) for (const uid of fieldOf(a, field) as string[]) clickUnits.set(uid, () => pick(field, uid));
    } else if (field === "lane") {
      for (const a of cands) if (a.type === "summon") clickLanes.set(a.lane, () => pick("lane", String(a.lane)));
    }
    if (!selection) {
      // Own units with a cardless attack or a hero action open them when clicked.
      for (const a of legal) {
        if (a.type === "attack" && a.cardId === null) clickUnits.set(a.attackerUid, () => ((selection = { kind: "unit", uid: a.attackerUid }), (inspected = a.attackerUid), advance()));
        if (a.type === "heroAction") clickUnits.set(a.unitUid, () => ((selection = { kind: "unit", uid: a.unitUid }), (inspected = a.unitUid), advance()));
      }
    }
    if (!inspected || !unitBy(inspected)) inspected = state.units.find((u) => u.side === me && !u.token)?.uid ?? state.units[0]?.uid ?? null;

    // Background and the board.
    rect(board, 1920, 1080, 0, 0, C.bg);
    image(board, "bg/menu", 1920, 1080, 0, 0);
    rect(board, 1920, 1080, 0, 0, alpha(C.bg, 200));
    image(board, "bg/board", 1050, 700, BOARD_X, BOARD_Y);
    for (let lane = 0; lane < 5; lane++) {
      if (!state.openLanes.includes(lane as never)) rect(board, 200, 690, laneX(lane), BOARD_Y, alpha(C.bg, 170), undefined, 10);
    }

    drawTopBar(state, me, foe);
    // Lanes and units.
    for (let lane = 0; lane < 5; lane++) {
      for (const [row, side] of [["top", foe], ["bottom", me]] as const) {
        const unit = state.units.find((u) => u.side === side && u.lane === lane);
        const y = ROW_Y[row];
        if (unit) drawUnit(unit, laneX(lane), y, side === me, clickUnits.get(unit.uid));
        else if (side === me && clickLanes.has(lane)) {
          const slot = skin(board, "slot-gold", PORTRAIT + 12, PORTRAIT + 12, laneX(lane), y, 0.4);
          text(slot, "Đặt ở đây", 0, 0, { size: 20, title: true, color: C.pick });
          onTap(slot, clickLanes.get(lane) as () => void);
        }
        // Owner, 2026-11-30: no lane labels; the row under the slot is for the slot's own effects (none in the engine yet).
      }
    }
    // Tokens in each side's summon slot.
    for (const unit of state.units.filter((u) => u.token)) {
      const p = slotOf(unit.side, TOKEN_LANE);
      drawUnit(unit, p.x, p.y, unit.side === me, clickUnits.get(unit.uid), 84);
    }

    drawPiles(state, me, foe);
    drawDetail();
    drawLog(state);
    drawChain(state);
    drawBench(state, me, foe, legal);
    drawHand(state, me, legal);
    drawControls(legal, cands, field, types);

    if (notice) text(board, notice, BOARD_X, -300, { size: 24, color: C.enemy, width: 900 });
    if (state.winner) {
      const veil = rect(board, 1920, 1080, 0, 0, alpha(C.bg, 210));
      const won = personSide ? (state.winner === personSide ? "Bạn thắng!" : `${sideLabel(state.winner)} thắng`) : `${sideLabel(state.winner)} thắng!`;
      image(veil, personSide && state.winner !== personSide ? "skin/ornament/defeat-wings" : "skin/ornament/victory-wings", 1200, 300, 0, 60);
      text(veil, won, 0, 60, { size: 72, title: true, color: C.gold });
      button(veil, "Về menu", 320, 80, 0, -80, leave, "gold");
    }
  };

  const drawTopBar = (state: GameState, me: Side, foe: Side): void => {
    const block = (side: Side, x: number, mirror: boolean): void => {
      const p = state.players[side];
      const color = side === me ? C.ally : C.enemy;
      const dir = mirror ? -1 : 1;
      const face = skin(board, "slot-steel", 70, 70, x, 492, 0.35);
      const lead = state.players[side].roster[0];
      if (lead) image(face, `art/heroes/${lead}/portrait`, 60, 60, 0, 0);
      const nameX = x + dir * 60;
      text(board, sideLabel(side), nameX + dir * 80, 515, { size: 26, title: true, color, align: mirror ? "right" : "left", width: 200 });
      lives(board, p.livesLost, mirror ? x - 60 - 22 * 6 - 8 : x + 68, 485, color);
      text(board, `${RULES.lives - p.livesLost}/${RULES.lives}`, mirror ? x - 60 - 22 * 7 - 28 : x + 68 + 22 * 7 + 10, 485, { size: 16, color: C.muted });
      const mx = x + dir * 190;
      bar(board, 260, 16, mx, 457, p.mana / RULES.mana.max, C.mana);
      text(board, `MANA ${side === me ? "ĐỘI BẠN" : "ĐỘI ĐỊCH"} · ${p.mana}/${RULES.mana.max}`, mx, 457, { size: 13, title: true });
    };
    block(foe, -560, false);
    block(me, 500, true);
    text(board, `Vòng ${state.round}`, BOARD_X, 482, { size: 26, title: true, color: C.gold });
    const turnText = state.phase === "summon" ? "TRIỆU HỒI ÚP" : state.phase === "over" ? "HẾT TRẬN" : state.turn === me ? (personSide ? "LƯỢT CỦA BẠN" : `LƯỢT ${sideLabel(me).toUpperCase()}`) : `LƯỢT ${sideLabel(foe).toUpperCase()}`;
    const STEP: Record<string, string> = { draw: "DRAW", standby: "STANDBY", main: "MAIN", end: "END" };
    const stepText = state.phase === "main" && state.step ? ` · ${STEP[state.step] ?? state.step}` : "";
    const pill = rect(board, 320, 34, BOARD_X, 445, alpha(C.teal, 60), C.teal, 16, 2);
    text(pill, turnText + stepText, 0, 0, { size: 16, title: true, color: C.teal });
    // The enemy hand, face down.
    const n = state.players[foe].hand.length;
    const fan = Math.min(n, 10);
    for (let i = 0; i < fan; i++) drawCardBack(board, 24, BOARD_X + (i - (fan - 1) / 2) * 15, 522);
    text(board, `Tay đối thủ · ${n} lá`, BOARD_X + 160, 522, { size: 14, color: C.muted });
  };

  const drawUnit = (unit: Unit, x: number, y: number, mine: boolean, click?: () => void, size = PORTRAIT): void => {
    const dead = unit.respawnRound !== null;
    const isInspected = unit.uid === inspected;
    const frame = click ? "slot-gold" : mine ? "slot-ally" : "slot-enemy";
    const holder = skin(board, frame, size + 12, size + 12, x, y, 0.35);
    image(holder, unit.token ? `art/heroes/${unit.heroId}/card` : `art/heroes/${unit.heroId}/portrait`, size, size, 0, 0);
    if (isInspected) rect(holder, size + 18, size + 18, 0, 0, alpha(C.teal, 0), C.teal, 8, 2);
    drawStatusLook(unit, x, y, size);
    if (dead) {
      rect(holder, size, size, 0, 0, alpha(C.bg, 200), undefined, 4);
      text(holder, `Hồi sinh\nvòng ${unit.respawnRound}`, 0, 0, { size: 17, width: size - 10, color: C.muted });
    }
    text(board, unit.token ? `${heroName(unit.heroId)}` : heroName(unit.heroId), x, y + size / 2 + 20, { size: 18, title: true });
    hpBar(board, unit, 150, 12, x, y - size / 2 - 16, mine ? C.teal : C.enemy);
    if (unit.statuses.some((st) => st.id === "grievous")) text(board, "✕", x + 82, y - size / 2 - 16, { size: 18, color: C.enemy, system: true });
    const sh = unit.shield + (unit.shieldPhysical ?? 0) + (unit.shieldMagic ?? 0);
    text(board, `${Math.round(unit.hp)}/${unit.base.maxHp}${sh > 0 ? ` +${Math.round(sh)}` : ""}`, x, y - size / 2 - 34, { size: 14 });
    drawEffects(unit, x, y + size / 2 + 50);
    peekAt(holder, () => ({ kind: "unit", uid: unit.uid }));
    onTap(holder, click ?? (() => ((inspected = unit.uid), render())));
  };

  /** One effect square: the icon of what caused it, a number, a name for the tooltip, and its kind (frame colour). */
  type Effect = { icon: string | null; count: string; name: string; kind: "harmful" | "helpful" | "stack"; glyph?: string; detail?: string };

  /** A unit's effects (owner, 2026-11-29): statuses with the icon of the skill that applied them, then declared stacks. */
  const effectsOf = (unit: Unit): Effect[] => {
    const out: Effect[] = [];
    for (const status of unit.statuses) {
      const def = host.statuses.get(status.id);
      const skill = status.skillId ? skillOf(status.skillId) : undefined;
      const source = status.sourceUid ? S().units.find((u) => u.uid === status.sourceUid) : undefined;
      const icon = skill ? `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}` : source && !source.token ? `art/heroes/${source.heroId}/p` : null;
      const from = skill ? ` · từ ${skill.slot} ${skill.name}` : source ? ` · từ ${heroName(source.heroId)}` : "";
      const detail = skill ? explain(SKILL_TEXT[skill.id], source && !source.token ? source.base : statsOf(skillHero(skill.id))) : undefined;
      out.push({ detail, glyph: STATUS_GLYPH[status.id], icon, count: status.turns > 99 ? "∞" : String(status.turns), name: `${def?.name ?? status.id}${status.turns > 99 ? "" : ` (${status.turns} lượt)`}${from}`, kind: def?.harmful ? "harmful" : "helpful" });
    }
    for (const [key, n] of Object.entries(unit.stacks)) {
      const mark = host.marks.get(key);
      if (!mark || n <= 0) continue;
      const markSkill = mark.slot === "P" ? `${mark.heroId}.p` : host.heroes.get(mark.heroId)?.skills[mark.slot].id;
      const detail = markSkill ? explain(SKILL_TEXT[markSkill], statsOf(mark.heroId)) : undefined;
      out.push({ detail, icon: `art/heroes/${mark.heroId}/${mark.slot.toLowerCase()}`, count: String(Math.round(n)), name: `${mark.name}: ${Math.round(n)}`, kind: "stack" });
    }
    return out;
  };

  /** A tooltip near a point, listing lines; removed when the pointer leaves. */
  let tooltip: Node | null = null;
  const showTooltip = (lines: string[], x: number, y: number): void => {
    tooltip?.destroy();
    const w = 460;
    const perLine = 58;
    const rows = lines.map((line) => Math.max(1, Math.ceil(line.length / perLine)));
    const h = 24 + rows.reduce((a, b) => a + b, 0) * 20;
    const cy = Math.min(Math.max(y + h / 2 + 24, -540 + h / 2), 540 - h / 2);
    tooltip = rect(fx, w, h, Math.min(Math.max(x, -960 + w / 2), 960 - w / 2), cy, alpha(C.bg, 245), C.gold, 8, 1.5);
    let top = h / 2 - 12;
    lines.forEach((line, i) => {
      const height = (rows[i] ?? 1) * 20;
      text(tooltip as Node, line, 0, top - height / 2, { size: 14, width: w - 24, align: "left", color: i === 0 ? C.gold : C.text });
      top -= height;
    });
  };
  const hideTooltip = (): void => {
    tooltip?.destroy();
    tooltip = null;
  };
  const hover = (node: Node, lines: () => string[], x: number, y: number): void => {
    node.on(Node.EventType.MOUSE_ENTER, () => showTooltip(lines(), x, y));
    node.on(Node.EventType.MOUSE_LEAVE, hideTooltip);
  };

  const EFFECT_FRAME: Record<Effect["kind"], Color> = { harmful: new Color(200, 120, 255, 255), helpful: C.teal, stack: STACK_CHIP };
  /** The shared symbol of each common status, in the corner of its square (same for every hero). */
  const STATUS_GLYPH: Record<string, string> = {
    stun: "✦",
    silence: "⊘",
    blind: "◐",
    charm: "♥",
    stealth: "◌",
    isolated: "⌒",
    lit: "✧",
    shred: "⛨",
    grievous: "✕",
    taunt: "!",
  };

  /**
   * The lasting look of the common statuses on a unit's card (owner, 2026-11-29), drawn over its portrait at (x, y):
   * blind a dark band over the eyes, stealth a faded card, isolated a cold broken ring, charm a pink frame, shred an
   * amber frame, lit a warm light, taunt a red frame, stun a darker card (its swirl turns above the head).
   */
  const drawStatusLook = (unit: Unit, x: number, y: number, size: number): void => {
    const has = (id: string): boolean => unit.statuses.some((st) => st.id === id);
    const g = box("status-look", board, size + 30, size + 30, x, y).addComponent(Graphics);
    const frame = (color: Color, width = 4): void => {
      g.lineWidth = width;
      g.strokeColor = color;
      g.roundRect(-size / 2 - 6, -size / 2 - 6, size + 12, size + 12, 8);
      g.stroke();
    };
    if (has("stun")) {
      g.fillColor = new Color(0, 0, 0, 60);
      g.rect(-size / 2, -size / 2, size, size);
      g.fill();
    }
    if (has("blind")) {
      g.fillColor = new Color(10, 8, 20, 200);
      g.rect(-size / 2, size * 0.08, size, size * 0.2);
      g.fill();
    }
    if (has("stealth")) {
      g.fillColor = new Color(14, 18, 32, 130);
      g.rect(-size / 2, -size / 2, size, size);
      g.fill();
      frame(new Color(84, 214, 196, 160), 2);
    }
    if (has("isolated")) {
      g.lineWidth = 3;
      g.strokeColor = new Color(140, 200, 255, 220);
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2;
        g.arc(0, 0, size * 0.74, a0, a0 + 0.45, true);
        g.stroke();
      }
    }
    if (has("charm")) frame(new Color(255, 120, 190, 230));
    if (has("shred")) frame(new Color(230, 160, 60, 230), 3);
    if (has("taunt")) frame(new Color(240, 70, 70, 240), 5);
    // Noctua's Lantern (Đèn Dụ): the lantern mote over her while she draws an attack onto herself.
    if (has("noctua.lantern")) {
      g.fillColor = new Color(255, 210, 120, 220);
      g.circle(-size / 2 + 10, size / 2 - 10, 8);
      g.fill();
      g.fillColor = new Color(255, 210, 120, 70);
      g.circle(-size / 2 + 10, size / 2 - 10, 18);
      g.fill();
    }
    if (has("silence")) {
      const ring = box("silence", board, 60, 60, x + size / 2 - 4, y + size / 2 - 4).addComponent(Graphics);
      ring.lineWidth = 4;
      ring.strokeColor = new Color(170, 150, 210, 240);
      ring.fillColor = new Color(30, 24, 48, 220);
      ring.circle(0, 0, 14);
      ring.fill();
      ring.circle(0, 0, 14);
      ring.stroke();
      ring.moveTo(-10, -10);
      ring.lineTo(10, 10);
      ring.stroke();
    }
    if (has("charm")) text(board, "♥ ♥", x, y + size / 2 - 14, { size: 16, color: new Color(255, 140, 200, 255), system: true });
    // The common statuses as overlapping round badges on the portrait's top-right corner (owner, 2026-11-29).
    const common = unit.statuses.filter((st) => STATUS_GLYPH[st.id]).map((st) => st.id);
    const unique = [...new Set(common)];
    unique.forEach((id, i) => {
      const harmful = host.statuses.get(id)?.harmful ?? true;
      const color = harmful ? EFFECT_FRAME.harmful : EFFECT_FRAME.helpful;
      const bx = x + size / 2 - 8 - (unique.length - 1 - i) * 18;
      const badge = box("status-badge", board, 26, 26, bx, y + size / 2 - 8);
      const bg = badge.addComponent(Graphics);
      bg.fillColor = new Color(14, 12, 24, 245);
      bg.circle(0, 0, 13);
      bg.fill();
      bg.lineWidth = 2;
      bg.strokeColor = color;
      bg.circle(0, 0, 13);
      bg.stroke();
      text(badge, STATUS_GLYPH[id] as string, 0, 0, { size: 14, color, system: true });
      hover(badge, () => [host.statuses.get(id)?.name ?? id], bx, y + size / 2);
    });
  };

  /** Crowd control drawn as a dark swirl over the head (shared look for every hero). */
  const SWIRL = new Set(["stun"]);

  /**
   * A row of effect squares centred at (x, y): at most 3, then one "+N" square; hovering it lists them all.
   * Crowd control adds a slowly turning dark swirl above the row.
   */
  const drawEffects = (unit: Unit, x: number, y: number, list: Effect[] = effectsOf(unit)): void => {
    // Up to 3 squares, then one "+N" square for the rest (owner, 2026-11-30: the zone is small).
    const shown = list.slice(0, 3);
    const extra = list.slice(3);
    const cells = shown.length + (extra.length ? 1 : 0);
    const size = 34;
    const gap = 4;
    const at = (i: number): number => x + (i - (cells - 1) / 2) * (size + gap);
    shown.forEach((e, i) => {
      const cell = rect(board, size, size, at(i), y, alpha(C.bg, 235), EFFECT_FRAME[e.kind], 5, 2);
      if (e.icon) image(cell, e.icon, size - 6, size - 6, 0, 0);
      else text(cell, e.name.slice(0, 1), 0, 0, { size: 16, title: true, color: EFFECT_FRAME[e.kind] });
      const badge = rect(cell, 20, 16, size / 2 - 6, -size / 2 + 6, alpha(C.bg, 240), undefined, 4);
      text(badge, e.count, 0, 0, { size: 12, title: true });
      if (e.glyph) {
        const corner = rect(cell, 18, 18, size / 2 - 2, size / 2 - 2, alpha(C.bg, 245), EFFECT_FRAME[e.kind], 9, 1);
        text(corner, e.glyph, 0, 0, { size: 12, color: EFFECT_FRAME[e.kind], system: true });
      }
      hover(cell, () => (e.detail ? [e.name, e.detail] : [e.name]), at(i), y);
    });
    if (extra.length) {
      const cell = rect(board, size, size, at(cells - 1), y, alpha(C.bg, 235), C.line, 5, 2);
      text(cell, `+${extra.length}`, 0, 0, { size: 16, title: true });
      hover(cell, () => list.map((e) => (e.detail ? `${e.name}: ${e.detail}` : e.name)), at(cells - 1), y);
    }
    if (unit.statuses.some((st) => SWIRL.has(st.id))) {
      const swirl = box("swirl", board, 120, 40, x, y + 36);
      const g = swirl.addComponent(Graphics);
      g.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2;
        g.strokeColor = new Color(150, 120, 40, 235);
        g.arc(0, 0, 34, a0, a0 + 0.6, true);
        g.stroke();
      }
      swirl.setScale(1, 0.35);
      tween(swirl).by(1.6, { angle: 360 }).repeatForever().start();
    }
  };

  const drawPiles = (state: GameState, me: Side, foe: Side): void => {
    const pile = (y: number, label: string, count: number, top: Card | undefined, back: boolean): void => {
      const holder = skin(board, "slot-steel", 84, 112, PILE_X, y, 0.3);
      if (back && count > 0) drawCardBack(holder, 72, 0, 0);
      else if (top) drawCard(holder, faceOf(top), 72, 0, 0);
      if (top && !back) peekAt(holder, () => ({ kind: "card", card: top, side: label.includes("đối thủ") ? foe : me }));
      const badge = rect(holder, 44, 26, 0, -44, alpha(C.bg, 230), C.gold, 10, 1);
      text(badge, String(count), 0, 0, { size: 18, title: true, color: C.text });
      text(board, label, PILE_X, y - 70, { size: 13, color: C.muted });
    };
    pile(320, "Bộ bài đối thủ", state.players[foe].deck.length, undefined, true);
    pile(170, "Mộ đối thủ", state.players[foe].grave.length, state.players[foe].grave.at(-1), false);
    pile(-80, "Mộ của bạn", state.players[me].grave.length, state.players[me].grave.at(-1), false);
    pile(-230, "Bộ bài bạn", state.players[me].deck.length, undefined, true);
  };

  /** A hero that is not on the board (the bench, the draft) as a unit-shaped record for the detail panel. */
  const heroAsUnit = (heroId: string, side: Side): Unit | null => {
    const hero = host.heroes.get(heroId);
    if (!hero) return null;
    return {
      uid: `peek-${heroId}`, heroId, side, lane: 0, role: hero.role, damageType: hero.damageType, base: { ...hero.stats },
      hp: hero.stats.maxHp, shield: 0, statuses: [], stacks: {}, respawnRound: null, cardlessUsed: false,
    } as Unit;
  };

  /** Redraws only the left panel: the peeked card or unit, else the inspected unit. */
  const drawDetail = (): void => {
    clear(detail);
    const state = S();
    if (peek?.kind === "card") return drawCardDetail(peek.card, peek.side);
    const current = peek;
    const unit =
      current?.kind === "unit"
        ? state.units.find((u) => u.uid === current.uid)
        : current?.kind === "hero"
          ? (heroAsUnit(current.heroId, current.side) ?? undefined)
          : inspected
            ? state.units.find((u) => u.uid === inspected)
            : undefined;
    drawInspector(unit);
  };

  /** Sets what the pointer is over (null when it leaves) and redraws the left panel. */
  const peekAt = (node: Node, what: () => Peek): void => {
    node.on(Node.EventType.MOUSE_ENTER, () => ((peek = what()), drawDetail()));
    node.on(Node.EventType.MOUSE_LEAVE, () => ((peek = null), drawDetail()));
  };

  /** A card shown big in the left panel with its whole text, numbers worked out for its caster. */
  const drawCardDetail = (card: Card, side: Side): void => {
    const panel = skin(detail, "panel", 330, 760, LEFT_X, 120, 0.35);
    const face = faceOf(card);
    drawCard(panel, { ...face, desc: undefined }, 250, 0, 160);
    let full = face.desc ?? "";
    let header = face.type ?? "";
    if (card.kind === "skill") {
      const [title, sub, body] = skillLines(card.skillId, card.heroId, side);
      header = `${title} · ${sub}`;
      full = body ?? "";
    } else if (card.kind === "spell") {
      const spell = host.spells.get(card.spellId);
      header = `${spell?.speed === "quick" ? "Phép Nhanh" : "Phép Thường"} · ${typeof spell?.cost === "number" ? `${spell.cost} mana` : "mana theo lúc dùng"}`;
      full = SKILL_TEXT[`spell:${card.spellId}`] ?? "";
    }
    if (card.kind === "item") {
      const item = host.items.get(card.itemId);
      const madeFrom = item?.recipe ? `Ghép từ ${item.recipe.map((id) => host.items.get(id)?.name ?? id).join(" + ")}` : "";
      const makes = item?.component
        ? [...host.items.values()].filter((it) => it.recipe?.includes(card.itemId)).map((it) => it.name)
        : [];
      header = `${item?.component ? "Mảnh ghép" : "Đồ hoàn chỉnh"}${madeFrom ? ` · ${madeFrom}` : ""}`;
      full = `${face.desc ?? ""}${makes.length ? `\nGhép được: ${makes.slice(0, 8).join(", ")}${makes.length > 8 ? "…" : ""}` : ""}`;
    }
    text(panel, header, 0, -70, { size: 15, title: true, color: C.gold, width: 290 });
    const body = text(panel, full, 0, -100, { size: 15, width: 290, align: "left" });
    body.setPosition(0, -100 - Math.max(0, Math.ceil(full.length / 34) - 1) * 10);
    if (isTempCard(card)) {
      const free = card.kind === "skill" && card.fixedCost !== undefined ? ` · ${card.fixedCost} mana, ${Math.round((card.power ?? 1) * 100)}% sức mạnh` : "";
      text(panel, `Lá tạm: mất sau lượt kế của đối thủ${free}`, 0, -330, { size: 13, color: C.muted, width: 290 });
    }
  };

  const drawInspector = (unit: Unit | undefined): void => {
    const panel = skin(detail, "panel", 330, 760, LEFT_X, 120, 0.35);
    if (!unit) {
      text(panel, "Rê chuột lên một lá hoặc một tướng để xem", 0, 0, { size: 18, color: C.muted, width: 280 });
      return;
    }
    const hero = host.heroes.get(unit.heroId);
    const plate = rect(panel, 270, 36, 0, 345, alpha(C.bg, 220), C.gold, 16, 1);
    text(plate, (hero?.name ?? unit.heroId).toUpperCase(), 0, 0, { size: 18, title: true, color: C.gold });
    skin(panel, unit.side === bottomSide() ? "slot-ally" : "slot-enemy", 112, 112, -90, 255, 0.3);
    image(panel, `art/heroes/${unit.heroId}/portrait`, 100, 100, -90, 255);
    text(panel, hero?.name ?? unit.heroId, 50, 290, { size: 24, title: true });
    text(panel, ROLE[unit.role] ?? unit.role, 50, 262, { size: 16, color: C.gold });
    text(panel, DAMAGE[unit.damageType] ?? "", 50, 238, { size: 13, color: C.muted });
    text(panel, sideLabel(unit.side), 50, 216, { size: 13, color: unit.side === bottomSide() ? C.ally : C.enemy });
    hpBar(panel, unit, 270, 14, 0, 180, unit.side === bottomSide() ? C.teal : C.enemy);
    const sh = [unit.shield, unit.shieldPhysical ?? 0, unit.shieldMagic ?? 0];
    text(panel, `${Math.round(unit.hp)}/${unit.base.maxHp} máu${sh[0] ? ` · khiên ${Math.round(sh[0])}` : ""}${sh[1] ? ` · khiên VL ${Math.round(sh[1])}` : ""}${sh[2] ? ` · khiên phép ${Math.round(sh[2])}` : ""}`, 0, 158, { size: 13, width: 290 });
    const stats: [string, number][] = [["Công", unit.base.ad], ["Phép", unit.base.ap], ["Giáp", unit.base.armor], ["KPhép", unit.base.mr]];
    rect(panel, 280, 62, 0, 108, alpha(C.bg, 180), C.line, 6, 1);
    stats.forEach(([label, v], i) => {
      const sx = -105 + i * 70;
      text(panel, label, sx, 124, { size: 13, color: C.muted });
      text(panel, String(Math.round(v)), sx, 98, { size: 22, title: true });
    });
    // Worn items (RULES.itemSlots): an icon each, hovering shows the item in the left panel's card view.
    const worn = unit.items ?? [];
    for (let i = 0; i < RULES.itemSlots; i++) {
      const itemId = worn[i];
      const ix = 60 + i * 44;
      const slot = rect(panel, 38, 38, ix, 55, alpha(C.bg, 220), itemId ? C.gold : C.line, 6, 1);
      if (itemId) {
        image(slot, `art/cards/${itemId}`, 34, 34, 0, 0);
        peekAt(slot, () => ({ kind: "card", card: { cid: `worn-${itemId}`, kind: "item", itemId }, side: unit.side }));
      }
    }
    text(panel, "KỸ NĂNG", -95, 55, { size: 18, title: true, color: C.gold });
    const slots: ["p" | "q" | "e" | "r", string, string][] = [["p", "Nội tại", ""]];
    if (hero) for (const slot of ["Q", "E", "R"] as const) {
      const s = hero.skills[slot];
      slots.push([slot.toLowerCase() as "q" | "e" | "r", `${slot} · ${s.name}`, `${typeof s.cost === "number" ? `${s.cost} mana` : "mana theo lúc dùng"}${s.speed === "quick" ? " · Quick" : ""}`]);
    }
    slots.forEach(([slot, title, sub], i) => {
      const y = 10 - i * 66;
      skin(panel, "slot-steel", 56, 56, -120, y, 0.25);
      image(panel, `art/heroes/${unit.heroId}/${slot}`, 50, 50, -120, y);
      text(panel, title, 30, y + 10, { size: 16, title: true, align: "left", width: 210 });
      if (sub) text(panel, sub, 30, y - 14, { size: 13, color: C.muted, align: "left", width: 210 });
      // Hovering a row explains the skill with this unit's numbers.
      const row = rect(panel, 300, 60, 0, y, alpha(C.bg, 1), undefined, 4);
      const skillId = slot === "p" ? `${unit.heroId}.p` : hero?.skills[slot.toUpperCase() as "Q" | "E" | "R"].id;
      if (skillId) {
        hover(
          row,
          () => (slot === "p" ? ["Nội tại", explain(SKILL_TEXT[skillId], unit.base)] : skillLines(skillId, unit.heroId, unit.side)),
          LEFT_X + 200,
          120 + y,
        );
      }
    });
    text(panel, "HIỆU ỨNG ĐANG CHỊU", -50, -268, { size: 16, title: true, color: C.gold });
    const effects = unit.statuses.map((s) => `${host.statuses.get(s.id)?.name ?? s.id}${s.turns > 99 ? "" : ` (${s.turns} lượt)`}`);
    text(panel, effects.join(" · ") || "Không có", 0, -300, { size: 14, color: effects.length ? C.teal : C.muted, width: 290 });
  };

  const drawLog = (state: GameState): void => {
    const panel = skin(board, "panel", 330, 260, LEFT_X, -400, 0.35);
    text(panel, "NHẬT KÝ TRẬN", 0, 100, { size: 16, title: true, color: C.gold });
    state.log.slice(-7).forEach((line, i) => text(panel, `◆ ${line}`, 0, 70 - i * 26, { size: 13, width: 290, color: C.muted, align: "left" }));
  };

  const drawChain = (state: GameState): void => {
    const panel = skin(board, "panel", 330, 450, RIGHT_X, 290, 0.35);
    text(panel, "CHUỖI KỸ NĂNG HIỆN TẠI", 0, 195, { size: 17, title: true, color: C.gold });
    const chain = state.chain;
    if (!chain.length) {
      text(panel, "Chưa có chuỗi", 0, 20, { size: 18, color: C.muted });
      return;
    }
    // The last link resolves first, so it is drawn on top.
    const order = [...chain].reverse();
    order.slice(0, 4).forEach((link: ChainLink, i) => {
      const n = chain.length - i;
      const y = 140 - i * 92;
      const mine = link.side === bottomSide();
      const card = rect(panel, 290, 84, 0, y, alpha(C.bg, 220), i === 0 ? C.teal : C.line, 8, i === 0 ? 2 : 1);
      const played = link.cardCid ? state.players[link.side].grave.find((c) => c.cid === link.cardCid) : undefined;
      if (played) peekAt(card, () => ({ kind: "card", card: played, side: link.side }));
      const caster = unitBy(link.casterUid);
      const spell = link.spell ? host.spells.get(link.skillId) : undefined;
      const skill = link.attack || link.spell ? null : skillOf(link.skillId);
      if (spell) image(card, `art/cards/${spell.id}`, 60, 60, -105, 0);
      else if (skill) image(card, `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}`, 60, 60, -105, 0);
      else image(card, "skin/card/card-basic", 44, 62, -105, 0);
      const trigger = link.trigger ? host.triggers.get(link.skillId) : undefined;
      const what = link.attack ? (link.attack.cardless ? "Đánh không lá" : "Đánh thường") : (trigger ? `Kích hoạt: ${trigger.name}` : (spell?.name ?? skill?.name ?? link.skillId));
      text(card, `${n} · ${what}`, 35, 20, { size: 16, title: true, align: "left", width: 200, color: mine ? C.ally : C.enemy });
      const targets = link.targetUids.map((uid) => heroName(unitBy(uid)?.heroId ?? "")).filter(Boolean).join(", ");
      text(card, `${spell ? `Phép · ${sideLabel(link.side)}` : caster ? heroName(caster.heroId) : "?"}${targets ? ` → ${targets}` : ""}`, 35, -4, { size: 13, align: "left", width: 200, color: C.muted });
      text(card, i === 0 ? "Giải trước" : i === order.length - 1 ? "Giải sau" : "", 35, -26, { size: 12, align: "left", width: 200, color: C.teal });
    });
    if (state.priority) text(panel, `Quyền đáp: ${sideLabel(state.priority)}`, 0, -200, { size: 15, color: C.pick });
  };

  /**
   * Both benches: heroes picked but not on the board (to summon) and dead ones waiting to respawn. The other side's
   * face-down draft pick shows as a card back until it is summoned.
   */
  const drawBench = (state: GameState, me: Side, foe: Side, legal: Action[]): void => {
    const panel = skin(board, "panel", 330, 330, RIGHT_X, -110, 0.35);
    const summons = new Set(legal.filter((a) => a.type === "summon").map((a) => (a.type === "summon" ? a.heroId : "")));
    const chosen = picks.find((p) => p.field === "heroId")?.value;
    const waiting = (side: Side): { heroId: string; note: string; unit?: Unit }[] =>
      state.players[side].roster.flatMap((heroId) => {
        const unit = state.units.find((u) => u.side === side && u.heroId === heroId && !u.token);
        if (!unit) return [{ heroId, note: "Chưa gọi" }];
        if (unit.respawnRound !== null) return [{ heroId, note: `Hồi sinh V${unit.respawnRound}`, unit }];
        return [];
      });
    text(panel, `DỰ BỊ ĐỐI THỦ`, -60, 140, { size: 14, title: true, color: C.enemy });
    waiting(foe).forEach((w, i) => {
      const x = -120 + i * 60;
      const secret = hidden[foe]?.heroId === w.heroId && !w.unit;
      const foeSlot = skin(panel, "slot-enemy", 54, 54, x, 100, 0.25);
      if (!secret) peekAt(foeSlot, () => (w.unit ? { kind: "unit", uid: w.unit.uid } : { kind: "hero", heroId: w.heroId, side: foe }));
      if (secret) drawCardBack(panel, 36, x, 100);
      else image(panel, `art/heroes/${w.heroId}/portrait`, 48, 48, x, 100);
      if (w.unit) text(panel, `V${w.unit.respawnRound}`, x, 100, { size: 16, title: true, color: C.pick });
    });
    const secret = hidden[foe];
    if (secret && !state.units.some((u) => u.side === foe && u.heroId === secret.heroId)) {
      text(panel, `Úp: 1 trong ${secret.candidates.map(heroName).join(", ")}`, 0, 62, { size: 12, color: C.pick, width: 300 });
    }
    text(panel, "ĐỘI DỰ BỊ", -90, 30, { size: 16, title: true, color: C.ally });
    waiting(me).forEach((w, i) => {
      const x = -124 + i * 62;
      const y = -30;
      const can = summons.has(w.heroId) && !w.unit;
      const frame = chosen === w.heroId ? "slot-gold" : can ? "slot-teal" : "slot-ally";
      const holder = skin(panel, frame, 58, 58, x, y, 0.25);
      image(holder, `art/heroes/${w.heroId}/portrait`, 52, 52, 0, 0);
      if (w.unit) text(holder, `V${w.unit.respawnRound}`, 0, 0, { size: 16, title: true, color: C.pick });
      text(panel, heroName(w.heroId), x, y - 42, { size: 11, title: true });
      text(panel, w.unit ? "chờ hồi" : "chưa gọi", x, y - 58, { size: 10, color: C.muted });
      peekAt(holder, () => (w.unit ? { kind: "unit", uid: w.unit.uid } : { kind: "hero", heroId: w.heroId, side: me }));
      if (can) onTap(holder, () => ((selection = { kind: "summon" }), (picks = [{ field: "heroId", value: w.heroId }]), advance()));
    });
  };

  /** What a card shows, for the code-drawn frames (ui/card.ts). */
  const faceOf = (card: Card): CardFace => {
    if (card.kind === "skill") {
      const skill = skillOf(card.skillId);
      const owner = skillHero(card.skillId);
      const cost = typeof skill?.cost === "number" ? Math.max(0, skill.cost - (card.discount ?? 0)) : "?";
      const extra = `${card.temp ? " · tạm" : ""}${card.shell ? " · Vỏ" : ""}${card.stolen ? " · cướp" : ""}`;
      return {
        theme: skill?.speed === "quick" ? "skill-quick" : "skill",
        art: `art/heroes/${owner}/${(skill?.slot ?? "q").toLowerCase()}`,
        name: skill?.name ?? card.skillId,
        type: `${skill?.speed === "quick" ? "Chiêu Quick" : "Chiêu"} · ${heroName(card.heroId)}${extra}`,
        desc: explain(SKILL_TEXT[card.skillId], statsOf(card.heroId), "short"),
        mana: cost,
        key: skill?.slot,
        quick: skill?.speed === "quick",
        hero: `art/heroes/${card.heroId}/portrait`,
      };
    }
    if (card.kind === "attack") return { theme: "basic", art: "art/cards/basic-attack", name: "Đánh Thường", type: card.temp ? "Đòn đánh · tạm" : "Đòn đánh", desc: "Đánh kẻ đối diện (Xạ thủ: bất kỳ địch) bằng Công của tướng.", mana: 0 };
    if (card.kind === "spell") {
      const spell = host.spells.get(card.spellId);
      const quick = spell?.speed === "quick";
      return {
        theme: quick ? "spell-quick" : "spell-normal",
        art: `art/cards/${card.spellId}`,
        name: spell?.name ?? card.spellId,
        type: quick ? "Phép · Nhanh" : "Phép · Thường",
        desc: SKILL_TEXT[`spell:${card.spellId}`],
        mana: typeof spell?.cost === "number" ? spell.cost : "?",
        quick,
      };
    }
    const item = host.items.get(card.itemId);
    // Item art keeps the item id as its file name (art/items/components|combined/<id>.png); the text lists its stats.
    const STAT: Record<string, string> = { ad: "Công", ap: "Phép", armor: "Giáp", mr: "Kháng phép", maxHp: "Máu", attackSpeed: "Tốc đánh" };
    const stats = Object.entries(item?.stats ?? {})
      .filter(([, v]) => typeof v === "number" && v !== 0)
      .map(([k, v]) => `+${k === "attackSpeed" ? `${Math.round((v as number) * 100)}%` : v} ${STAT[k] ?? k}`)
      .join(", ");
    const effect = explain(SKILL_TEXT[`item:${card.itemId}`], null);
    return {
      theme: item?.component ? "item" : "item-combined",
      art: `art/cards/${card.itemId}`,
      name: item?.name ?? card.itemId,
      type: item?.component ? "Mảnh ghép" : "Đồ hoàn chỉnh",
      desc: [stats, effect && effect !== "Không có nội tại." ? effect : ""].filter(Boolean).join(". ") || undefined,
      mana: 0,
    };
  };

  const drawHand = (state: GameState, side: Side, legal: Action[]): void => {
    const hiddenHand = personSide !== null && side !== personSide;
    const hand = state.players[side].hand;
    const playable = new Set(
      legal.flatMap((a) =>
        a.type === "combine" ? a.cardIds : (a.type === "skill" || a.type === "attack" || a.type === "spell" || a.type === "equip") && a.cardId ? [a.cardId] : [],
      ),
    );
    text(board, `Tay ${hand.length}/${RULES.handLimit}`, -560, HAND_Y + 20, { size: 20, title: true, color: C.gold });
    text(board, `Bộ bài ${state.players[side].deck.length}`, -560, HAND_Y - 14, { size: 16, color: C.muted });
    const w = HAND_CARD_W;
    const h = w * 1.4;
    hand.forEach((card, i) => {
      if (flying.has(card.cid)) return;
      const x = handX(hand.length, i);
      const selected = selection?.kind === "card" && selection.cardId === card.cid;
      const can = playable.has(card.cid);
      const y = selected ? HAND_Y + 24 : HAND_Y;
      // A glow behind a playable or selected card.
      if (selected || can) rect(board, w + 10, h + 10, x, y, alpha(selected ? C.pick : C.teal, selected ? 230 : 150), undefined, 14);
      const node = hiddenHand ? drawCardBack(board, w, x, y) : drawCard(board, faceOf(card), w, x, y);
      if (!hiddenHand) peekAt(node, () => ({ kind: "card", card, side }));
      const discarding = !!legal.find((a) => a.type === "discard") || (S().pendingDiscard?.side === side && match.controlled() === side);
      if (discarding && !isTempCard(card)) {
        if (discardPick.has(card.cid)) rect(board, w + 10, h + 10, x, y, alpha(C.enemy, 200), undefined, 14).setSiblingIndex(node.getSiblingIndex());
        onTap(node, () => {
          if (discardPick.has(card.cid)) discardPick.delete(card.cid);
          else discardPick.add(card.cid);
          render();
        });
      } else if (can) onTap(node, () => ((selection = selected ? null : { kind: "card", cardId: card.cid }), (picks = []), (notice = ""), advance()));
    });
  };

  /** A dim veil over the board behind a modal (taps on it do nothing). */
  const veil = (): void => {
    const node = rect(board, 1920, 1080, 0, 0, alpha(C.bg, 150));
    onTap(node, () => undefined);
  };

  const drawControls = (legal: Action[], cands: Action[], field: string | null, types: Set<string>): void => {
    const has = (type: Action["type"]) => legal.find((a) => a.type === type);
    const side = match.controlled();
    const state = S();
    const passAction = has("pass");
    const endAction = has("endTurn");
    const skip = has("skipSummon");
    // End-Phase discard (hand limit 6): pick exactly `count` cards in the hand, then confirm.
    const pending = state.pendingDiscard;
    if (pending && pending.side === side) {
      const panel = skin(board, "panel", 640, 120, BOARD_X, -250, 0.35);
      rect(panel, 600, 84, 0, 0, alpha(C.bg, 235), undefined, 10);
      text(panel, `Tay tối đa ${RULES.handLimit} lá: chọn ${pending.count} lá để bỏ xuống Mộ (đã chọn ${discardPick.size})`, -60, 14, { size: 18, title: true, width: 440 });
      const ready = discardPick.size === pending.count;
      button(panel, "Bỏ lá đã chọn", 200, 46, 190, -18, () => {
        const cardIds = [...discardPick];
        discardPick = new Set();
        play({ type: "discard", cardIds });
      }, "danger", ready);
    } else if (discardPick.size) discardPick = new Set();
    // Draw Phase choice (owner, 2026-12-02): a skill card + a basic attack for one own living hero, or 2 cards from the deck.
    const draws = legal.filter((a): a is Extract<Action, { type: "chooseDraw" }> => a.type === "chooseDraw");
    if (draws.length > 0) {
      const options = [
        ...draws.flatMap((a) => (a.choice.kind === "skill" ? [{ label: `Rút chiêu + đánh: ${heroName(a.choice.heroId)}`, action: a }] : [])),
        ...draws.flatMap((a) => (a.choice.kind === "deck" ? [{ label: `Rút ${RULES.deckDraw} lá`, action: a }] : [])),
      ];
      veil();
      const h = 110 + options.length * 54;
      const top = 220;
      const panel = skin(board, "panel", 600, h, BOARD_X, top + 30 - ((options.length - 1) * 54) / 2, 0.35);
      rect(panel, 560, h - 40, 0, 0, alpha(C.bg, 235), undefined, 10);
      text(board, "Draw Phase: chọn cách rút bài", BOARD_X, top + 60, { size: 22, title: true });
      options.forEach((o, i) => button(board, o.label, 520, 46, BOARD_X, top - i * 54, () => play(o.action), o.action.choice.kind === "deck" ? "primary" : "gold"));
    }
    const standby = has("endStandby");
    if (standby) button(board, "Vào Main Phase", 300, 50, RIGHT_X, -270, () => play(standby), "gold");
    // Bottom-right buttons.
    if (endAction) button(board, "Kết thúc lượt", 300, 60, RIGHT_X, -330, () => play(endAction), "primary");
    else if (skip) button(board, "Không triệu hồi", 300, 60, RIGHT_X, -330, () => play(skip), "ghost");
    else button(board, side ? "Đang chọn…" : "Đối thủ đang đi…", 300, 60, RIGHT_X, -330, () => undefined, "ghost", false);
    button(board, "Menu", 140, 44, RIGHT_X + 80, -410, leave, "ghost");
    if (selection && selection.kind !== "summon") button(board, "Huỷ", 140, 44, RIGHT_X - 80, -410, () => (reset(), render()), "danger");

    // The chain prompt in the middle of the board: the person holds priority on an open chain.
    if (passAction && state.chain.length > 0 && !selection) {
      const top = state.chain.at(-1);
      const theirs = top && top.side !== side;
      veil();
      const modal = skin(board, "panel", 640, 170, BOARD_X, BOARD_Y, 0.35);
      rect(modal, 600, 130, 0, 0, alpha(C.bg, 235), undefined, 10);
      text(modal, theirs ? "Đối thủ nối chuỗi, bạn có muốn phản ứng?" : "Đối thủ đã bỏ qua: giải chuỗi?", 0, 34, { size: 24, title: true });
      text(modal, "Lá Quick dùng được đang sáng trên tay", -120, -30, { size: 14, color: C.teal });
      button(modal, theirs ? "Bỏ qua" : "Giải chuỗi", 180, 50, 180, -30, () => play(passAction), "gold");
    }

    // Header over the board for the open choice.
    const ask: Record<string, string> = {
      casterUid: "Chọn tướng dùng chiêu",
      unitUid: "Chọn tướng để đeo đồ",
      attackerUid: "Chọn tướng đánh",
      targetUid: "Chọn mục tiêu hợp lệ",
      targetUids: "Chọn mục tiêu hợp lệ",
      innerTargetUids: "Chọn mục tiêu cho chiêu copy",
      lane: "Chọn đường để đặt tướng",
      heroId: "Chọn tướng ở Đội dự bị để triệu hồi úp",
    };
    if (field && field !== "spend" && types.size === 1 && cands[0]?.type !== "heroAction") {
      const pill = skin(board, "panel", 420, 56, BOARD_X, 400, 0.3);
      text(pill, ask[field] ?? "Chọn", 0, 0, { size: 20, title: true });
    }

    // A unit selection that mixes kinds (cardless attack, hero actions): one button per kind.
    if (types.size > 1 || (cands[0]?.type === "heroAction" && field) || (cands[0]?.type === "combine" && field)) {
      const options: { label: string; picksTo: () => void }[] = [];
      for (const a of cands) {
        if (a.type === "attack" && !options.some((o) => o.label === "Đánh không lá")) options.push({ label: "Đánh không lá", picksTo: () => narrowTo("attack") });
        if (a.type === "equip" && !options.some((o) => o.label === "Đeo cho một tướng")) options.push({ label: "Đeo cho một tướng", picksTo: () => narrowTo("equip") });
        if (a.type === "combine") {
          const [x, y] = a.cardIds.map((cid) => findCard(cid));
          const result = x?.kind === "item" && y?.kind === "item" ? recipeResult(host, x.itemId, y.itemId) : null;
          const label = `Ghép ${cardLabel(x)} + ${cardLabel(y)} → ${result?.name ?? "?"}`;
          if (!options.some((o) => o.label === label)) options.push({ label, picksTo: () => play(a) });
        }
        if (a.type === "heroAction") {
          const unit = unitBy(a.unitUid);
          const name = unit ? (host.heroes.get(unit.heroId)?.actions?.find((h) => h.id === a.actionId)?.name ?? a.actionId) : a.actionId;
          // An argument is a card, a unit or a plain choice (Pyrra's "rattler" / "cannon").
          const argLabel = (arg: string): string => {
            const card = findCard(arg);
            if (card) return cardLabel(card);
            const u = unitBy(arg);
            return u ? heroName(u.heroId) : arg;
          };
          const label = a.args.length ? `${name}: ${a.args.map(argLabel).join(" → ")}` : name;
          if (!options.some((o) => o.label === label)) options.push({ label, picksTo: () => play(a) });
        }
      }
      const shownOptions = options.slice(0, 7);
      veil();
      const h = 80 + shownOptions.length * 54;
      const panel = skin(board, "panel", 600, h, BOARD_X, 220 - ((shownOptions.length - 1) * 54) / 2, 0.35);
      rect(panel, 560, h - 40, 0, 0, alpha(C.bg, 235), undefined, 10);
      shownOptions.forEach((o, i) => button(board, o.label, 520, 46, BOARD_X, 220 - i * 54, o.picksTo, "gold"));
    }

    // A chosen-cost skill: one button per amount.
    if (field === "spend") {
      const amounts = [...new Set(cands.map((a) => (a.type === "skill" ? (a.spend ?? 0) : 0)))].sort((p, q) => p - q);
      veil();
      const modal = skin(board, "panel", 640, 170, BOARD_X, BOARD_Y, 0.35);
      rect(modal, 600, 130, 0, 0, alpha(C.bg, 235), undefined, 10);
      text(modal, "Chọn số mana chi", 0, 36, { size: 22, title: true });
      amounts.forEach((n, i) => button(modal, `${n}`, 100, 50, (i - (amounts.length - 1) / 2) * 112, -26, () => pick("spend", String(n)), "gold"));
    }
  };

  /** Keeps only one kind of action in the current unit selection. */
  const narrowTo = (type: Action["type"]): void => {
    onlyType = type;
    picks = [];
    advance();
  };
  const findCard = (cid: string): Card | undefined => {
    for (const side of ["A", "B"] as const) {
      const p = S().players[side];
      const card = [...p.hand, ...p.grave].find((c) => c.cid === cid);
      if (card) return card;
    }
    return undefined;
  };

  /** A banner across the board naming the card just played (skill icon, hero, skill), fading after a moment. */
  const banner = (change: Change): void => {
    const { action, before, side } = change;
    let title = "";
    let sub = "";
    let icon: string | null = null;
    if (action.type === "skill") {
      const card = before.players[side].hand.find((c) => c.cid === action.cardId);
      const skill = card?.kind === "skill" ? skillOf(card.skillId) : undefined;
      const caster = before.units.find((u) => u.uid === action.casterUid);
      if (!skill || !caster) return;
      title = skill.name;
      sub = `${heroName(caster.heroId)} · ${skill.slot}${skill.speed === "quick" ? " · Quick" : ""}`;
      icon = `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}`;
    } else if (action.type === "spell") {
      const card = before.players[side].hand.find((c) => c.cid === action.cardId);
      const spell = card?.kind === "spell" ? host.spells.get(card.spellId) : undefined;
      if (!spell) return;
      title = spell.name;
      sub = `Phép · ${spell.speed === "quick" ? "Nhanh" : "Thường"}`;
      icon = `art/cards/${spell.id}`;
    } else if (action.type === "attack") {
      const attacker = before.units.find((u) => u.uid === action.attackerUid);
      if (!attacker) return;
      title = action.cardId ? "Đánh thường" : "Đánh không lá";
      sub = heroName(attacker.heroId);
    } else return;
    const node = box("banner", fx, 700, 110, BOARD_X, 300);
    const color = side === bottomSide() ? C.ally : C.enemy;
    rect(node, 700, 100, 0, 0, alpha(C.bg, 225), color, 14, 3);
    if (icon) image(node, icon, 84, 84, -290, 0);
    text(node, title, icon ? 40 : 0, 14, { size: 36, title: true, color: C.gold });
    text(node, sub, icon ? 40 : 0, -26, { size: 20, color });
    void engineOf(fx).after(1.6, (t) => {
      if (t >= 1 && node.isValid) node.destroy();
    });
  };

  /** Cards whose own node is hidden while a copy of them flies (drawn or played). */
  const flying = new Set<string>();

  /** Moves a node to a point and scale over `secs`, resolving when it lands. */
  const glide = (node: Node, x: number, y: number, scale: number, secs: number): Promise<void> =>
    new Promise((resolve) => {
      tween(node)
        .to(secs, { position: new Vec3(x, y, 0), scale: new Vec3(scale, scale, 1) }, { easing: "cubicOut" })
        .call(() => resolve())
        .start();
    });

  /**
   * A card played from a hand (owner, 2026-11-30): it rises from the hand to the middle of the board, shows big for a
   * moment, then shrinks into the chain panel. The opponent's card flies from its hand on top and turns face up.
   */
  const animatePlay = async (change: Change): Promise<void> => {
    const { action, before, side } = change;
    const cardId = action.type === "skill" || action.type === "spell" || action.type === "equip" ? action.cardId : action.type === "attack" ? action.cardId : null;
    if (!cardId) return;
    const hand = before.players[side].hand;
    const index = hand.findIndex((c) => c.cid === cardId);
    const card = hand[index];
    if (!card) return;
    const mine = side === bottomSide();
    const from = mine ? { x: handX(hand.length, index), y: HAND_Y } : { x: BOARD_X, y: 522 };
    flying.add(cardId);
    render();
    const node = drawCard(fx, faceOf(card), HAND_CARD_W, from.x, from.y);
    node.setScale(mine ? 1 : 0.2, mine ? 1 : 0.2, 1);
    await glide(node, SHOWCASE.x, SHOWCASE.y, 1.5, ANIM.toShowcase);
    await new Promise((r) => setTimeout(r, ANIM.hold * 1000));
    if (action.type === "equip") {
      const unit = before.units.find((u) => u.uid === action.unitUid);
      const to = unit ? slotOf(unit.side, unit.lane) : CHAIN_TOP;
      await glide(node, to.x, to.y, 0.3, ANIM.toChain);
    } else await glide(node, CHAIN_TOP.x, CHAIN_TOP.y, 0.45, ANIM.toChain);
    node.destroy();
    flying.delete(cardId);
  };

  /** Cards that entered the viewer's hand (drawn, rewards, a mage's card): each flies from the deck, one after another. */
  const animateDraws = async (change: Change): Promise<void> => {
    const me = bottomSide();
    const hiddenHand = personSide !== null && me !== personSide;
    const old = new Set(change.before.players[me].hand.map((c) => c.cid));
    const hand = match.world.state.players[me].hand;
    const fresh = hand.filter((c) => !old.has(c.cid));
    if (fresh.length === 0) return;
    for (const c of fresh) flying.add(c.cid);
    render();
    for (const c of fresh) {
      const i = hand.findIndex((h) => h.cid === c.cid);
      const node = hiddenHand ? drawCardBack(fx, HAND_CARD_W, PILE_X, -230) : drawCard(fx, faceOf(c), HAND_CARD_W, PILE_X, -230);
      node.setScale(0.55, 0.55, 1);
      await glide(node, handX(hand.length, i), HAND_Y, 1, ANIM.draw);
      node.destroy();
      flying.delete(c.cid);
      render();
    }
  };

  /** Plays a change: the played card's flight, the effects over the state before it, then the new state and the draws. */
  const onChange = (change: Change): void => {
    // A change that made the selection impossible (a bot acted, a card left the hand) clears it.
    const hands = [...match.world.state.players.A.hand, ...match.world.state.players.B.hand];
    if (selection?.kind === "card" && !hands.some((c) => c.cid === (selection as { cardId: string }).cardId)) reset();
    const hits = change.events.some(
      (e) => e.type === "damageDealt" || e.type === "healed" || e.type === "shielded" || e.type === "skillResolved" || e.type === "basicAttack" || e.type === "spellResolved",
    );
    const after = match.world.state;
    locked = true;
    shown = structuredClone(change.before);
    render();
    const run = async (): Promise<void> => {
      await animatePlay(change);
      banner(change);
      if (hits) {
        render();
        await playChangeFx({ host, layer: fx, shown: shown as GameState, slot: slotOf, redraw: render }, change.events, after).catch((err) =>
          console.warn("[vfx] change failed", err),
        );
      }
      shown = null;
      render();
      await animateDraws(change);
      await pause(hits ? PAUSE_AFTER_EFFECTS_MS : PAUSE_AFTER_PLAY_MS);
    };
    match.hold(run().catch((err) => console.warn("[anim] change failed", err)));
  };
  match.onChange(onChange);
  render();
};
