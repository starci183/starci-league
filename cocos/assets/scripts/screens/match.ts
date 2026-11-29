// The match screen: five lanes (enemy row on top, ally row below), the hand, the open chain, the log and the buttons.
// It knows no hero: every choice it offers comes from the legal actions of the shared bot module, so a new hero or
// skill works here without a line of client code. The screen is rebuilt from the state after every change.
import type { Node } from "cc";
import type { Action } from "../shared/bot/index";
import { RULES, type Card, type GameState, type Side, type Unit } from "../shared/engine/index";
import type { Change, LocalMatch } from "../net/local-match";
import { engineOf } from "../vfx/particles";
import { playChangeFx } from "./match-fx";
import { C, alpha, bar, box, button, clear, image, onTap, rect, skin, text } from "../ui/kit";

/** x of a lane's centre; lanes run 0–4 from left to right. */
export const laneX = (lane: number): number => (lane - 2) * 220 - 40;
export const ROW_Y: Record<"top" | "bottom", number> = { top: 170, bottom: -110 };
export const SLOT_W = 170;
export const SLOT_H = 230;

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
  const plain = cands.filter((a) => a.type !== "skill" || a.innerTargetUids.length === 0);
  const plainKeys = new Set(plain.map((a) => (a.type === "skill" ? `${a.cardId}|${a.casterUid}|${keyOf(a, "targetUids")}|${a.spend ?? ""}` : "")));
  return cands.filter((a) => a.type !== "skill" || a.innerTargetUids.length === 0 || !plainKeys.has(`${a.cardId}|${a.casterUid}|${keyOf(a, "targetUids")}|${a.spend ?? ""}`));
};

type Selection = { kind: "card"; cardId: string } | { kind: "unit"; uid: string } | { kind: "summon" } | null;

