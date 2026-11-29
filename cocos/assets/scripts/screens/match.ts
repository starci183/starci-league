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
import type { Node } from "cc";
import type { Action } from "../shared/bot/index";
import type { HiddenPick } from "../shared/draft";
import { RULES, TOKEN_LANE, type Card, type ChainLink, type GameState, type Side, type Unit } from "../shared/engine/index";
import type { Change, LocalMatch } from "../net/local-match";
import { engineOf } from "../vfx/particles";
import { playChangeFx } from "./match-fx";
import { C, alpha, bar, box, button, clear, image, onTap, rect, skin, text } from "../ui/kit";
import { drawCard, drawCardBack, type CardFace } from "../ui/card";
import { SKILL_TEXT } from "../data/skill-text";
import { Color } from "cc";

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
  const fx = box("fx", root, 1920, 1080);
  /** The state shown while a change's effects play (HP drops beat by beat); null shows the live state. */
  let shown: GameState | null = null;
  const S = (): GameState => shown ?? match.world.state;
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

  const heroName = (heroId: string): string => host.heroes.get(heroId)?.name ?? heroId;
  const skillOf = (skillId: string) => host.skills.get(skillId);
  const unitBy = (uid: string): Unit | undefined => S().units.find((u) => u.uid === uid);
  const bottomSide = (): Side => (match.mode.kind === "hotseat" ? (match.controlled() ?? S().turn) : "A");
  const sideLabel = (side: Side): string =>
    match.mode.kind === "bot" ? (side === "A" ? "Bạn" : "Bot") : match.mode.kind === "watch" ? `Bot ${side}` : `Người chơi ${side}`;
  const cardLabel = (card: Card | undefined): string => {
    if (!card) return "?";
    if (card.kind === "skill") return `${heroName(card.heroId)} · ${skillOf(card.skillId)?.name ?? card.skillId}`;
    if (card.kind === "attack") return "Đánh thường";
    if (card.kind === "gold") return "Vàng";
    return host.items.get(card.itemId)?.name ?? card.itemId;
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
      return preferPlain(legal.filter((a) => (a.type === "skill" || a.type === "attack") && a.cardId === cardId));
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
    // While effects play, nothing is clickable.
    const legal = shown ? [] : match.legal();
    if (!selection && state.phase === "summon" && legal.some((a) => a.type === "summon")) selection = { kind: "summon" };
    const cands = narrow(baseCandidates(legal), picks);
    const types = new Set(cands.map((a) => a.type));
    const field = types.size === 1 ? openField(cands) : null;

    // Units (and empty slots for a summon) the person may click for the open field.
    const clickUnits = new Map<string, () => void>();
    const clickLanes = new Map<number, () => void>();
    if (field && (field === "casterUid" || field === "attackerUid" || field === "targetUid")) {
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
      const open = state.openLanes.includes(lane as never);
      for (const [row, side] of [["top", foe], ["bottom", me]] as const) {
        const unit = state.units.find((u) => u.side === side && u.lane === lane);
        const y = ROW_Y[row];
        if (unit) drawUnit(unit, laneX(lane), y, side === me, clickUnits.get(unit.uid));
        else if (side === me && clickLanes.has(lane)) {
          const slot = skin(board, "slot-gold", PORTRAIT + 12, PORTRAIT + 12, laneX(lane), y, 0.4);
          text(slot, "Đặt ở đây", 0, 0, { size: 20, title: true, color: C.pick });
          onTap(slot, clickLanes.get(lane) as () => void);
        }
        const plate = rect(board, 96, 26, laneX(lane), y - 118, alpha(C.bg, 220), open ? C.gold : C.line, 12, 1);
        text(plate, open ? `Đường ${lane + 1}` : "Chưa mở", 0, 0, { size: 14, title: true, color: open ? C.gold : C.muted });
      }
    }
    // Tokens in each side's summon slot.
    for (const unit of state.units.filter((u) => u.token)) {
      const p = slotOf(unit.side, TOKEN_LANE);
      drawUnit(unit, p.x, p.y, unit.side === me, clickUnits.get(unit.uid), 84);
    }

    drawPiles(state, me, foe);
    drawInspector(state);
    drawLog(state);
    drawChain(state);
    drawBench(state, me, foe, legal);
    drawHand(state, me, legal);
    drawControls(legal, cands, field, types);

    if (notice) text(board, notice, BOARD_X, -300, { size: 24, color: C.enemy, width: 900 });
    if (state.winner) {
      const veil = rect(board, 1920, 1080, 0, 0, alpha(C.bg, 210));
      const won = match.mode.kind === "bot" ? (state.winner === "A" ? "Bạn thắng!" : "Bot thắng") : `${sideLabel(state.winner)} thắng!`;
      image(veil, match.mode.kind === "bot" && state.winner === "B" ? "skin/ornament/defeat-wings" : "skin/ornament/victory-wings", 1200, 300, 0, 60);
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
    const turnText = state.phase === "summon" ? "TRIỆU HỒI ÚP" : state.phase === "over" ? "HẾT TRẬN" : state.turn === me ? (match.mode.kind === "bot" ? "LƯỢT CỦA BẠN" : `LƯỢT ${sideLabel(me).toUpperCase()}`) : `LƯỢT ${sideLabel(foe).toUpperCase()}`;
    const pill = rect(board, 260, 34, BOARD_X, 445, alpha(C.teal, 60), C.teal, 16, 2);
    text(pill, turnText, 0, 0, { size: 16, title: true, color: C.teal });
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
    if (dead) {
      rect(holder, size, size, 0, 0, alpha(C.bg, 200), undefined, 4);
      text(holder, `Hồi sinh\nvòng ${unit.respawnRound}`, 0, 0, { size: 17, width: size - 10, color: C.muted });
    }
    text(board, unit.token ? `${heroName(unit.heroId)}` : heroName(unit.heroId), x, y + size / 2 + 20, { size: 18, title: true });
    hpBar(board, unit, 150, 12, x, y - size / 2 - 16, mine ? C.teal : C.enemy);
    const sh = unit.shield + (unit.shieldPhysical ?? 0) + (unit.shieldMagic ?? 0);
    text(board, `${Math.round(unit.hp)}/${unit.base.maxHp}${sh > 0 ? ` +${Math.round(sh)}` : ""}`, x, y - size / 2 - 34, { size: 14 });
    // The unit's own statuses (purple) and stacks (amber) in a row above it (owner, 2026-11-29); effects that belong
    // to the slot (lane) go in a row under the slot, drawn by drawSlotMarks once the engine has lane effects.
    const marks: { label: string; color: Color }[] = [
      ...unit.statuses.map((s) => ({ label: `${host.statuses.get(s.id)?.name ?? s.id}${s.turns > 99 ? "" : ` ${s.turns}`}`, color: STATUS_CHIP })),
      ...Object.entries(unit.stacks).filter(([, n]) => n > 0).map(([k, n]) => ({ label: `${stackName(k)} ${n}`, color: STACK_CHIP })),
    ].slice(0, 4);
    const chipW = 74;
    marks.forEach((m, i) => {
      const cx = x + (i - (marks.length - 1) / 2) * (chipW + 4);
      const chip = rect(board, chipW, 22, cx, y + size / 2 + 46, alpha(C.bg, 230), m.color, 6, 1.5);
      text(chip, m.label, 0, 0, { size: 12, color: m.color });
    });
    onTap(holder, click ?? (() => ((inspected = unit.uid), render())));
  };

  const drawPiles = (state: GameState, me: Side, foe: Side): void => {
    const pile = (y: number, label: string, count: number, top: Card | undefined, back: boolean): void => {
      const holder = skin(board, "slot-steel", 84, 112, PILE_X, y, 0.3);
      if (back && count > 0) drawCardBack(holder, 72, 0, 0);
      else if (top) drawCard(holder, faceOf(top), 72, 0, 0);
      const badge = rect(holder, 44, 26, 0, -44, alpha(C.bg, 230), C.gold, 10, 1);
      text(badge, String(count), 0, 0, { size: 18, title: true, color: C.text });
      text(board, label, PILE_X, y - 70, { size: 13, color: C.muted });
    };
    pile(320, "Bộ bài đối thủ", state.players[foe].deck.length, undefined, true);
    pile(170, "Mộ đối thủ", state.players[foe].grave.length, state.players[foe].grave.at(-1), false);
    pile(-80, "Mộ của bạn", state.players[me].grave.length, state.players[me].grave.at(-1), false);
    pile(-230, "Bộ bài bạn", state.players[me].deck.length, undefined, true);
  };

  const drawInspector = (state: GameState): void => {
    const panel = skin(board, "panel", 330, 760, LEFT_X, 120, 0.35);
    const unit = inspected ? state.units.find((u) => u.uid === inspected) : undefined;
    if (!unit) {
      text(panel, "Chọn một tướng để xem", 0, 0, { size: 18, color: C.muted });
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
      const caster = unitBy(link.casterUid);
      const skill = link.attack ? null : skillOf(link.skillId);
      if (skill) image(card, `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}`, 60, 60, -105, 0);
      else image(card, "skin/card/card-basic", 44, 62, -105, 0);
      const what = link.attack ? (link.attack.cardless ? "Đánh không lá" : "Đánh thường") : (skill?.name ?? link.skillId);
      text(card, `${n} · ${what}`, 35, 20, { size: 16, title: true, align: "left", width: 200, color: mine ? C.ally : C.enemy });
      const targets = link.targetUids.map((uid) => heroName(unitBy(uid)?.heroId ?? "")).filter(Boolean).join(", ");
      text(card, `${caster ? heroName(caster.heroId) : "?"}${targets ? ` → ${targets}` : ""}`, 35, -4, { size: 13, align: "left", width: 200, color: C.muted });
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
      skin(panel, "slot-enemy", 54, 54, x, 100, 0.25);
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
        desc: SKILL_TEXT[card.skillId],
        mana: cost,
        key: skill?.slot,
        quick: skill?.speed === "quick",
      };
    }
    if (card.kind === "attack") return { theme: "basic", art: "art/cards/basic-attack", name: "Đánh Thường", type: "Đòn đánh", desc: "Đánh kẻ đối diện (Xạ thủ: bất kỳ địch) bằng Công của tướng.", mana: 0 };
    if (card.kind === "gold") return { theme: "gold", art: "art/cards/gold", name: "Vàng", type: "Thẻ vàng", desc: "Nhận vàng để ghép đồ.", mana: 0 };
    const item = host.items.get(card.itemId);
    return { theme: item?.component ? "item" : "item-combined", name: item?.name ?? card.itemId, type: item?.component ? "Mảnh ghép" : "Đồ hoàn chỉnh", mana: 0 };
  };

  const drawHand = (state: GameState, side: Side, legal: Action[]): void => {
    const hiddenHand = match.mode.kind === "bot" && side !== "A";
    const hand = state.players[side].hand;
    const playable = new Set(legal.flatMap((a) => ((a.type === "skill" || a.type === "attack") && a.cardId ? [a.cardId] : [])));
    text(board, `Tay ${hand.length}/${RULES.handLimit}`, -560, HAND_Y + 20, { size: 20, title: true, color: C.gold });
    text(board, `Bộ bài ${state.players[side].deck.length}`, -560, HAND_Y - 14, { size: 16, color: C.muted });
    const w = 130;
    const h = w * 1.4;
    const gap = Math.min(140, 900 / Math.max(1, hand.length));
    hand.forEach((card, i) => {
      const x = BOARD_X + (i - (hand.length - 1) / 2) * gap;
      const selected = selection?.kind === "card" && selection.cardId === card.cid;
      const can = playable.has(card.cid);
      const y = selected ? HAND_Y + 24 : HAND_Y;
      // A glow behind a playable or selected card.
      if (selected || can) rect(board, w + 10, h + 10, x, y, alpha(selected ? C.pick : C.teal, selected ? 230 : 150), undefined, 14);
      const node = hiddenHand ? drawCardBack(board, w, x, y) : drawCard(board, faceOf(card), w, x, y);
      if (can) onTap(node, () => ((selection = selected ? null : { kind: "card", cardId: card.cid }), (picks = []), (notice = ""), advance()));
    });
  };

  const drawControls = (legal: Action[], cands: Action[], field: string | null, types: Set<string>): void => {
    const has = (type: Action["type"]) => legal.find((a) => a.type === type);
    const side = match.controlled();
    const state = S();
    const passAction = has("pass");
    const endAction = has("endTurn");
    const skip = has("skipSummon");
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
      const modal = skin(board, "panel", 640, 150, BOARD_X, BOARD_Y, 0.35);
      text(modal, theirs ? "Đối thủ nối chuỗi, bạn có muốn phản ứng?" : "Đối thủ đã bỏ qua: giải chuỗi?", 0, 34, { size: 24, title: true });
      text(modal, "Lá Quick dùng được đang sáng trên tay", -120, -30, { size: 14, color: C.teal });
      button(modal, theirs ? "Bỏ qua" : "Giải chuỗi", 180, 50, 180, -30, () => play(passAction), "gold");
    }

    // Header over the board for the open choice.
    const ask: Record<string, string> = {
      casterUid: "Chọn tướng dùng chiêu",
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
    if (types.size > 1 || (cands[0]?.type === "heroAction" && field)) {
      const options: { label: string; picksTo: () => void }[] = [];
      for (const a of cands) {
        if (a.type === "attack" && !options.some((o) => o.label === "Đánh không lá")) options.push({ label: "Đánh không lá", picksTo: () => narrowTo("attack") });
        if (a.type === "heroAction") {
          const unit = unitBy(a.unitUid);
          const name = unit ? (host.heroes.get(unit.heroId)?.actions?.find((h) => h.id === a.actionId)?.name ?? a.actionId) : a.actionId;
          const label = a.args.length ? `${name}: ${a.args.map((cid) => cardLabel(findCard(cid))).join(" → ")}` : name;
          if (!options.some((o) => o.label === label)) options.push({ label, picksTo: () => play(a) });
        }
      }
      options.slice(0, 7).forEach((o, i) => button(board, o.label, 520, 46, BOARD_X, 220 - i * 54, o.picksTo, "gold"));
    }

    // A chosen-cost skill: one button per amount.
    if (field === "spend") {
      const amounts = [...new Set(cands.map((a) => (a.type === "skill" ? (a.spend ?? 0) : 0)))].sort((p, q) => p - q);
      const modal = skin(board, "panel", 640, 150, BOARD_X, BOARD_Y, 0.35);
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

  /** Plays a change's effects over the state before it, then shows the new state. */
  const onChange = (change: Change): void => {
    banner(change);
    // A change that made the selection impossible (a bot acted, a card left the hand) clears it.
    const hands = [...match.world.state.players.A.hand, ...match.world.state.players.B.hand];
    if (selection?.kind === "card" && !hands.some((c) => c.cid === (selection as { cardId: string }).cardId)) reset();
    const hits = change.events.some((e) => e.type === "damageDealt" || e.type === "healed" || e.type === "shielded" || e.type === "skillResolved" || e.type === "basicAttack");
    if (!hits) {
      render();
      return;
    }
    shown = structuredClone(change.before);
    const after = match.world.state;
    render();
    const done = playChangeFx({ host, layer: fx, shown, slot: slotOf, redraw: render }, change.events, after)
      .catch((err) => console.warn("[vfx] change failed", err))
      .then(() => {
        shown = null;
        render();
      });
    match.hold(done);
  };
  match.onChange(onChange);
  render();
};