/** Builds the match screen under `root` and keeps it in sync with the match until `onExit`. */
export const buildMatch = (root: Node, match: LocalMatch, onExit: () => void): void => {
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

  const heroName = (heroId: string): string => host.heroes.get(heroId)?.name ?? heroId;
  const skillOf = (skillId: string) => host.skills.get(skillId);
  const unitBy = (uid: string): Unit | undefined => S().units.find((u) => u.uid === uid);
  const bottomSide = (): Side => (match.mode.kind === "hotseat" ? (match.controlled() ?? S().turn) : "A");
  const cardLabel = (card: Card | undefined): string => {
    if (!card) return "?";
    if (card.kind === "skill") return `${heroName(card.heroId)} · ${skillOf(card.skillId)?.name ?? card.skillId}`;
    if (card.kind === "attack") return "Đánh thường";
    if (card.kind === "gold") return "Vàng";
    return host.items.get(card.itemId)?.name ?? card.itemId;
  };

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
    // A unit selection mixes cardless attacks and hero actions: the person first chooses which (buttons).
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
      // Own units with a cardless attack or a hero action are clickable to open them.
      for (const a of legal) {
        if (a.type === "attack" && a.cardId === null) clickUnits.set(a.attackerUid, () => ((selection = { kind: "unit", uid: a.attackerUid }), advance()));
        if (a.type === "heroAction") clickUnits.set(a.unitUid, () => ((selection = { kind: "unit", uid: a.unitUid }), advance()));
      }
    }

    // Header: round, turn, both sides' counters.
    rect(board, 1920, 1080, 0, 0, C.bg);
    image(board, "bg/board", 1920, 1080, 0, 0);
    rect(board, 1920, 1080, 0, 0, alpha(C.bg, 150));
    const turnText = state.phase === "summon" ? "Triệu hồi (chọn úp, lật cùng lúc)" : state.phase === "over" ? "Hết trận" : `Lượt của ${state.turn}`;
    text(board, `Vòng ${state.round} · ${turnText}`, 0, 505, { size: 30, title: true, color: C.gold });
    const sideInfo = (side: Side, y: number): void => {
      const p = state.players[side];
      const color = side === me ? C.ally : C.enemy;
      const who = match.mode.kind === "bot" ? (side === "A" ? "Bạn" : "Bot") : match.mode.kind === "watch" ? `Bot ${side}` : `Người chơi ${side}`;
      text(board, `${who} (${side}) · Mạng ${RULES.lives - p.livesLost}/${RULES.lives} · Mana ${p.mana}/${RULES.mana.max} · Tay ${p.hand.length} · Bộ ${p.deck.length} · Mộ ${p.grave.length}`, -350, y, { size: 22, color, align: "left", width: 1100 });
    };
    sideInfo(foe, 462);
    sideInfo(me, -250);

    // Lanes and units.
    for (let lane = 0; lane < 5; lane++) {
      const open = state.openLanes.includes(lane as never);
      if (open) skin(board, "panel-soft", SLOT_W + 30, 580, laneX(lane), 30, 0.4);
      else rect(board, SLOT_W + 30, 580, laneX(lane), 30, alpha(C.dark, 200), undefined, 14);
      text(board, open ? `Đường ${lane + 1}` : "Chưa mở", laneX(lane), 330, { size: 18, color: C.muted });
      for (const [row, side] of [["top", foe], ["bottom", me]] as const) {
        const unit = state.units.find((u) => u.side === side && u.lane === lane);
        const y = ROW_Y[row];
        if (unit) drawUnit(unit, laneX(lane), y, side === me, clickUnits.get(unit.uid));
        else if (side === me && clickLanes.has(lane)) {
          const slot = skin(board, "slot-gold", SLOT_W, SLOT_H, laneX(lane), y, 0.5);
          text(slot, "Đặt ở đây", 0, 0, { size: 22, color: C.pick });
          onTap(slot, clickLanes.get(lane) as () => void);
        }
      }
    }

    drawChain(790);
    drawLog();
    // During the summon the roster strip takes the hand's place.
    if (state.phase !== "summon") drawHand(me, legal);
    drawControls(legal, cands, field, types);

    if (notice) text(board, notice, 0, -270, { size: 24, color: C.enemy, width: 1000 });
    if (state.winner) {
      const veil = rect(board, 1920, 1080, 0, 0, alpha(C.bg, 210));
      const won = match.mode.kind === "bot" ? (state.winner === "A" ? "Bạn thắng!" : "Bot thắng") : match.mode.kind === "watch" ? `Bot ${state.winner} thắng!` : `Người chơi ${state.winner} thắng!`;
      image(veil, match.mode.kind === "bot" && state.winner === "B" ? "skin/ornament/defeat-wings" : "skin/ornament/victory-wings", 1200, 300, 0, 60);
      text(veil, won, 0, 60, { size: 72, title: true, color: C.gold });
      button(veil, "Về menu", 320, 80, 0, -80, leave, "gold");
    }
  };

  const drawUnit = (unit: Unit, x: number, y: number, mine: boolean, click?: () => void): void => {
    const dead = unit.respawnRound !== null;
    const card = skin(board, click ? "slot-gold" : mine ? "slot-ally" : "slot-enemy", SLOT_W, SLOT_H, x, y, 0.5);
    image(card, `art/heroes/${unit.heroId}/card`, SLOT_W - 26, SLOT_H - 74, 0, 22);
    if (dead) {
      rect(card, SLOT_W - 26, SLOT_H - 74, 0, 22, alpha(C.bg, 190), undefined, 4);
      text(card, `Hồi sinh vòng ${unit.respawnRound}`, 0, 22, { size: 18, width: SLOT_W - 20, color: C.muted });
    }
    text(card, heroName(unit.heroId), 0, -SLOT_H / 2 + 44, { size: 20, title: true });
    bar(card, SLOT_W - 20, 14, 0, -SLOT_H / 2 + 22, unit.hp / unit.base.maxHp, C.hp);
    text(card, `${Math.round(unit.hp)}/${unit.base.maxHp}${unit.shield > 0 ? ` +${Math.round(unit.shield)}` : ""}`, 0, -SLOT_H / 2 + 8, { size: 15 });
    const marks = [
      ...unit.statuses.map((s) => `${host.statuses.get(s.id)?.name ?? s.id} ${s.turns}`),
      ...Object.entries(unit.stacks).filter(([, n]) => n > 0).map(([k, n]) => `${k.split(".").pop()} ${n}`),
    ];
    if (marks.length) text(card, marks.slice(0, 4).join(" · "), 0, SLOT_H / 2 + 14, { size: 15, color: C.teal, width: SLOT_W + 30 });
    if (click) onTap(card, click);
  };

  const drawChain = (x: number): void => {
    const { chain, priority } = S();
    const panel = skin(board, "panel", 300, 400, x, 120, 0.35);
    text(panel, chain.length ? `Chuỗi (${chain.length})` : "Không có chuỗi", 0, 175, { size: 22, title: true, color: C.gold });
    chain.forEach((link, i) => {
      const caster = unitBy(link.casterUid);
      const what = link.attack ? (link.attack.cardless ? "Đánh (không lá)" : "Đánh thường") : (skillOf(link.skillId)?.name ?? link.skillId);
      const target = link.targetUids.map((uid) => (unitBy(uid) ? heroName((unitBy(uid) as Unit).heroId) : "")).join(", ");
      text(panel, `${i + 1}. ${link.side} ${caster ? heroName(caster.heroId) : ""}: ${what}${target ? ` → ${target}` : ""}`, 0, 130 - i * 46, { size: 17, width: 280, color: link.side === "A" ? C.ally : C.enemy });
    });
    if (priority) text(panel, `Quyền đáp: ${priority}`, 0, -175, { size: 20, color: C.pick });
  };

  const drawLog = (): void => {
    const panel = skin(board, "panel", 300, 400, -790, 120, 0.35);
    text(panel, "Diễn biến", 0, 175, { size: 22, title: true, color: C.gold });
    S().log.slice(-11).forEach((line, i) => text(panel, line, 0, 140 - i * 30, { size: 15, width: 284, color: C.muted, align: "left" }));
  };

  const drawHand = (side: Side, legal: Action[]): void => {
    const hidden = match.mode.kind === "bot" && side !== "A";
    const hand = S().players[side].hand;
    const playable = new Set(legal.flatMap((a) => ((a.type === "skill" || a.type === "attack") && a.cardId ? [a.cardId] : [])));
    // Card frames of the old UI are 500×700; `cards.json` gives the art, name plate and mana badge spots in it.
    const w = 140;
    const h = 196;
    const k = w / 500;
    const at = (px: number, py: number): [number, number] => [(px - 250) * k, (350 - py) * k];
    const FRAME: Record<Card["kind"], string> = { skill: "card-skill", attack: "card-basic", gold: "card-gold", item: "card-item" };
    const gap = Math.min(150, 1500 / Math.max(1, hand.length));
    hand.forEach((card, i) => {
      const x = (i - (hand.length - 1) / 2) * gap - 40;
      const selected = selection?.kind === "card" && selection.cardId === card.cid;
      const can = playable.has(card.cid);
      const node = rect(board, w + 8, h + 8, x, selected ? -375 : -400, alpha(selected ? C.pick : can ? C.gold : C.dark, selected ? 255 : can ? 140 : 60), undefined, 12);
      image(node, `skin/card/${hidden ? "card-back" : FRAME[card.kind]}`, w, h, 0, 0);
      if (hidden) return;
      const [, plateY] = at(250, 441);
      const [, typeY] = at(250, 494);
      const [, descY] = at(250, 571);
      if (card.kind === "skill") {
        const skill = skillOf(card.skillId);
        const [, artY] = at(250, 241);
        // The icon is the skill owner's, also for a stolen card or a Shell cast by another hero.
        image(node, `art/heroes/${skillHero(card.skillId)}/${(skill?.slot ?? "q").toLowerCase()}`, 84, 84, 0, artY);
        const cost = typeof skill?.cost === "number" ? `${Math.max(0, skill.cost - (card.discount ?? 0))}` : "?";
        const [mx, my] = at(63, 58);
        image(node, "skin/ornament/mana-badge", 30, 30, mx, my);
        text(node, cost, mx, my, { size: 15, title: true });
        text(node, skill?.name ?? card.skillId, 0, plateY, { size: 13, width: w - 16, title: true });
        text(node, `${heroName(card.heroId)} · ${skill?.slot ?? ""}${card.temp ? " · tạm" : ""}${card.shell ? " · Vỏ" : ""}`, 0, typeY, { size: 11, width: w - 16, color: C.muted });
        if (skill?.speed === "quick") image(node, "skin/ornament/quick-ribbon", 80, 15, 0, descY);
        if (skill?.speed === "quick") text(node, "Quick", 0, descY, { size: 11, title: true });
      } else {
        text(node, cardLabel(card), 0, plateY, { size: 14, title: true, width: w - 16, color: card.kind === "attack" ? C.text : C.gold });
      }
      if (can) onTap(node, () => ((selection = selected ? null : { kind: "card", cardId: card.cid }), (picks = []), (notice = ""), advance()));
    });
  };

  /** The hero a skill belongs to (for its icon), from the content host. */
  const skillHero = (skillId: string): string => {
    for (const hero of host.heroes.values()) if (Object.values(hero.skills).some((s) => s.id === skillId)) return hero.id;
    return "";
  };

  const drawControls = (legal: Action[], cands: Action[], field: string | null, types: Set<string>): void => {
    const x = 790;
    const by = -170;
    const has = (type: Action["type"]) => legal.find((a) => a.type === type);
    const side = match.controlled();
    text(board, side ? (match.mode.kind === "hotseat" ? `Người chơi ${side} hành động` : "Tới bạn") : "Đối thủ đang đi…", x, by + 70, { size: 24, color: side ? C.pick : C.muted });
    const passAction = has("pass");
    const endAction = has("endTurn");
    if (passAction) button(board, "Bỏ qua (giải chuỗi)", 300, 64, x, by, () => play(passAction), "gold");
    if (endAction) button(board, "Kết thúc lượt", 300, 64, x, by - 80, () => play(endAction), "primary");
    if (selection) button(board, "Huỷ chọn", 300, 54, x, by - 160, () => (reset(), render()), "ghost");
    button(board, "Menu", 140, 50, 850, 505, leave, "ghost");

    // Summon phase: the roster strip.
    const summons = legal.filter((a) => a.type === "summon");
    if (summons.length && S().phase === "summon") {
      const heroes = [...new Set(summons.map((a) => (a.type === "summon" ? a.heroId : "")))];
      const chosen = picks.find((p) => p.field === "heroId")?.value;
      text(board, chosen ? `Chọn đường cho ${heroName(chosen)}` : "Chọn tướng để triệu hồi", -40, -300, { size: 24, color: C.pick });
      heroes.forEach((heroId, i) => {
        const cx = (i - (heroes.length - 1) / 2) * 130 - 40;
        const node = skin(board, chosen === heroId ? "slot-gold" : "slot-steel", 140, 190, cx * 1.2, -410, 0.4);
        image(node, `art/heroes/${heroId}/card`, 124, 140, 0, 14);
        text(node, heroName(heroId), 0, -75, { size: 17, title: true });
        onTap(node, () => ((picks = [{ field: "heroId", value: heroId }]), advance()));
      });
      const skip = has("skipSummon");
      if (skip) button(board, "Không triệu hồi", 300, 54, x, by - 240, () => play(skip), "ghost");
      return;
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
      options.slice(0, 8).forEach((o, i) => button(board, o.label, 520, 46, 0, 200 - i * 54, o.picksTo, "gold"));
    }

    // A chosen-cost skill: one button per amount.
    if (field === "spend") {
      const amounts = [...new Set(cands.map((a) => (a.type === "skill" ? (a.spend ?? 0) : 0)))].sort((p, q) => p - q);
      text(board, "Chọn số mana chi", 0, 250, { size: 24, color: C.pick });
      amounts.forEach((n, i) => button(board, `${n}`, 110, 56, (i - (amounts.length - 1) / 2) * 124, 190, () => pick("spend", String(n)), "gold"));
    }
    if (field && field !== "spend" && types.size === 1 && cands[0]?.type !== "heroAction") {
      const ask: Record<string, string> = { casterUid: "Chọn tướng dùng chiêu", attackerUid: "Chọn tướng đánh", targetUid: "Chọn mục tiêu", targetUids: "Chọn mục tiêu", innerTargetUids: "Chọn mục tiêu cho chiêu copy", lane: "Chọn đường" };
      text(board, ask[field] ?? "Chọn", -40, -300, { size: 24, color: C.pick });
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
    const node = box("banner", fx, 760, 120, 0, 380);
    const color = side === bottomSide() ? C.ally : C.enemy;
    rect(node, 760, 110, 0, 0, alpha(C.bg, 215), color, 14, 3);
    if (icon) image(node, icon, 90, 90, -310, 0);
    text(node, title, icon ? 40 : 0, 16, { size: 38, title: true, color: C.gold });
    text(node, sub, icon ? 40 : 0, -28, { size: 22, color });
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
    const done = playChangeFx(
      { host, layer: fx, shown, slot: (side, lane) => ({ x: laneX(lane), y: side === bottomSide() ? ROW_Y.bottom : ROW_Y.top }), redraw: render },
      change.events,
      after,
    )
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
