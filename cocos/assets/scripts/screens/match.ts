// Moon match, shared by the live game, scenario tests and the VFX gallery.
//   centre overlay   tap to inspect a hero, tap the backdrop to return to play
//   top    each side's name, lives and team mana pool; the round, whose turn, the enemy hand as card backs
//   centre the board: five lanes, enemy row on top, own row below; a closed lane is dimmed
//   right of the board: each side's deck and graveyard
//   right  the chain (top link resolves first), both benches (heroes waiting to be summoned or to respawn), the buttons
//   bottom the hand
// HP bars show HP and, after it, the plain Shield (white), the physical Shield (yellow) and the magic Shield (blue).
// It knows no hero: every choice it offers comes from the legal actions of the shared bot module.
import { EventTouch, Graphics, Label, Mask, Node, tween, UIOpacity, UITransform, Vec3 } from "cc";
import { critChanceOf } from "../shared/engine/index";
import { chooseAction, tryAction, type Action } from "../shared/bot/index";
import type { HiddenPick } from "../shared/draft";
import { ccLook } from "../vfx/cc-looks";
import { tokenArt, tokenName, tokenSlotOf } from "../ui/token-slot";
import { isTempCard, recipeResult, RULES, TOKEN_LANE, type Stats, type Card, type ChainLink, type GameState, type Side, type SlotMark, type Unit } from "../shared/engine/index";
import type { Change, LocalMatch } from "../net/local-match";
import { drills, PRACTICE, type Drill } from "../net/board-scenario";
import { cue, warmCues } from "../vfx/card-cues";
import { engineOf } from "../vfx/particles";
import { floatNumber, playChangeFx } from "./match-fx";
import { chainStage, type StageLink } from "./chain-stage";
import { stackReactions, statusReactions } from "../vfx/reactions";
import { C, alpha, arenaButton, box, clear, image, kit, moonRule, onTap, rect, skin, text } from "../ui/kit";
import { manaOrb } from "../ui/mana-orb";
import { BACK_RATIO, drawCardBack, drawShortCard, moonArt, type CardFace } from "../ui/card";
import { BOT_BACK, DEFAULT_BACK, isCardBack } from "../shared/online";
import { SKILL_TEXT } from "../data/skill-text";
import { SKILL_NAMES, ITEM_NAMES, SHEET_MANA, SANGRATH_STUDY } from "../data/moon-names";
import { explain } from "../ui/skill-text";
import { Color } from "cc";

/** Speed of effects in a match (1 = the gallery's speed; lower is slower). */
const VFX_MATCH_SPEED = 1;
/** Pause after a change's effects before the next action (ms). */
const PAUSE_AFTER_EFFECTS_MS = 280;

// 1920×1080, centre origin, y up. The chain takes the place of the two stacks when responding.
const COL = { left: -720, centre: 0, right: 765 } as const;
/** The field's middle line (the mat's divider). */
const MID_Y = 130;
/** Width of a card in the hand. */
const HAND_CARD_W = 150;
/** y of the hand cards' centres: on the bottom edge, a little cut off. */
const HAND_Y = -386;
/** The counter + hint line between our row and the hand. */
const HINT_Y = -206;
const SELECTED_LIFT = 40;
/** How long the board stays on the final state before the win/lose screen (after the last change has finished playing). */
const RESULT_DELAY_MS = 800;
/** x of the i-th of n cards in the hand (overlapping fan). */
const handX = (n: number, i: number): number => COL.centre + (i - (n - 1) / 2) * Math.min(168, (1000 - HAND_CARD_W) / Math.max(1, n - 1));
/** Durations of the card animations (s). */
const ANIM = { draw: 0.56, toShowcase: 0.23, hold: 0.24, toChain: 0.22 } as const;

/** Pause after a change without effects (a card put on the chain, a summon) before the next action (ms). */
const PAUSE_AFTER_PLAY_MS = 180;

/** Lane centres on the field, 0–4 from left to right. */
const LANE_X = [-494, -247, 0, 247, 494];
/** x of a lane's centre. */
export const laneX = (lane: number): number => LANE_X[lane] ?? -700;
/**
 * y of each row's slot point (the VFX aim here, a little above the card centre, on the hero's face): enemy row on top, own
 * row below. The card itself is centred CARD_DY below it.
 */
export const ROW_Y: Record<"top" | "bottom", number> = { top: 320, bottom: -22 };
/** From a slot point to its hero card's centre. */
const CARD_DY = -20;
/** A hero card on the field (full art, sized to its zone). */
const CARD_W = 186;
const CARD_H = 264;
const ZONE_W = 212;
const ZONE_H = 290;
const NAME_Y = -86;
const HP_BAR = { w: 150, h: 16, y: -113 } as const;
const ROLE_AT = { x: -67, y: 106 } as const;
/** A slot's size, for screens that draw a unit as a card (the VFX gallery). */
export const SLOT_W = 150;
export const SLOT_H = 190;
const BOARD_X = COL.centre;
/** The hover detail panel floats over the left column. */
const LEFT_X = -740;
/** Each side has one physical deck and one grave. Skills and basic attacks are created. */
const STACK = { w: 90, h: 132 } as const;
const PILE = { deck: { x: 694, y: -55 }, grave: { x: 814, y: -55 }, foeDeck: { x: 694, y: 285 }, foeGrave: { x: 814, y: 285 } } as const;
const FOE_HAND = { x: 540, y: 486, w: 62 };
/** Where a played card is shown big before it joins the chain, and where the chain's top link sits. */
const SHOWCASE = { x: BOARD_X, y: MID_Y };
const CHAIN_TOP = { x: COL.right, y: 372 };
/** Chain links: width, height, step, y of the newest. */
const LINK = { w: 306, h: 60, step: 66, top: 372 } as const;
/**
 * The right column (board final, art/ui/board/final/board.png): three framed panels stacked under the step strip, with no
 * empty gap: CHUỖI (title + count, links, status line), NHẬT KÝ (latest lines), NÚT HÀNH ĐỘNG (timer ring + main button,
 * Huỷ, Bỏ qua, Kết thúc lượt). Each is `{ top, bottom }` in board y.
 */
const PANEL_W = 330;
const RIGHT = { chain: { top: 448, bottom: -200 }, actions: { top: -232, bottom: -530 } } as const;
/** v4: with no chain the chain panel shrinks to its title, one hint and the status line; the log takes the space. */
const rightSpans = (_chainOpen: boolean): typeof RIGHT => RIGHT;
/** Links the chain panel shows before "+N lá cũ hơn". */
const LINKS_SHOWN = 8;
/** The screen owns the full response window, even when passing is the only legal move. */
const ANSWER_SECONDS = RULES.chainAnswer.playerSeconds;
/** Colours of the canvas. */
const V = {
  bg: new Color(11, 20, 38, 255),
  zone: new Color(17, 29, 53, 240),
  line: new Color(38, 55, 85, 255),
  gold: new Color(232, 181, 74, 255),
  teal: new Color(63, 214, 194, 255),
  blue: new Color(74, 143, 232, 255),
  red: new Color(224, 86, 91, 255),
  green: new Color(76, 195, 138, 255),
  muted: new Color(159, 176, 204, 255),
  dim: new Color(131, 149, 181, 255),
  orange: new Color(240, 138, 60, 255),
  ink: new Color(26, 18, 4, 255),
} as const;


const ROLE: Record<string, string> = { fighter: "Đấu sĩ", tank: "Đỡ đòn", assassin: "Sát thủ", marksman: "Xạ thủ", mage: "Pháp sư", support: "Hỗ trợ" };
/** What each role may do (the rules panel's "Vai trò" block), for the role icon's detail. */
const ROLE_TEXT: Record<string, string> = {
  fighter: "Đầu lượt có 50% cơ hội tự đánh tướng đối diện 1 lần với 100% Công.",
  tank: "Mỗi lượt câu 1 chiêu đơn của địch về mình.",
  assassin: "Sát thủ: dồn sát thương lên một mục tiêu.",
  marksman: "Mỗi lượt nhận 1 lá Đánh Thường Tạm; đánh thường được bất kỳ địch nào.",
  mage: "Mỗi lượt nhận 1 lá chiêu Tạm miễn phí, sức 70%.",
  support: "Lần đầu ra sân mang theo lá Q và E.",
};
const DAMAGE: Record<string, string> = { physical: "Sát thương vật lý", magic: "Sát thương phép" };
const DAMAGE_TEXT: Record<string, string> = {
  physical: "Đòn đánh và chiêu của tướng gây sát thương vật lý (số vàng); Giáp giảm nó.",
  magic: "Đòn đánh và chiêu của tướng gây sát thương phép (số đỏ); Kháng phép giảm nó.",
};
const SHIELD_PALE = new Color(176, 216, 255, 255);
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
export const buildMatch = (root: Node, match: LocalMatch, onExit: () => void, hidden: Record<Side, HiddenPick | null> = { A: null, B: null }, onReplay?: () => void, inspectVisible?: (visible: boolean) => void, practice?: {name:Drill;open:(name:Drill)=>void}): void => {
  void warmCues();
  /** The board is redrawn on every change; the VFX layer above it keeps playing across redraws. */
  const board = box("board", root, 1920, 1080);
  /** The left detail panel (Yu-Gi-Oh Master Duel style): redrawn alone when the pointer moves over something. */
  const detail = box("detail", root, 1920, 1080);
  /** The centre stage of a resolving chain of 2+ links (screens/chain-stage.ts): over the board, under the VFX. */
  const stageLayer = box("stage", root, 1920, 1080);
  const fx = box("fx", root, 1920, 1080);
  const inspector = box("hero-inspector", root, 1920, 1080);
  /** Effects that pass BEHIND the cards (a column, a fan of streams): re-parented into the board after its background on every redraw. */
  const under = box("fx-under", root, 1920, 1080);
  /** The state shown while a change's effects play (HP drops beat by beat); null shows the live state. */
  let shown: GameState | null = null;
  const S = (): GameState => shown ?? match.world.state;
  /** True while the chain stage plays: its link cards have left the chain column (they are on the stage). */
  let staging = false;
  /** The stage's raise layer (hero cards and status icons drawn above its dim), and the units the playing link is about. */
  let liftNode: Node | null = null;
  let focus: string[] | null = null;
  /** The hero card node of each unit drawn by the last render (the stage raises some of them). */
  const unitCards = new Map<string, Node>();
  /** Input stays locked a moment after every change (owner, 2026-11-30: things moved too fast to follow). */
  let locked = false;
  /**
   * The win/lose screen waits for the change that ended the match to finish playing (the last death's VFX, the HP drop, the
   * short pause) plus RESULT_DELAY_MS, so the final blow is seen (owner 2026-12-07, test video: THẮNG hid the last death).
   */
  let resultReady = false;
  /** Waits, then unlocks input and redraws. */
  const pause = (ms: number): Promise<void> =>
    new Promise((resolve) =>
      setTimeout(() => {
        locked = false;
        if (board.isValid) render(); // the gallery may rebuild the screen while this waits (sylvaren lead, 2026-12-05)
        resolve();
      }, ms),
    );
  // Match and gallery share authored timing.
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
  /** What the pointer is over: shown in the left panel instead of the inspected unit while it lasts. */
  type Peek = { kind: "card"; card: Card; side: Side } | { kind: "unit"; uid: string } | { kind: "hero"; heroId: string; side: Side } | { kind: "info"; info: Info };
  let peek: Peek | null = null;
  /** Cards picked for the End-Phase discard (hand limit 8). */
  let discardPick = new Set<string>();

  // a token kind ("malus.tree") is not a hero: its name comes from ui/token-slot.ts
  const heroName = (heroId: string): string => host.heroes.get(heroId)?.name ?? (heroId.includes(".") ? tokenName(heroId) : heroId);
  const skillOf = (skillId: string) => {
    const def = host.skills.get(skillId);
    return def && SKILL_NAMES[skillId] ? { ...def, name: SKILL_NAMES[skillId] } : def;
  };
  const unitBy = (uid: string): Unit | undefined => S().units.find((u) => u.uid === uid);
  // Online (net/online-match.ts) the person sits on side `mode.me`, which may be B; its foe is a named player or the bot.
  const online = match.mode.kind === "online" ? match.mode : null;
  const backArt = (side: Side): string => {
    const id = online?.cardBacks?.[side];
    return "skin/moon/back-" + (isCardBack(id) ? id : side === "A" ? DEFAULT_BACK : BOT_BACK);
  };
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
    return ITEM_NAMES[card.itemId] ?? host.items.get(card.itemId)?.name ?? card.itemId;
  };
  /** The stats a hero's skills read now: its unit on the board (items and all), else the hero's base stats. */
  const statsOf = (heroId: string, side?: Side): Stats | null =>
    S().units.find((u) => u.heroId === heroId && !u.token && (!side || u.side === side))?.base ?? host.heroes.get(heroId)?.stats ?? null;

  /** Tooltip lines of a skill for a caster: name, cost and speed, then its text with the numbers worked out. */
  const skillLines = (skillId: string, heroId: string, side?: Side): string[] => {
    const skill = skillOf(skillId);
    if (!skill) return [skillId];
    const mana = typeof skill.cost === "number" ? skill.cost : SHEET_MANA[skill.id];
    const cost = mana === undefined ? "Mana theo lúc dùng" : mana + " mana";
    return [`${skill.slot} · ${skill.name}`, `${heroName(heroId)} · ${cost}${skill.speed === "quick" ? " · Quick" : ""}`, explain(SKILL_TEXT[skillId], statsOf(heroId, side))];
  };

  /** The hero a skill belongs to (for its icon), from the content host. */
  const skillHero = (skillId: string): string => {
    for (const hero of host.heroes.values()) if (Object.values(hero.skills).some((s) => s.id === skillId)) return hero.id;
    return "";
  };
  /** A unit's board point. */
  const slotOf = (side: Side, lane: number): { x: number; y: number } =>
    lane === TOKEN_LANE ? tokenSpot(side) : { x: laneX(lane), y: side === bottomSide() ? ROW_Y.bottom : ROW_Y.top };
  /**
   * A token's medallion (anatomy 2026-12-06): at the right side of its summoner's zone, a little below the card's middle.
   * Its summoner is `ownerUid`; a token kind "malus.tree" also names its hero, for a token whose owner left the board.
   */
  const tokenAt = (token: Unit): { x: number; y: number } => {
    const all = [...S().units, ...match.world.state.units];
    const owner = all.find((u) => u.uid === token.ownerUid && !u.token) ?? all.find((u) => u.side === token.side && !u.token && u.heroId === token.heroId.split(".")[0]);
    const row = token.side === bottomSide() ? ROW_Y.bottom : ROW_Y.top;
    if (!owner || owner.lane === TOKEN_LANE) return tokenSlotOf(token.side === bottomSide());
    // on the zone's right edge at the card's foot (v3 stress check, 2026-12-07): beside a full row the old spot covered the
    // neighbour's card and its effect icons; the foot of the edge only overlaps two rounded card corners
    return { x: laneX(owner.lane) + ZONE_W / 2, y: row + CARD_DY - CARD_H / 2 - 6 };
  };
  /** A side's token point (the VFX aim at it, a summon lands there): its live token, or the coming one's summoner. */
  const tokenSpot = (side: Side): { x: number; y: number } => {
    const token = S().units.find((u) => u.token && u.side === side) ?? match.world.state.units.find((u) => u.token && u.side === side);
    return token ? tokenAt(token) : tokenSlotOf(side === bottomSide());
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
      return preferPlain(
        legal.filter(
          (a) => (!onlyType || a.type === onlyType) && (
            ((a.type === "skill" || a.type === "attack" || a.type === "spell" || a.type === "equip") && a.cardId === cardId) ||
            (a.type === "combine" && a.cardIds.includes(cardId))),
        ),
      );
    }
    const uid = selection.uid;
    return legal.filter((a) => a.type === "heroAction" && a.unitUid === uid && (!onlyType || a.type === onlyType));
  };

  const play = (action: Action): void => {
    const refused = match.act(action);
    notice = refused ?? "";
    reset();
    render();
  };

  /** Plays the selection when every field is decided; otherwise redraws to ask for the next field. */
  /**
   * The field a card's target is chosen by on the board (owner 2026-12-06): an attack's target, a skill or spell's targets,
   * the unit an item goes on. Even a single legal target is never auto-picked: the player taps the hero card.
   */
  const aimField = (a: Action | undefined): string | null => {
    if (!a) return null;
    if (a.type === "attack") return S().units.find(u => u.uid === a.attackerUid)?.role === "marksman" ? "targetUid" : null;
    if (a.type === "equip") return "unitUid";
    if ((a.type === "skill" || a.type === "spell") && (fieldOf(a, "targetUids") as string[] | undefined)?.length) return "targetUids";
    return null;
  };
  /** The aim field still waiting for a tap, or null. */
  const needsAim = (cands: Action[]): string | null => {
    const f = aimField(cands[0]);
    return f && !picks.some((p) => p.field === f) ? f : null;
  };

  const advance = (): void => {
    const cands = narrow(baseCandidates(match.legal()), picks);
    if (cands.length > 0 && new Set(cands.map((a) => a.type)).size === 1 && openField(cands) === null && !(selection && selection.kind !== "summon" && needsAim(cands))) {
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

  const lastHp = new Map<string,number>();
  /** HP, then plain (white), physical (yellow) and magic (blue) shield. */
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
    if (parent.name === "health") {
      const prev = lastHp.get(unit.uid) ?? unit.hp;
      lastHp.set(unit.uid,unit.hp);
      // Only the actual changed span flashes. Keep shield segments readable.
      const lost = prev > unit.hp;
      const lo = Math.min(prev,unit.hp);
      const hi = Math.min(lost ? total - shields.reduce((a,b)=>a+b,0) : total,Math.max(prev,unit.hp));
      if (hi > lo && unit.hp > 0) {
        const length = w*(hi-lo)/total;
        const leftEdge = x-w/2+w*lo/total;
        const segment = rect(parent,length,h,leftEdge+length/2,y,lost ? new Color(249,83,68) : new Color(184,255,171),undefined,0,0);
        const opacity = segment.addComponent(UIOpacity);
        tween(opacity).delay(.075).to(.18,{opacity:0}).start();
        if (lost) tween(segment).delay(.075).to(.18,{scale:new Vec3(0,1,1),position:new Vec3(leftEdge,y,0)}).start();
      }
    }
    for (let hp = 100; hp < total; hp += 100) {
      rect(parent, 2, h * 0.55, x + w * (hp / total - 0.5), y + h * 0.225, alpha(C.bg, 165), undefined, 0, 0);
    }
  };

  const render = (): void => {
    if (under.parent === board) under.setParent(root);
    clear(board);
    unitCards.clear();
    if (liftNode?.isValid) clear(liftNode);
    hideTooltip();
    peek = null;
    const state = S();
    const me = bottomSide();
    const foe: Side = me === "A" ? "B" : "A";
    // While effects play, and a moment after, nothing is clickable.
    const legal = shown || locked ? [] : match.legal();
    if (!selection && state.phase === "summon" && legal.some((a) => a.type === "summon")) selection = { kind: "summon" };
    const cands = narrow(baseCandidates(legal), picks);
    const types = new Set(cands.map((a) => a.type));
    const field = types.size === 1 ? (openField(cands) ?? (selection && selection.kind !== "summon" ? needsAim(cands) : null)) : null;
    aiming = field === "targetUid" || field === "targetUids" || field === "unitUid";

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
      // Own hero actions only. Fighter openings are automatic.
      for (const a of legal) {
        if (a.type === "heroAction") clickUnits.set(a.unitUid, () => ((selection = { kind: "unit", uid: a.unitUid }), advance()));
      }
    }
    // Keep a selected target highlighted until the final choice.
    const chosen = new Set<string>(picks.filter((p) => p.field === "targetUid" || p.field === "targetUids" || p.field === "unitUid").map((p) => p.value));
    const targeting = !!selection && selection.kind !== "summon";
    /** Chain links aiming at each unit (gold tag on its card, owner 2026-12-06). */
    chainAims = new Map<string, number[]>();
    state.chain.forEach((link, i) => link.targetUids.forEach((uid) => chainAims.set(uid, [...(chainAims.get(uid) ?? []), i + 1])));

    rect(board, 1920, 1080, 0, 0, V.bg);
    image(board, "skin/moon/grove", 1920, 1080);

    under.setParent(board); // above the background, below every card and bar drawn from here on
    // Lanes: a card zone drawn into the mat for each side; a closed lane is a sealed zone (lock + the round it opens).
    for (let lane = 0; lane < 5; lane++) {
      const x = laneX(lane);
      const open = state.openLanes.includes(lane as never);
      const order = (RULES.laneOrder as readonly number[]).indexOf(lane);
      const opens = RULES.summonRounds[order];
      if (!open && opens) {
        const plaque = skin(board, "moon/label", 124, 44, x, MID_Y, 0.42);
        text(plaque, "Vòng " + opens, 0, 0, { size: 19, color: new Color(251, 237, 222) });
      }
      for (const [row, side] of [["top", foe], ["bottom", me]] as const) {
        const cy = ROW_Y[row] + CARD_DY;
        if (!open) {
          image(board, "skin/moon/seal", CARD_W, CARD_H, x, cy).addComponent(UIOpacity).opacity = 141;
          continue;
        }
        const unit = state.units.find((u) => u.side === side && u.lane === lane && !u.token);
        if (!unit) skin(board, "moon/panel", CARD_W, CARD_H, x, cy, 0.33).addComponent(UIOpacity).opacity = 100;
        if (unit) drawUnit(unit, x, ROW_Y[row], side === me, clickUnits.get(unit.uid), { targeting, chosen: chosen.has(unit.uid) });
        else if (side === me && clickLanes.has(lane)) {
          const slot = skin(board, "moon/selection", CARD_W, CARD_H, x, cy);
          text(slot, "Đặt tướng ở đây", 0, 0, { size: 18, title: true, color: V.teal, width: CARD_W - 30 });
          onTap(slot, clickLanes.get(lane) as () => void);
        }
      }
    }
    // Lane-slot marks (owner, 2026-12-05): round badges by each lane's cards.
    drawSlotMarks(state, me);

    drawTopStrip(state, me, foe);
    drawSides(state, me, foe);
    drawFieldEffects(state, me);
    // Tokens: a round medallion at the right side of their summoner's zone; nothing when a side has none.
    for (const unit of state.units.filter((u) => u.token)) {
      const p = tokenAt(unit);
      drawUnit(unit, p.x, p.y, unit.side === me, clickUnits.get(unit.uid), { targeting, chosen: chosen.has(unit.uid) });
    }
    drawDoubled();
    drawChain(state, legal);
    if (!shown && !staging) drawChainArrows(state);
    if (state.phase === "summon" && legal.some((a) => a.type === "summon" || a.type === "skipSummon")) drawSummonTray(state, me, legal);
    else drawHand(state, me, legal);
    drawActions(legal, cands, field, types);
    if(practice && !shown && !locked && !state.winner && !selection && !state.pendingDiscard){
      const {name,open}=practice;
      const switchTo=(to:Drill)=>{
        if(locked || !board.isValid)return;
        match.stop();
        engineOf(fx).clearAll();
        open(to);
      };
      const hasCard=(id:string)=>state.players.A.hand.some(c=>c.cid==="lesson-"+id);
      const hints = {
        chain8: hasCard("sangrathQ") ? "Mở chuỗi bằng Blood Slash của Sangrath." : "Bấm Thử lại để đổi cách đáp.",
        duel: hasCard("sangrathQ") ? "Đánh Blood Slash. Khi bot đáp, chọn Phá Phép." : "Bấm Sangrath để xem nội tại và các chiêu.",
        guard:"Bấm Thử lại để đổi cách đỡ đòn của Valbrand.",
        draw:hasCard("sacrifice") ? "Dùng Hiến Tế lên Cây Hộ Vệ, rồi kết thúc lượt." : "Kết thúc lượt để thử bỏ bài và rút đầu lượt.",
        grave:"Thử kéo bài với Clasp hoặc đào Mộ với Mordrek.",
        gear:S().units.some(u=>u.side==="A" && u.items?.length)
          ? "Bấm tướng, chọn món đang đeo rồi gỡ về tay."
          : "Kéo đồ vào tướng. Bấm lá để chọn ghép đồ.",
      };
      const rail=skin(board,"moon/panel",254,514,-774,85,.43);
      text(rail,"Luyện tập",0,217,{title:true,size:30,color:V.gold});
      drills.forEach((d,i)=>arenaButton(rail,PRACTICE[d],206,47,0,161-i*53,()=>switchTo(d),d===name?"gold":"ghost",true,21));
      arenaButton(rail,"Thử lại",206,47,0,-168,()=>switchTo(name),"ghost",true,20);
      text(rail,"Chơi với bot",0,-219,{size:16,color:V.dim});
      if(legal.length && (state.round===6 || name==="grave" || name==="gear")){
        const top=state.chain.at(-1);
        const prompt=name==="chain8" && top?.skillId==="valbrand.e" && hasCard("sangrathE") ? "Đáp Steel Cyclone bằng Sanguine Guard."
          : name==="chain8" && top?.skillId==="exhaust" && hasCard("barrier") ? "Chọn Lá Chắn rồi bấm Sangrath."
          : name==="chain8" && state.chain.length===8 ? "Bỏ qua để giải từ lá số 8 về lá số 1."
          : top?.skillId==="silence" && hasCard("counterspell") ? "Dùng Phá Phép để ngắt Câm Lặng."
          : top?.skillId==="valbrand.q" ? "Đáp bằng Sanguine Guard hoặc Crystal Ward."
          : top ? "Bấm Bỏ qua hoặc đợi hết 5 giây để giải chuỗi." : hints[name];
        const hint=skin(board,"moon/label",676,44,0,-242,.38);
        text(hint,prompt,0,0,{size:20,width:630,color:C.text});
      }
    }
    drawDetail();
    raiseOverStage();

    if (notice) {
      const toast = rect(board, 640, 40, BOARD_X, MID_Y, alpha(V.bg, 240), V.red, 20, 2);
      text(toast, notice, 0, 0, { size: 16, color: C.text, width: 620 });
    }
    drawOverlays(state, legal, cands, field, types);
    if (state.winner && resultReady) drawResult(state, me, foe);
  };

  /** A labelled zone box of the canvas: a kit panel with the small gold tag on its top-left edge. */
  const zone = (parent: Node, tag: string, w: number, h: number, x: number, y: number, tone: "gold" | "red" | "blue" = "gold", piece = "panels/panel"): Node => {
    const node = skin(parent, "moon/panel", w, h, x, y, 0.4);
    const tagColor = tone === "red" ? V.red : tone === "blue" ? V.blue : V.gold;
    const tw = tag.length * 7.5 + 18;
    const t = rect(node, tw, 18, -w / 2 + 16 + tw / 2, h / 2 - 2, tagColor, undefined, 4, 0);
    text(t, tag, 0, 0, { size: 11, title: true, color: tone === "gold" ? V.ink : C.text });
    return node;
  };

  let showRules = false;
  let showLog = false;

  const drawTopStrip = (state: GameState, me: Side, foe: Side): void => {
    const turn = state.phase === "summon" ? "Triệu hồi úp" : state.phase === "over" ? "Hết trận" :
      personSide && state.chain.length && state.priority === me && !shown ? "Bạn trả lời" :
      state.turn === me && personSide ? "Lượt bạn" : "Lượt " + sideLabel(state.turn === me ? me : foe);
    const strip = skin(board, "moon/label", 410, 74, 0, 485, 0.5);
    moonRule(strip, 410, 74, new Color(255,230,184));
    text(strip, "Vòng " + state.round + "   ·   " + turn, 0, 7, { size: 33, title: true, color: new Color(255, 236, 203), width: 380 });
    const menu = image(board, "skin/moon/medal", 60, 60, 786, 474);
    text(menu, "≡", 0, 2, { size: 32, system: true });
    onTap(menu, () => ((showLog = true), render()));
    const help = image(board, "skin/moon/medal", 60, 60, 858, 474);
    text(help, "?", 0, 2, { size: 28, title: true });
    onTap(help, () => ((showRules = true), render()));
  };

  type UnitLook = { targeting: boolean; chosen: boolean };
  /** Is the player choosing a target on the board right now (status lines read it)? */
  let aiming = false;
  let chainAims = new Map<string, number[]>();

  /** Info shown in the left detail panel for one icon on a card (role, damage type, item, status, stack). */
  type Info = { title: string; sub?: string; body?: string; icon?: string };

  /**
   * Hovering or tapping an icon on a card shows it in the left detail panel; leaving it goes back to the card's unit.
   * A tap on an icon never aims the card (it only explains).
   */
  const peekIcon = (node: Node, info: () => Info | Peek, uid: string): void => {
    const show = (): void => {
      const v = info();
      peek = "kind" in v ? v : { kind: "info", info: v };
      drawDetail();
    };
    node.on(Node.EventType.MOUSE_ENTER, show);
    node.on(Node.EventType.MOUSE_LEAVE, () => ((peek = null), drawDetail()));
    // Let a tap bubble to its hero, including while aiming a card.
  };

  /** A square outline drawn in short dashes (an empty item slot). */

  /**
   * Effect layers (owner 2026-12-06, final: art/ui/board/icon-list/LIST.md). Three places, never the same icon pasted on
   * every hero:
   *   TƯỚNG one hero: the icon of the skill / spell / item that caused it, turns badge, in the card's right-edge row;
   *   Ô     one cell: the engine's lane-slot marks (Sylvaren's Dấu Tên, `state.slotMarks`, drawSlotMarks);
   *   ZONE  several cells / a whole side: the sources LIST.md classes as ZONE (below). The engine stores most of them as one
   *         status or mark per hero, so they are merged by source here: covering the whole side -> ONE medallion just left
   *         of lane 1 on that row, the zones glow (stronger + "x2" where a hero gets double, Lõi Núi's neighbours); a lane
   *         subset -> a band around exactly those cells with a pill above it. Three ZONE auras have no state at all (Velvette
   *         P, Tim Băng, Giáp Vai Nguyệt Thần): they are read from who stands where and what they wear, read-only.
   * Everything else is TƯỚNG. `layer` 1 = whole side, 2 = band.
   */
  type Layer = {
    key: string; side: Side; layer: 1 | 2; name: string; icon: string; harmful: boolean; turns: number | null;
    /** The amount each held hero gets (marks), for "+N" and the "x2" tags. */
    amounts: Map<string, number>; uids: string[]; lanes: number[]; value: string; body: string; order: number;
  };
  /** ZONE statuses by their source (skill or spell id), LIST.md "ZONE". */
  const ZONE_SKILLS = new Set(["orrund.q", "zephyra.r", "sanctuary", "blood-moon"]);
  /** ZONE marks (one per hero in the engine), LIST.md "ZONE": Orrund P Lõi Núi and R Núi Lở. */
  const ZONE_MARKS = new Set(["orrund.coreShown", "orrund.landslideShown"]);
  const effectLayers = (state: GameState): Layer[] => {
    type Raw = Omit<Layer, "layer">;
    const raw = new Map<string, Raw>();
    const add = (unit: Unit, key: string, make: () => Omit<Raw, "uids" | "amounts" | "side" | "key" | "order" | "lanes">, amount: number, turns: number | null, order: number): void => {
      const k = `${unit.side}|${key}`;
      let g = raw.get(k);
      if (!g) raw.set(k, (g = { ...make(), key: k, side: unit.side, uids: [], lanes: [], amounts: new Map(), order }));
      if (!g.uids.includes(unit.uid)) (g.uids.push(unit.uid), g.lanes.push(unit.lane));
      g.amounts.set(unit.uid, amount);
      if (turns !== null) g.turns = Math.max(g.turns ?? 0, turns);
      g.order = Math.max(g.order, order);
    };
    const living = (side: Side): Unit[] => state.units.filter((u) => u.side === side && !u.token && u.respawnRound === null);
    for (const unit of state.units) {
      if (unit.token || unit.respawnRound !== null) continue;
      unit.statuses.forEach((st, i) => {
        const def = host.statuses.get(st.id);
        if (def?.hidden || !st.skillId || !ZONE_SKILLS.has(st.skillId)) return;
        const spell = host.spells.get(st.skillId);
        const skill = spell ? undefined : skillOf(st.skillId);
        const turns = st.turns >= 99 ? null : st.turns;
        add(unit, `${st.skillId}|${st.id}`, () => ({
          name: spell?.name ?? skill?.name ?? st.skillId ?? st.id,
          icon: spell ? `art/cards/${spell.id}` : skill ? `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}` : "",
          harmful: def?.harmful === true,
          turns,
          value: def?.name ?? st.id,
          body: spell ? explain(SKILL_TEXT[`spell:${spell.id}`], null, "short") : skill ? explain(SKILL_TEXT[skill.id], statsOf(skillHero(skill.id)), "short") : "",
        }), 0, turns, i);
      });
      for (const [key, n] of Object.entries(unit.stacks)) {
        const mark = host.marks.get(key);
        if (!mark || n <= 0 || !ZONE_MARKS.has(key)) continue;
        const skillId = mark.slot === "P" ? `${mark.heroId}.p` : host.heroes.get(mark.heroId)?.skills[mark.slot].id;
        add(unit, `mark|${key}`, () => {
          const [title, what] = mark.name.split(" · ");
          return {
            name: title ?? mark.name, icon: `art/heroes/${mark.heroId}/${mark.slot.toLowerCase()}`, harmful: false, turns: null,
            value: what ?? "", body: skillId ? explain(SKILL_TEXT[skillId], statsOf(mark.heroId), "short") : "",
          };
        }, n, null, 100);
      }
    }
    const out: Layer[] = [];
    for (const g of raw.values()) {
      const amounts = [...g.amounts.values()].filter((v) => v > 0);
      const least = amounts.length ? Math.min(...amounts) : 0;
      const value = least > 0 ? `+${Math.round(least)} ${g.value}`.trim() : g.value;
      out.push({ ...g, value, layer: g.uids.length >= living(g.side).length ? 1 : 2 });
    }
    // auras with no state (LIST.md ZONE): read from the board, never from rules
    const open = (lane: number): boolean => state.openLanes.includes(lane as never);
    for (const src of state.units) {
      if (src.token || src.respawnRound !== null || src.lane === TOKEN_LANE) continue;
      const foeSide: Side = src.side === "A" ? "B" : "A";
      const foes = living(foeSide);
      const aura = (id: string, layer: 1 | 2, name: string, icon: string, harmful: boolean, lanes: number[], value: string, body: string): void => {
        const uids = foes.filter((u) => lanes.includes(u.lane)).map((u) => u.uid);
        out.push({ key: `${foeSide}|aura|${id}|${src.uid}`, side: foeSide, layer, name, icon, harmful, turns: null, amounts: new Map(), uids, lanes, value, body, order: 50 });
      };
      if (src.heroId === "velvette" && foes.length) {
        aura("velvette.p", 1, "Lật Kèo", "art/heroes/velvette/p", true, foes.map((u) => u.lane), "Đòn đánh địch có thể quay sang đồng đội", explain(SKILL_TEXT["velvette.p"], src.base, "short"));
      }
      const worn = src.items ?? [];
      if (worn.includes("tim_bang")) {
        const lanes = [src.lane - 1, src.lane, src.lane + 1].filter((l) => l >= 0 && l < 5 && open(l));
        aura("tim_bang", 2, host.items.get("tim_bang")?.name ?? "Tim Băng", "art/cards/tim_bang", false, lanes, "Đánh thường giảm 15%", explain(SKILL_TEXT["item:tim_bang"], null, "short"));
      }
      if (worn.includes("khien_hu_vo") && open(src.lane)) {
        aura("khien_hu_vo", 2, host.items.get("khien_hu_vo")?.name ?? "Giáp Vai Nguyệt Thần", "art/cards/khien_hu_vo", true, [src.lane], "Đồng đội đánh thêm 15%", explain(SKILL_TEXT["item:khien_hu_vo"], null, "short"));
      }
    }
    return out;
  };
  /** The marks a hero shares with others (shown once as a layer, not as its own pill). */
  const groupedMarks = (state: GameState, unit: Unit): Set<string> =>
    new Set(effectLayers(state).filter((l) => l.uids.includes(unit.uid) && l.key.includes("|mark|")).map((l) => l.key.split("|mark|")[1] as string));
  const FIELD_BUFF = new Color(255, 204, 96, 255);
  const FIELD_DEBUFF = new Color(235, 70, 80, 255);
  /** The floor glow of a hero held by a layer-1 effect (gold buff, red debuff; a debuff wins) and whether it gets x2. */
  const fieldGlowOf = (unit: Unit): { color: Color; double: boolean } | null => {
    // buffs only (v4, owner: a whole-side debuff tinted every card red; the side column already shows it)
    const mine = effectLayers(S()).filter((l) => l.layer === 1 && !l.harmful && l.uids.includes(unit.uid));
    if (!mine.length) return null;
    const double = mine.some((l) => {
      const vals = [...l.amounts.values()].filter((v) => v > 0);
      const a = l.amounts.get(unit.uid) ?? 0;
      return vals.length > 1 && a > 0 && a >= 1.9 * Math.min(...vals);
    });
    return { color: mine.some((l) => l.harmful) ? FIELD_DEBUFF : FIELD_BUFF, double };
  };
  /**
   * One effect as an icon slot (owner 2026-12-06, icons only, art/ui/board/final/board-massive.png): the source's icon,
   * a gold (buff) or red (debuff) rim, one badge (turns = dark, stacks = green, shield = blue "khiên"), and the words for
   * the help tooltip.
   */
  type Fx = { icon: string | null; name: string; what: string; turns: string | null; badge?: { text: string; kind: "turns" | "stack" | "shield" }; harmful: boolean };
  const BADGE: Record<"turns" | "stack" | "shield", [Color, Color]> = {
    turns: [new Color(10, 12, 24, 255), new Color(236, 240, 248, 220)],
    stack: [new Color(10, 34, 22, 255), new Color(96, 214, 130, 255)],
    shield: [new Color(18, 40, 70, 255), new Color(120, 180, 255, 255)],
  };
  /** The help tooltip of an icon group: one row per effect (icon, name, what it does, turns left). */
  let fxTip: Node | null = null;
  const showFxTip = (list: Fx[], x: number, y: number): void => {
    hideFxTip();
    hideTooltip();
    // the help replaces any detail panel a hover or tap left open (owner 2026-12-07: nothing stale behind it)
    if (peek) ((peek = null), drawDetail());
    // as wide as its longest row needs (icon 56 px + text), never wider than 470
    const textW = Math.max(...list.map((f) => Math.max(f.name.length * 9 + (f.turns ? f.turns.length * 7 + 24 : 0), Math.min(f.what.length, 56) * 7)));
    const w = Math.min(470, Math.max(240, 56 + textW + 18));
    const perLine = Math.max(20, Math.floor((w - 74) / 5.8));
    const rowH = (f: Fx): number => 40 + Math.max(0, Math.ceil(f.what.length / perLine) - 1) * 18;
    const h = 16 + list.reduce((n, f) => n + rowH(f), 0);
    const cx = Math.min(Math.max(x, -960 + w / 2 + 8), 960 - w / 2 - 8);
    const cy = Math.min(Math.max(y + h / 2 + 30, -540 + h / 2 + 8), 540 - h / 2 - 8);
    const tip = rect(fx, w, h, cx, cy, alpha(new Color(8, 12, 26, 255), 248), V.gold, 10, 1.5);
    let top = h / 2 - 8;
    for (const f of list) {
      const rh = rowH(f);
      const ry = top - 20;
      const rim = f.harmful ? FIELD_DEBUFF : FIELD_BUFF;
      const cell = rect(tip, 34, 34, -w / 2 + 26, ry, new Color(12, 16, 30, 255), rim, 6, 2);
      if (f.icon) image(cell, f.icon, 30, 30, 0, 0);
      const tw = w - 74;
      text(tip, f.name, -w / 2 + 56 + tw / 2, ry + 9, { size: 15, title: true, color: rim, align: "left", width: tw });
      if (f.turns) text(tip, f.turns, w / 2 - 12 - 60, ry + 9, { size: 13, title: true, color: V.muted, align: "right", width: 120 });
      const body = text(tip, f.what, -w / 2 + 56 + tw / 2, ry - 10 - (rh - 40) / 2, { size: 13, color: new Color(214, 220, 232, 255), align: "left", width: tw });
      void body;
      top -= rh;
    }
    fxTip = tip;
  };
  const hideFxTip = (): void => {
    if (fxTip?.isValid) fxTip.destroy();
    fxTip = null;
  };
  /**
   * Up to 3 slots of one effect group at `at(0..2)` (parent coords): 1-3 effects show their icons; 4 or more show 2 icons and
   * a white "+N" chip in the 3rd. Hover (desktop) or tap (touch) on any of them opens the help tooltip for the whole group
   * (tip at board point `tip`). A tap never aims a card.
   */
  const fxSlots = (parent: Node, list: Fx[], at: (i: number) => [number, number], size: number, round: boolean, tip: [number, number]): void => {
    if (!list.length) return;
    const shownFx = list.length <= 3 ? list : list.slice(0, 2);
    const bind = (node: Node): void => {
      node.on(Node.EventType.MOUSE_ENTER, () => showFxTip(list, tip[0], tip[1]));
      if (parent.name !== "hero-card") node.on(Node.EventType.TOUCH_END, (e: EventTouch) => ((e.propagationStopped = true), showFxTip(list, tip[0], tip[1])));
      node.on(Node.EventType.MOUSE_LEAVE, hideFxTip);
    };
    shownFx.forEach((f, i) => {
      const [x, y] = at(i);
      const rim = f.harmful ? FIELD_DEBUFF : FIELD_BUFF;
      const holder = box("fx-slot", parent, size + 4, size + 4, x, y);
      if (round) {
        const g = holder.addComponent(Graphics);
        g.fillColor = new Color(12, 16, 30, 245);
        g.circle(0, 0, size / 2);
        g.fill();
        const clip = box("fx-clip", holder, size - 4, size - 4, 0, 0);
        clip.addComponent(Mask).type = Mask.Type.GRAPHICS_ELLIPSE;
        if (f.icon) image(clip, f.icon, size - 4, size - 4, 0, 0);
        const r = box("fx-rim", holder, size + 4, size + 4, 0, 0).addComponent(Graphics);
        r.lineWidth = 2.5;
        r.strokeColor = rim;
        r.circle(0, 0, size / 2);
        r.stroke();
      } else {
        const cell = rect(holder, size, size, 0, 0, new Color(12, 16, 30, 240), rim, 6, 2);
        if (f.icon) image(cell, f.icon, size - 6, size - 6, 0, 0);
        else text(cell, f.name.slice(0, 1), 0, 0, { size: 15, title: true, color: rim });
      }
      if (f.badge) {
        const [bg, fg] = BADGE[f.badge.kind];
        const bw = f.badge.kind === "shield" ? 34 : Math.max(18, f.badge.text.length * 7 + 8);
        const badge = rect(holder, bw, 18, size / 2 - bw / 2 + 4, -size / 2 + 3, bg, fg, 9, 1);
        text(badge, f.badge.text, 0, 0, { size: 11, title: true, color: f.badge.kind === "turns" ? C.text : fg });
      }
      bind(holder);
    });
    if (list.length > 3) {
      const [x, y] = at(2);
      const more = rect(parent, size - 4, size - 4, x, y, new Color(240, 242, 248, 255), undefined, round ? (size - 4) / 2 : 6, 0);
      text(more, `+${list.length - 2}`, 0, 0, { size: 14, title: true, color: V.ink });
      bind(more);
    }
  };
  /** A layer as one tooltip row. */
  const layerFx = (l: Layer): Fx => ({
    icon: l.icon,
    name: l.name,
    what: [l.value, l.body].filter(Boolean).join(" · "),
    turns: l.turns !== null ? `còn ${l.turns} lượt` : null,
    badge: l.turns !== null ? { text: String(l.turns), kind: "turns" } : undefined,
    harmful: l.harmful,
  });
  /**
   * ZONE layers, icons only (owner 2026-12-06): the whole side = a vertical column of up to 3 round icons just left of lane 1
   * on that row; a cell subset = a band around exactly those cells and one icon chip on the band's top edge.
   */
  const drawFieldEffects = (state: GameState, me: Side): void => {
    const layers = effectLayers(state);
    for (const side of ["A", "B"] as const) {
      const bottom = side === me;
      const rowY = (bottom ? ROW_Y.bottom : ROW_Y.top) + CARD_DY;
      const whole = layers.filter((l) => l.side === side && l.layer === 1).sort((a, b) => b.order - a.order).map(layerFx);
      const px = laneX(0) - ZONE_W / 2 - 30;
      const wn = Math.min(3, whole.length);
      fxSlots(board, whole, (i) => [px, rowY + ((wn - 1) / 2) * 48 - i * 48], 40, true, [px + 260, rowY - 40]);
      layers.filter((l) => l.side === side && l.layer === 2).forEach((l, i) => {
        let lanes = l.lanes.filter((n) => n >= 0);
        // Núi Hút covers the enemy cells facing Orrund's lane and its two neighbours, always those cells (2 at the edge)
        if (l.key.includes("|orrund.q|")) {
          const src = state.units.find((u) => u.heroId === "orrund" && u.side !== l.side && u.lane !== TOKEN_LANE);
          if (src) lanes = [src.lane - 1, src.lane, src.lane + 1].filter((n) => n >= 0 && n < 5);
        }
        if (!lanes.length) return;
        // nested bands (several zones on shared cells) step out 7 px each so their lines never sit on one another
        const out = 6 + i * 7;
        const lo = laneX(Math.min(...lanes)) - ZONE_W / 2 - out;
        const hi = laneX(Math.max(...lanes)) + ZONE_W / 2 + out;
        const color = l.harmful ? FIELD_DEBUFF : FIELD_BUFF;
        const bh = ZONE_H + 2 * out;
        // arena look (2026-12-10): no outline band around the cells (not in the approved mockup); the icon chip stays
        void color;
        // the chip on the band's top edge, clear of the first card's role icon (top-left corner); one chip per band, stepped
        const cx = lo + 84 + i * 48;
        const cy = rowY + bh / 2;
        fxSlots(board, [layerFx(l)], () => [cx, cy], 38, true, [cx + 200, cy - 60]);
      });
    }
  };
  /** A soft glow on the mat under a hero's zone while a layer-1 effect holds it; stronger with an "x2" tag when doubled. */
  const floorGlow = (unit: Unit, x: number, cy: number): void => {
    const f = fieldGlowOf(unit);
    if (!f) return;
    const c = f.color;
    const g = box("floor-glow", board, ZONE_W + 60, ZONE_H + 60, x, cy).addComponent(Graphics);
    // soft: the Ô layer's red dashed outline and the zone bands must stay readable over it (v3 stress check)
    for (let i = 0; i < 6; i++) {
      g.fillColor = alpha(c, (f.double ? 16 : 8) + i * (f.double ? 6 : 4));
      g.roundRect(-ZONE_W / 2 - 26 + i * 5, -ZONE_H / 2 - 26 + i * 5, ZONE_W + 52 - i * 10, ZONE_H + 52 - i * 10, 26 - i * 2);
      g.fill();
    }
    if (f.double) {
      g.lineWidth = 3;
      g.strokeColor = alpha(c, 200);
      g.roundRect(-ZONE_W / 2 - 2, -ZONE_H / 2 - 2, ZONE_W + 4, ZONE_H + 4, 14);
      g.stroke();
    }
    if (f.double) {
      // drawn into the fx-under order: the tag sits on the zone's top-right corner, above the card frame later on
      doubled.push({ x: x + ZONE_W / 2 - 18, y: cy + ZONE_H / 2 - 4, color: c });
    }
  };
  /** "x2" tags collected by floorGlow, drawn after the cards so they sit above them. */
  let doubled: { x: number; y: number; color: Color }[] = [];
  const drawDoubled = (): void => {
    for (const d of doubled) {
      const tag = rect(board, 34, 22, d.x, d.y, d.color, undefined, 6, 0);
      text(tag, "x2", 0, 0, { size: 14, title: true, color: V.ink });
    }
    doubled = [];
  };

  /** A token as a round medallion (anatomy 2026-12-06) at the side of its summoner's zone, its HP under it. */
  const TOKEN_D = 52;
  const drawTokenMedal = (unit: Unit, x: number, y: number, mine: boolean, look: UnitLook, click?: () => void): Node => {
    const sh = unit.shield + (unit.shieldPhysical ?? 0) + (unit.shieldMagic ?? 0);
    const d = TOKEN_D;
    const node = box("token-medal", board, d + 12, d + 34, x, y);
    const ring = look.chosen ? V.gold : click && look.targeting ? V.teal : mine ? V.blue : V.red;
    const g = node.addComponent(Graphics);
    g.fillColor = alpha(ring, 60);
    g.circle(0, 0, d / 2 + 6);
    g.fill();
    g.fillColor = new Color(10, 14, 28, 255);
    g.circle(0, 0, d / 2);
    g.fill();
    const clip = box("token-clip", node, d - 6, d - 6, 0, 0);
    clip.addComponent(Mask).type = Mask.Type.GRAPHICS_ELLIPSE;
    image(clip, tokenArt(unit.heroId), (d - 6) * 1.5, d - 6, 0, 0);
    const rim = box("token-rim", node, d + 8, d + 8, 0, 0).addComponent(Graphics);
    rim.lineWidth = 4;
    rim.strokeColor = V.gold;
    rim.circle(0, 0, d / 2);
    rim.stroke();
    rim.lineWidth = 2;
    rim.strokeColor = ring;
    rim.circle(0, 0, d / 2 + 3);
    rim.stroke();
    // HP as an arc round the rim (green / red), Shield continuing it in pale blue, and the number in a pill on the foot
    const total = Math.max(unit.base.maxHp, unit.hp + sh);
    const arc = box("token-hp", node, d + 16, d + 16, 0, 0).addComponent(Graphics);
    arc.lineWidth = 5;
    const start = Math.PI / 2;
    const hpEnd = start - (Math.PI * 2 * Math.max(0, unit.hp)) / total;
    arc.strokeColor = mine ? V.green : V.red;
    if (unit.hp > 0) (arc.arc(0, 0, d / 2 + 7, start, hpEnd, false), arc.stroke());
    if (sh > 0) {
      arc.strokeColor = SHIELD_PALE;
      arc.arc(0, 0, d / 2 + 7, hpEnd, hpEnd - (Math.PI * 2 * sh) / total, false);
      arc.stroke();
    }
    const pill = rect(node, 54, 18, 0, -d / 2 - 4, alpha(C.bg, 240), alpha(V.gold, 170), 9, 1);
    text(pill, `${Math.round(unit.hp)}${sh > 0 ? `+${Math.round(sh)}` : ""}`, 0, 0, { size: 12, title: true, width: 52 });
    if (unit.expiresTurns !== undefined && unit.expiresTurns < 99) {
      const badge = rect(node, 22, 22, d / 2 - 2, d / 2 - 4, new Color(14, 16, 30, 255), V.gold, 11, 1.5);
      text(badge, String(unit.expiresTurns), 0, 0, { size: 12, title: true });
    }
    return node;
  };

  /**
   * A unit as a hero card, after the card anatomy (art/ui/board/anatomy, 2026-12-06): the face (upper middle) is never
   * covered; fixed info hugs the edges; transient things (target tag, numbers) sit outside the top edge.
   *   top-left role icon · top-right damage-type icon · left edge 3 item slots · no status icons (the shared status VFX
   *   shows them; the left panel lists them in words) · stack pill over the name · bottom plate name + HP bar (Shield a
   *   pale-blue segment, "khiên N" by the HP number) · dead = grey, "Hồi sinh sau N vòng" · hard CC tints the border.
   * (x, y) is the slot point; the card is centred CARD_DY below it. A token is a round medallion (drawTokenMedal).
   */
  const drawUnit = (unit: Unit, x: number, y: number, mine: boolean, click?: () => void, look: UnitLook = { targeting: false, chosen: false }): void => {
    const dead = unit.respawnRound !== null;
    const sh = unit.shield + (unit.shieldPhysical ?? 0) + (unit.shieldMagic ?? 0);
    const glow = look.chosen ? V.gold : click && look.targeting ? V.teal : null;
    if (unit.token) {
      const holder = drawTokenMedal(unit, x, y, mine, look, click);
      peekAt(holder, () => ({ kind: "unit", uid: unit.uid }));
      if (click) onTap(holder, click);
      return;
    }
    const cy = y + CARD_DY;
    if (glow) {
      rect(board, CARD_W + 34, CARD_H + 34, x, cy, alpha(glow, look.chosen ? 70 : 55), undefined, 22, 0);
      rect(board, CARD_W + 18, CARD_H + 18, x, cy, alpha(glow, look.chosen ? 150 : 120), glow, 14, look.chosen ? 6 : 5);
    }
    // hard crowd control: no border tint, the shared status VFX loop (cc-looks) already reads from across the board
    const card = box("hero-card", board, CARD_W, CARD_H, x, cy);
    unitCards.set(unit.uid, card);
    // only while a target is being chosen: a card that needs no target (Trăng Máu) leaves the board bright
    if (look.targeting && aiming && !click && !look.chosen) card.addComponent(UIOpacity).opacity = 115;
    skin(card, "moon/label", CARD_W, CARD_H);
    const clip = moonArt(card, "art/heroes/" + unit.heroId + "/card", CARD_W - 4, 200, 30, 1.1);
    if (dead) rect(clip, CARD_W, 198, 0, 0, alpha(C.bg, 200), undefined, 0, 0);
    skin(card, "moon/card", CARD_W, CARD_H);
    drawStatusLook(unit, x, y + 20, 140);
    // the shared look of each crowd control (vfx/cc-looks.ts), whatever caused it
    ccLook(board, unit.statuses.map((st) => st.id), x, y + 20, 140);
    const uid = unit.uid;
    // the role at the top-left: the painted round role icon ONLY (owner 2026-12-07 "không cần nói đấu sĩ"); its name is in
    // the hover / tap help and the detail panel. Loaded by file name (resources/skin/roles/<role>.png) so a new set drops in.
    // v6 set A (owner pick 2026-12-10 "vẽ lại đơn giản" -> A, art/ui/board/roles/v6): a gold symbol on its own painted dark disc
    // with a gold rim, so it is drawn as is, filling the frame's socket
    const RD = 38;
    const role = image(card, `skin/roles/${unit.role}`, RD, RD, ROLE_AT.x, ROLE_AT.y);
    peekIcon(role, () => ({ icon: `skin/roles/${unit.role}`, title: ROLE[unit.role] ?? unit.role, sub: `Vai trò · ${DAMAGE[unit.damageType] ?? ""}`, body: `${ROLE_TEXT[unit.role] ?? ""}\n${DAMAGE_TEXT[unit.damageType] ?? ""}` }), uid);
    // 3 worn items: always RULES.itemSlots squares down the left edge (an empty one is a dim dashed outline)
    const IS = 30;
    const worn = unit.items ?? [];
    for (let i = 0; i < RULES.itemSlots; i++) {
      const iy = 10 - i * (IS + 4);
      const ix = -CARD_W / 2 + 22;
      const itemId = worn[i];
      if (flying.has(unit.itemCardIds?.[i] ?? "")) continue;
      if (!itemId) continue; // frame B (owner 2026-12-10): an empty item slot draws nothing
      const cell = rect(card, IS + 2, IS + 2, ix, iy, new Color(12, 16, 30, 255), V.gold, 0, 1.5);
      image(cell, `art/cards/${itemId}`, IS - 3, IS - 3, 0, 0);
      peekIcon(cell, () => ({ kind: "card", card: { cid: `worn-${itemId}`, kind: "item", itemId }, side: unit.side }), uid);
    }
    // 4 effects on THIS hero, icons only (owner 2026-12-06): the icon of the skill / spell / item that caused it, down the right
    // edge; buffs and the hero's own counters (green stack badge) first, then debuffs; one that is part of a zone shows once on
    // the zone instead. 1-3 effects = 3 icons, 4+ = 2 icons and "+N"; hover/tap = the help tooltip. The shared status VFX still
    // plays on the card.
    const all = effectsOf(unit);
    const zoned = new Set(effectLayers(S()).filter((l) => l.uids.includes(unit.uid)).map((l) => l.key));
    const shared = groupedMarks(S(), unit);
    const own = all.filter((e) => (e.kind === "stack" ? !(e.key && shared.has(e.key)) : !(e.src && zoned.has(`${unit.side}|${e.src}`))));
    const toFx = (e: Effect): Fx => {
      const [title, ...from] = e.name.split(" · ");
      const turns = e.kind !== "stack" && e.count && e.count !== "∞" ? e.count : null;
      return {
        icon: e.icon,
        name: (title ?? e.name).replace(/ \(\d+ lượt\)$/, ""),
        what: [from.join(" · "), e.detail ?? ""].filter(Boolean).join(" · ") || (e.kind === "stack" ? "Cộng dồn của nội tại" : ""),
        turns: turns ? `còn ${turns} lượt` : null,
        badge: e.kind === "stack" ? (e.count ? { text: e.count, kind: "stack" } : undefined) : turns ? { text: turns, kind: "turns" } : undefined,
        harmful: e.kind === "harmful",
      };
    };
    const list = [...own.filter((e) => e.kind === "helpful"), ...own.filter((e) => e.kind === "stack"), ...own.filter((e) => e.kind === "harmful")].map(toFx);
    const sx = CARD_W / 2 - 25;
    fxSlots(card, list, (i) => [sx, 40 - i * 39], 36, false, [x + sx + 60, cy + 40]);
    text(card, heroName(unit.heroId), 0, NAME_Y, { size: 23, title: true, color: new Color(255, 243, 214), width: 168 });
    const bw = HP_BAR.w;
    const frame = box("health", card, bw, HP_BAR.h, 0, HP_BAR.y);
    if (!dead) hpBar(frame, unit, bw, HP_BAR.h, 0, 0, mine ? new Color(46, 159, 96) : new Color(197, 53, 61));
    const left = dead ? Math.max(0, (unit.respawnRound as number) - S().round) : 0;
    const hpLine = dead ? (left > 0 ? `Hồi sinh sau ${left} vòng` : "Hồi sinh vòng này") : sh > 0 ? `${Math.round(unit.hp)}/${unit.base.maxHp} +${Math.round(sh)}` : `${Math.round(unit.hp)} / ${unit.base.maxHp}`;
    text(frame, hpLine, 0, 0, dead ? { size: 12, bold: true, width: bw - 6, outline: 2 } : { size: sh > 0 ? 15 : 17, num: true, width: bw - 6, outline: 2 });
    // the chosen target: gold ring (above) + "MỤC TIÊU"; a chain link aiming here: gold "MỤC TIÊU · LÁ n" (outside the top edge)
    const aims = shown || staging ? undefined : chainAims.get(unit.uid);
    // v4: the tag sits INSIDE the card's top frame, right of the role icon (outside the top edge it covered the cell-mark
    // outline, the zone bands and the lane labels); it never reaches the face
    const TAG_X = 24;
    const TAG_Y = 104; // the frame's top bar, between the art window and the crest
    if (!look.chosen && click && look.targeting && aiming) {
      const tag = rect(card, 112, 24, TAG_X, TAG_Y, V.teal, new Color(6, 35, 31, 255), 6, 1.5);
      text(tag, "Chạm để nhắm", 0, 0, { size: 13, title: true, color: new Color(6, 35, 31, 255) });
    } else if (look.chosen || aims) {
      const label = look.chosen ? "Mục tiêu" : `Mục tiêu · lá ${aims?.join(", ")}`;
      const w = Math.min(CARD_W - 60, label.length * 7.6 + 18);
      const tag = rect(card, w, 24, CARD_W / 2 - 10 - w / 2, TAG_Y, V.gold, V.ink, 6, 1.5);
      text(tag, label, 0, 0, { size: 13, title: true, color: V.ink, width: w - 6 });
    }
    onTap(card, () => {
      if (look.targeting) click?.();
      else openHero(unit, click);
    });
  };


  /** One effect square: the icon of what caused it, a number, a name for the tooltip, and its kind (frame colour). */
  type Effect = { icon: string | null; count: string; name: string; kind: "harmful" | "helpful" | "stack"; glyph?: string; detail?: string; key?: string; src?: string };

  /** Painted status icons (resources/status/, docs/VFX.md "Luật trình bày trạng thái"): they win over the source skill's icon. */
  const STATUS_ICON: Record<string, string> = {
    // set A (owner pick 2026-12-10, art/status-icons/v3): round painted badges; old object icons stay for cc-looks.ts
    stun: "status/badge/stun", silence: "status/badge/silence", root: "status/badge/root", blind: "status/badge/blind", charm: "status/badge/charm",
    "borvik.frostmark": "status/badge/frost", "ravessa.shadow": "status/shadow", "malus.pollen": "status/pollen",
  };
  /** Statuses an item applies (source = the wearer, no skill id), by the items that apply them (LIST.md). */
  const ITEM_STATUS: Record<string, string[]> = { grievous: ["quy_thu"], "item.mat_na_liandry.ashes": ["mat_na_liandry"] };
  /** Stacks shown as an icon with their count although the hero's plugin declares no mark for them. */
  const STACK_ICON: Record<string, { icon: string; name: string }> = { "malus.apples": { icon: "status/apple", name: "Táo" } };

  /** A unit's effects (owner, 2026-11-29): statuses with the icon of the skill that applied them, then declared stacks. */
  const effectsOf = (unit: Unit): Effect[] => {
    const out: Effect[] = [];
    for (const status of unit.statuses) {
      const def = host.statuses.get(status.id);
      if (def?.hidden) continue;
      const skill = status.skillId ? skillOf(status.skillId) : undefined;
      const source = status.sourceUid ? S().units.find((u) => u.uid === status.sourceUid) : undefined;
      // the icon of what CAUSED it (owner 2026-12-06): the spell's card art, the skill's icon, else the source hero's passive;
      // never a generic status picture
      const spell = status.skillId ? host.spells.get(status.skillId) : undefined;
      // an item's status carries only its wearer as source (LIST.md: Quỷ Thư Morello, Mặt Nạ Liandry)
      const item = !status.skillId && source ? ITEM_STATUS[status.id]?.find((id) => source.items?.includes(id)) : undefined;
      const icon = spell ? `art/cards/${spell.id}` : item ? `art/cards/${item}` : skill ? `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}` : source && !source.token ? `art/heroes/${source.heroId}/p` : null;
      const from = status.skillId && host.spells.get(status.skillId) ? ` · từ phép ${host.spells.get(status.skillId)?.name}` : skill ? ` · từ ${skill.slot} ${skill.name}` : source ? ` · từ ${heroName(source.heroId)}` : "";
      const detail = skill ? explain(SKILL_TEXT[skill.id], source && !source.token ? source.base : statsOf(skillHero(skill.id))) : undefined;
      out.push({ src: `${status.skillId ?? ""}|${status.id}`, detail: detail ?? (spell ? explain(SKILL_TEXT[`spell:${spell.id}`], null) : undefined), glyph: STATUS_GLYPH[status.id], icon, count: status.turns >= 99 ? "∞" : String(status.turns), name: `${def?.name ?? status.id}${status.turns >= 99 ? "" : ` (${status.turns} lượt)`}${from}`, kind: def?.harmful ? "harmful" : "helpful" });
    }
    for (const [key, n] of Object.entries(unit.stacks)) {
      const mark = host.marks.get(key);
      const own = STACK_ICON[key];
      if (!mark && own && n > 0) {
        out.push({ icon: own.icon, count: String(Math.round(n)), name: `${own.name}: ${Math.round(n)}`, kind: "stack" });
        continue;
      }
      if (!mark || n <= 0) continue;
      const markSkill = mark.slot === "P" ? `${mark.heroId}.p` : host.heroes.get(mark.heroId)?.skills[mark.slot].id;
      const detail = markSkill ? explain(SKILL_TEXT[markSkill], statsOf(mark.heroId)) : undefined;
      out.push({ key, detail, icon: `art/heroes/${mark.heroId}/${mark.slot.toLowerCase()}`, count: mark.plain ? "" : String(Math.round(n)), name: `${mark.name}: ${Math.round(n)}`, kind: "stack" });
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
      // a soft cloth blindfold across the whole art width, tilted, feathered edges (v4: the old hard 140 px box over the
      // face read as a broken panel)
      // across the eyes: the portrait's eye line sits ~0.3 x size below the look's centre
      const band = box("blind-band", board, CARD_W, 60, x, y - size * 0.3);
      band.angle = -6;
      const b = band.addComponent(Graphics);
      for (let i = 0; i < 5; i++) {
        const h = 30 - i * 5;
        b.fillColor = new Color(16, 12, 30, 60 + i * 36);
        b.roundRect(-(CARD_W - 18) / 2, -h / 2, CARD_W - 18, h, h / 2);
        b.fill();
      }
      b.lineWidth = 1.5;
      b.strokeColor = new Color(150, 120, 200, 120);
      b.moveTo(-(CARD_W - 30) / 2, 7); b.lineTo((CARD_W - 30) / 2, 7);
      b.moveTo(-(CARD_W - 30) / 2, -7); b.lineTo((CARD_W - 30) / 2, -7);
      b.stroke();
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
    // (the common statuses' round badges moved to the card's right-edge status column, anatomy 2026-12-06)
  };

  /**
   * A row of effect squares centred at (x, y): at most 3, then one "+N" square; hovering it lists them all.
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
      if (e.count) {
        const badge = rect(cell, 20, 16, size / 2 - 6, -size / 2 + 6, alpha(C.bg, 240), undefined, 4);
        text(badge, e.count, 0, 0, { size: 12, title: true });
      }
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
  };

  /** Order of a slot's source stacks, as they detonate (engine detonateSlotMarks): passive, Q, R, then untagged marks. */
  const SLOT_SOURCE_ORDER: Record<string, number> = { passive: 0, Q: 1, R: 2 };

  /**
   * Lane-slot marks (owner, 2026-12-05: "icon trên tướng ở trên, icon trên ô ở dưới"): engine `GameState.slotMarks` drawn as
   * ROUND badges with a green rim BELOW the lane tile they sit on, under the HP number. A mark belongs to the lane, not the
   * hero: it stays put when heroes move. A mark of side S waits on the OTHER side's slot of its lane. Marks are grouped by
   * (that slot, owner, source); a group shows its source skill's icon (passive p, Q q, R r) and ×count, where count is the
   * NUMBER of marks (each shot adds 1,0 Dấu Tên; the summed damage of the group is in the tooltip). Several groups on one slot
   * sit side by side, centred under the lane.
   */
  const drawSlotMarks = (state: GameState, me: Side): void => {
    type Group = { key: string; tile: Side; lane: number; first: SlotMark; count: number; amount: number };
    const groups = new Map<string, Group>();
    for (const mark of state.slotMarks ?? []) {
      const tile: Side = mark.side === "A" ? "B" : "A";
      const key = JSON.stringify([tile, mark.lane, mark.ownerUid, mark.source ?? `skill:${mark.skillId}`]);
      const group = groups.get(key);
      if (group) (group.count += 1), (group.amount += mark.amount);
      else groups.set(key, { key, tile, lane: mark.lane, first: mark, count: 1, amount: mark.amount });
    }
    if (groups.size === 0) return;
    // Ô layer (board-3v3, 2026-12-06): a red dashed glowing outline around the marked cell, and ONE pill under it with each
    // group's source icon and count, then "Dấu Tên · nổ đầu lượt <side>". The mark belongs to the cell, not the hero.
    const bySlot = new Map<string, Group[]>();
    for (const g of groups.values()) {
      const slot = `${g.tile}:${g.lane}`;
      bySlot.set(slot, [...(bySlot.get(slot) ?? []), g]);
    }
    const RED = new Color(235, 70, 80, 255);
    for (const list of bySlot.values()) {
      list.sort((a, b) => (a.first.ownerUid < b.first.ownerUid ? -1 : a.first.ownerUid > b.first.ownerUid ? 1 : 0)
        || (SLOT_SOURCE_ORDER[a.first.source ?? ""] ?? 3) - (SLOT_SOURCE_ORDER[b.first.source ?? ""] ?? 3));
      const first = list[0] as Group;
      const x = laneX(first.lane);
      const bottom = first.tile === me;
      const cy = (bottom ? ROW_Y.bottom : ROW_Y.top) + CARD_DY;
      // the dashed glowing outline
      const g = box("slot-cell", board, ZONE_W + 20, ZONE_H + 20, x, cy).addComponent(Graphics);
      g.lineWidth = 8;
      g.strokeColor = alpha(RED, 50);
      g.roundRect(-ZONE_W / 2 - 4, -ZONE_H / 2 - 4, ZONE_W + 8, ZONE_H + 8, 14);
      g.stroke();
      g.lineWidth = 4;
      g.strokeColor = new Color(255, 120, 120, 255);
      const w = ZONE_W + 8;
      const h = ZONE_H + 8;
      const dash = 10;
      for (let t = 0; t < w; t += dash * 2) {
        const e = Math.min(w, t + dash);
        g.moveTo(-w / 2 + t, h / 2); g.lineTo(-w / 2 + e, h / 2);
        g.moveTo(-w / 2 + t, -h / 2); g.lineTo(-w / 2 + e, -h / 2);
      }
      for (let t = 0; t < h; t += dash * 2) {
        const e = Math.min(h, t + dash);
        g.moveTo(-w / 2, -h / 2 + t); g.lineTo(-w / 2, -h / 2 + e);
        g.moveTo(w / 2, -h / 2 + t); g.lineTo(w / 2, -h / 2 + e);
      }
      g.stroke();
      // icons only under the cell: one round icon per source group (any hero's cell mark), turns badge; 4+ = 2 icons and "+N"
      const fxList: Fx[] = list.map((gr) => {
        const mark = gr.first;
        const ownerUnit = state.units.find((u) => u.uid === mark.ownerUid);
        const skill = skillOf(mark.skillId);
        const prefix = mark.skillId.split(".")[0] ?? "";
        const hero = (skill && skillHero(skill.id)) || (host.heroes.has(prefix) ? prefix : "") || (ownerUnit && !ownerUnit.token ? ownerUnit.heroId : "");
        const slot = mark.source === "passive" ? "p" : mark.source === "Q" ? "q" : mark.source === "R" ? "r" : (skill?.slot.toLowerCase() ?? "p");
        const name = slot === "p" ? `Nội tại${hero ? ` ${heroName(hero)}` : ""}` : skill ? `${skill.slot} ${skill.name}` : slot.toUpperCase();
        const damage = (DAMAGE[mark.type] ?? "Sát thương").toLowerCase();
        return {
          icon: hero ? `art/heroes/${hero}/${slot}` : null,
          name: `Dấu trên ô · ${name}`,
          what: `${gr.count} dấu, tổng ${Math.round(gr.amount)} ${damage}; nằm trên ô, tướng nào đứng đây lúc nổ thì nhận. Nổ đầu lượt kế của ${sideLabel(mark.side)}.`,
          turns: "nổ lượt kế",
          badge: { text: gr.count > 1 ? `×${gr.count}` : "1", kind: gr.count > 1 ? "stack" : "turns" },
          harmful: true,
        };
      });
      const py = cy - ZONE_H / 2 - 4;
      const n = Math.min(3, fxList.length);
      fxSlots(board, fxList, (i) => [x + (i - (n - 1) / 2) * 42, py], 36, true, [x + 120, py - 40]);
    }
  };

  /**
   * A card stack beside the field (Yu-Gi-Oh deck / graveyard): a pile zone in the mat, the stack's thickness by its count,
   * a card back (or the grave's top card face up) and its count; a label under it.
   */
  const pile = (parent: Node, x: number, y: number, w: number, h: number, back: "deck" | "grave" | "foe", count: number, label: string, top?: Card, side?: Side): Node => {
    const node = box("pile-" + back, parent, w, h, x, y);
    if (back !== "grave") {
      const me = bottomSide();
      const owner = back === "foe" ? (me === "A" ? "B" : "A") : me;
      for (let i = Math.min(3, Math.ceil(count / 8)); i >= 0; i--) {
        if (count) drawCardBack(node, w, -i * 2, i * 3, backArt(owner));
        else skin(node, "moon/panel", w, h, 0, 0, 0.26);
      }
    } else if (top) {
      drawShortCard(node, faceOf(top), w);
      if (side) peekAt(node, () => ({ kind: "card", card: top, side }));
    } else skin(node, "moon/panel", w, h, 0, 0, 0.26);
    const badge = image(node, "skin/moon/medal", 45, 45, 0, count ? -h / 2 + 10 : 0);
    text(badge, String(count), 0, 0, { size: 22, num: true });
    text(parent, label, x, y - h / 2 - 29, { size: 21, title: true, color: new Color(255, 240, 212) });
    return node;
  };

  /** Lives as kit5 hearts (owner lock 1: same pips both sides, lost lives dark), from x, `size` px each. */
  const hearts = (lost: number, x: number, y: number, size = 21): void => {
    for (let i = 0; i < RULES.lives; i++) kit(board, i < RULES.lives - lost ? "kit5/bar/pip-on" : "kit5/bar/pip-off", size, size, x + size / 2 + i * (size + 3), y);
  };

  const levels: Record<Side, { value?: number }> = { A: {}, B: {} };
  const plate = (side: Side, x: number, y: number): void => {
    const p = S().players[side];
    skin(board, "moon/label", 328, 86, x, y);
    const ring = image(board, "skin/moon/medal", 106, 106, x - 154, y);
    const lead = p.roster[0];
    if (lead) {
      const clip = box("face-clip", ring, 94, 94);
      clip.addComponent(Mask).type = Mask.Type.GRAPHICS_ELLIPSE;
      image(clip, "art/heroes/" + lead + "/portrait", 94, 94);
    }
    text(board, ellipsize(sideLabel(side), 14), x + 6, y + 16, { size: 25, title: true, color: new Color(255, 236, 207), align: "left", width: 190 });
    hearts(p.livesLost, x - 89, y - 17, 22);
    manaOrb(board, p.mana, RULES.mana.max, x + 157, y, 0.71, levels[side]);
  };

  const drawSides = (state: GameState, me: Side, foe: Side): void => {
    const p = state.players[foe];
    plate(foe, -739, 479);
    plate(me, -739, -436);
    const n = p.hand.length;
    const step = Math.min(46, 310 / Math.max(n - 1, 1));
    for (let i = 0; i < n; i++) {
      const offset = i - (n - 1) / 2;
      const back = drawCardBack(board, FOE_HAND.w, FOE_HAND.x + offset * step, FOE_HAND.y + Math.abs(offset) * 3, backArt(foe));
      back.angle = offset * 3;
    }
    if (state.chain.length && !shown && !staging) return;
    pile(board, PILE.foeDeck.x, PILE.foeDeck.y, STACK.w, STACK.h, "foe", p.deck.length, "Bộ bài");
    pile(board, PILE.foeGrave.x, PILE.foeGrave.y, STACK.w, STACK.h, "grave", p.grave.length, "Mộ", p.grave.at(-1), foe);
    // The extra card is generated, so only the real deck has a draw pile.
    pile(board, PILE.deck.x, PILE.deck.y, STACK.w, STACK.h, "deck", state.players[me].deck.length, "Bộ bài");
    pile(board, PILE.grave.x, PILE.grave.y, STACK.w, STACK.h, "grave", state.players[me].grave.length, "Mộ", state.players[me].grave.at(-1), me);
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

  /** The detail panel, shown only while the pointer is over a card or a unit (floats over the left column). */
  const drawDetail = (): void => {
    clear(detail);
    if (!peek) return;
    const state = S();
    if (peek.kind === "card") return drawCardDetail(peek.card, peek.side);
    if (peek.kind === "info") return drawInfoDetail(peek.info);
    const current = peek;
    const unit = current.kind === "unit" ? state.units.find((u) => u.uid === current.uid) : (heroAsUnit(current.heroId, current.side) ?? undefined);
    if (unit) drawInspector(unit);
  };

  /** Sets what the pointer is over (null when it leaves) and redraws the left panel. */
  const peekAt = (node: Node, what: () => Peek): void => {
    node.on(Node.EventType.MOUSE_ENTER, () => ((peek = what()), drawDetail()));
    node.on(Node.EventType.MOUSE_LEAVE, () => ((peek = null), drawDetail()));
  };

  /** A card shown big in the left panel with its whole text, numbers worked out for its caster. */
  const drawCardDetail = (card: Card, side: Side): void => {
    rect(detail, 320, 750, LEFT_X, 80, alpha(V.bg, 250), undefined, 16, 0);
    const panel = skin(detail, "moon/panel", 330, 760, LEFT_X, 80, 0.35);
    const face = faceOf(card);
    drawShortCard(panel, face, 250, 0, 160);
    let full = face.desc ?? "";
    let header = face.type ?? "";
    if (card.kind === "skill") {
      const [title, sub, body] = skillLines(card.skillId, card.heroId, side);
      header = `${title} · ${sub}`;
      full = body ?? "";
    } else if (card.kind === "spell") {
      const spell = host.spells.get(card.spellId);
      header = `${spell?.speed === "quick" ? "Phép Nhanh" : "Phép Thường"} · không tốn mana`;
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

  /** One icon of a card explained in the left panel: the icon big, its name, what it is, what it does. */
  const drawInfoDetail = (info: Info): void => {
    rect(detail, 320, 460, LEFT_X, 120, alpha(V.bg, 250), undefined, 16, 0);
    const panel = skin(detail, "moon/panel", 330, 470, LEFT_X, 120, 0.35);
    if (info.icon) image(panel, info.icon, 112, 112, 0, 140);
    text(panel, info.title, 0, info.icon ? 60 : 160, { size: 24, title: true, color: C.gold, width: 290 });
    if (info.sub) text(panel, info.sub, 0, info.icon ? 28 : 128, { size: 15, color: C.muted, width: 290 });
    if (info.body) text(panel, info.body, 0, (info.icon ? -10 : 90) - Math.max(0, Math.ceil(info.body.length / 34) - 1) * 10, { size: 16, width: 290, align: "left" });
  };

  const drawInspector = (unit: Unit): void => {
    const preview = skin(detail, "moon/panel", 310, 454, LEFT_X, 80);
    image(preview, "art/heroes/" + unit.heroId + "/card", 270, 270, 0, 68);
    text(preview, heroName(unit.heroId), 0, -102, { title: true, size: 32 });
    text(preview, ROLE[unit.role], 0, -146, { italic: true, size: 23 });
    text(preview, "Máu " + unit.base.maxHp + "   ·   Công " + unit.base.ad, 0, -186, { size: 19 });
  };

  // One inspector for the portrait, role, worn item and status taps.
  const openHero = (unit: Unit, action?: () => void): void => {
    const hero = host.heroes.get(unit.heroId);
    if (!hero || staging || shown || selection && selection.kind !== "summon") return;
    clear(detail);
    peek = null;
    hideFxTip();
    hideTooltip();
    const close = (): void => {
      clear(inspector);
      inspectVisible?.(false);
    };
    close();
    inspectVisible?.(true);
    const shade = veil(inspector, close, 194);
    const opacity = shade.addComponent(UIOpacity);
    opacity.opacity = 0;
    tween(opacity).to(0.16, { opacity: 255 }).start();
    const panel = skin(inspector, "moon/panel", 1500, 860);
    panel.on(Node.EventType.TOUCH_END, (e: EventTouch) => { e.propagationStopped = true; });
    panel.setScale(0.955, 0.955);
    tween(panel).to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: "cubicOut" }).start();
    const ivory = new Color(250, 232, 205);
    const art = "art/heroes/" + unit.heroId + "/";
    const portrait = box("illustration", panel, 638, 816, -409, 0);
    portrait.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
    image(portrait, art + (unit.heroId === "sangrath" && SANGRATH_STUDY ? "splash" : "card"), 816, 816);
    // Soft falloff behind the name and the gear without a second nested frame.
    const fade = box("falloff", portrait, 638, 816).addComponent(Graphics);
    for (let i = 0; i < 80; i++) {
      fade.fillColor = new Color(12, 12, 26, Math.round(244 * Math.pow(1 - i / 80, 0.94)));
      fade.rect(-319, -408 + i * 9, 638, 9);
      fade.fill();
    }
    skin(panel, "moon/rim", 1500, 860);
    const cross = box("close", panel, 74, 74, 700, 377);
    text(cross, "×", 0, 0, { system: true, color: ivory, size: 46 });
    onTap(cross, close);
    text(panel, hero.name, -400, -90, { size: 73, title: true, width: 556, align: "left", color: ivory, outline: 1 });
    text(panel, ROLE[unit.role] + "  ·  Ô " + (unit.lane + 1) + "  ·  " + sideLabel(unit.side), -400, -158, { size: 31, italic: true, width: 556, align: "left", color: ivory });
    const sh = unit.shield + (unit.shieldMagic ?? 0) + (unit.shieldPhysical ?? 0);
    hpBar(panel, unit, 472, 36, -442, -221, unit.side === bottomSide() ? new Color(43, 146, 86) : C.enemy);
    text(panel, Math.round(unit.hp) + " / " + unit.base.maxHp + (sh ? "  +" + Math.round(sh) : ""), -442, -220, { num: true, size: 26 });
    const copy = box("description", panel, 735, 205, 316, -149);
    let restoreSkill = (): void => {};
    const describe = (name: string, sub: string, body: string): void => {
      clear(copy);
      text(copy, name, -100, 62, { size: name.length > 25 ? 28 : 37, italic: true, color: ivory, align: "left", width: 526 });
      text(copy, sub, 265, 62, { size: 23, color: ivory, width: 198, align: "right" });
      const desc = text(copy, body, 0, -40, { size: 23, width: 728, align: "left" });
      const label = desc.getComponent(Label)!;
      label.overflow = Label.Overflow.SHRINK;
      label.verticalAlign = Label.VerticalAlign.TOP;
      desc.getComponent(UITransform)!.setContentSize(728, 130);
    };
    for (let i = 0; i < RULES.itemSlots; i++) {
      const id = unit.items?.[i];
      const cell = rect(panel, 94, 94, -631 + i * 111, -322, new Color(19, 19, 33, 195), alpha(ivory, id ? 220 : 90), 0, 2);
      if (!id) continue;
      image(cell, "art/cards/" + id, 90, 90);
      onTap(cell, () => {
        const item = faceOf({ kind: "item", itemId: id, cid: "worn-" + i });
        focus.setPosition(-631 + i * 111, -322);
        const remove = match.legal().find(a => a.type === "unequip" && a.unitUid === unit.uid && a.slot === i && a.itemId === id);
        const preview = remove && tryAction(match.world, unit.side, remove);
        const next = preview?.state.units.find(u => u.uid === unit.uid);
        if (!remove || !next) {
          const mine = unit.side === personSide;
          const why = unit.hp <= Math.round((world.host.items.get(id)?.stats.maxHp ?? 0) * RULES.itemScale.maxHp)
            ? "Không đủ Máu để gỡ." : "Gỡ trong lượt của mình khi chuỗi đã kết thúc.";
          describe(item.name, "Trang bị", (mine ? why + "\n" : "") + (item.desc ?? ""));
          return;
        }
        const values = (u: Unit) => [
          u.base.ad, u.base.ap, u.base.armor, u.base.mr, u.hp, u.base.maxHp,
          u.base.attackSpeed ?? RULES.baseAttackSpeed, Math.round(100 * critChanceOf(world, u))
        ].map(v => Number(v.toFixed(2)));
        const a = values(unit), b = values(next);
        const changes = ["Công", "Phép", "Giáp", "Kháng phép", "Máu", "Máu tối đa", "Tốc đánh", "Chí mạng"]
          .flatMap((name, j) => {
            const suffix = j === 7 ? "%" : "";
            return a[j] === b[j] ? [] : [name + " " + a[j] + suffix + " → " + b[j] + suffix];
          });
        clear(copy);
        text(copy, item.name, -191, 62, { size: 30, italic: true, color: ivory, width: 344, align: "left" });
        arenaButton(copy, "Hủy", 112, 60, 78, 61, restoreSkill, "ghost", true, 23);
        arenaButton(copy, "Gỡ về tay", 212, 60, 256, 61, () => { close(); play(remove); }, "gold", true, 24);
        const detail = text(copy, changes.join("     ·     ") || "Trang bị sẽ trở về tay.", 0, -7, { size: 24, width: 728, align: "left" });
        detail.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        detail.getComponent(UITransform)!.setContentSize(728, 64);
        const info = text(copy, item.desc ?? "", 0, -66, { size: 21, width: 728, align: "left", color: alpha(ivory, 207) });
        info.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        info.getComponent(UITransform)!.setContentSize(728, 52);
      });
    }
    if (action) arenaButton(panel, "Hành động", 208, 58, -237, -322, () => { close(); action(); });
    const rule = (y: number): void => { rect(panel, 730, 1, 316, y, alpha(ivory, 120), undefined, 0, 0); };
    const b = unit.base;
    const stats = [
      ["Công kích", b.ad], ["Tốc độ đánh", Number((b.attackSpeed ?? RULES.baseAttackSpeed).toFixed(2)) + "×"],
      ["Phép thuật", b.ap], ["Chí mạng", Math.round(100 * critChanceOf(world, unit)) + "%"],
      ["Giáp", b.armor], ["Máu tối đa", b.maxHp], ["Kháng phép", b.mr], ["Sát thương", unit.damageType === "magic" ? "Phép" : "Vật lý"]
    ] as const;
    stats.forEach(([name, value], i) => {
      const x = -48 + i % 2 * 383;
      const y = 344 - Math.floor(i / 2) * 51;
      text(panel, name, x + 102, y, { title: true, size: 26, width: 204, align: "left" });
      text(panel, String(typeof value === "number" ? Math.round(value) : value), x + 268, y, { title: true, color: ivory, size: 28, width: 119, align: "right" });
    });
    rule(154);
    const focus = skin(panel, "moon/selection", 119, 119, 226, 75);
    (["P", "Q", "E", "R"] as const).forEach((key, i) => {
      const x = 46 + 180 * i;
      const icon = rect(panel, 98, 98, x, 75, V.bg, alpha(ivory, 190), 0, 2);
      image(icon, art + key.toLowerCase(), 94, 94);
      text(panel, key, x, 4, { title: true, size: 26, color: ivory });
      const show = (): void => {
        restoreSkill = show;
        focus.setPosition(x, 75);
        const skill = key === "P" ? null : hero.skills[key];
        const id = skill?.id ?? unit.heroId + ".p";
        const mana = typeof skill?.cost === "number" ? skill.cost : SHEET_MANA[id];
        const cost = !skill ? "Nội tại" : mana === undefined ? "Theo lúc dùng" : mana + " mana";
        describe(SKILL_NAMES[id] ?? skill?.name ?? "Nội tại " + hero.name, cost, explain(SKILL_TEXT[id], b) || "");
      };
      onTap(icon, show);
      if (key === "Q") show();
    });
    rule(-24);
    const layers = effectLayers(S()).filter(l => l.uids.includes(unit.uid));
    const own = effectsOf(unit).filter(e => !(e.key && groupedMarks(S(), unit).has(e.key)) && !(e.src && layers.some(l => l.key === unit.side + "|" + e.src)));
    const marks = (S().slotMarks ?? []).filter(m => m.side !== unit.side && m.lane === unit.lane).map(m => {
      const owner = unitBy(m.ownerUid);
      const slot = m.source === "passive" ? "p" : (m.source ?? skillOf(m.skillId)?.slot ?? "P").toLowerCase();
      return { icon: owner ? "art/heroes/" + owner.heroId + "/" + slot : null, name: skillOf(m.skillId)?.name ?? "Dấu Tên", detail: Math.round(m.amount) + " sát thương vào đầu pha Chuẩn bị." };
    });
    const groups = [
      { title: "Tướng", entries: own },
      { title: "Ô " + (unit.lane + 1), entries: marks },
      { title: "Sân", entries: layers.map(l => ({ icon: l.icon, name: l.name, detail: l.body })) },
    ].filter(group => group.entries.length);
    groups.forEach(({ title, entries }, row) => {
      const y = -242 - row * 64;
      rule(y + 33);
      text(panel, title, 9, y, { title: true, color: ivory, width: 114, size: 25, align: "left" });
      const gap = Math.min(60, 584 / entries.length);
      entries.forEach((entry, i) => {
        const d = gap - 6;
        const tile = rect(panel, d, d, 101 + gap * i, y, V.bg, alpha(ivory, 168), 1, 1);
        if (entry.icon) image(tile, entry.icon, d - 3, d - 3);
        else text(tile, entry.name[0], 0, 0, { title: true });
        onTap(tile, () => { restoreSkill(); describe(entry.name, title, entry.detail ?? ""); });
      });
    });
  };

  /**
   * A log line in player words: the engine writes side letters, hero ids and 0-based lanes ("A gọi brannoch vào đường 2");
   * the screen shows names and lanes counted from 1 ("Bạn gọi Brannoch vào đường 3"). Engine untouched (UI only).
   */
  const prettyLog = (line: string): string => {
    let out = line.replace(/(đường|ô đường) (\d+)/g, (_, w: string, n: string) => `${w} ${Number(n) + 1}`);
    out = out.replace(/^(A|B)(:| )/, (_, side: Side, sep: string) => `${sideLabel(side)}${sep}`);
    out = out.replace(/phe (A|B)\b/g, (_, side: Side) => `phe ${sideLabel(side)}`);
    out = out.replace(/\b([a-z][a-z0-9-]*)(\.[a-z0-9-]+)?\b/g, (word: string, id: string, dot?: string) => (!dot && host.heroes.has(id) ? heroName(id) : dot && word.includes(".") ? (tokenName(word) !== "Vật triệu hồi" ? tokenName(word) : word) : word));
    return out.charAt(0).toUpperCase() + out.slice(1);
  };

  const ellipsize = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

  /** A framed panel of the right column with its gold title (left) and an optional note (right); returns its centre y. */
  const colPanel = (span: { top: number; bottom: number }, title: string, note?: string, noteColor: Color = V.muted): number => {
    const h = span.top - span.bottom;
    const cy = (span.top + span.bottom) / 2;
    skin(board, "moon/panel", PANEL_W + 12, h, COL.right, cy);
    text(board, title, COL.right - PANEL_W / 2 + 22 + 90, span.top - 22, { size: 21, gold: true, align: "left", width: 180 });
    void note, noteColor; // show, don't tell (lock 2b): no notes beside the panel titles
    return cy;
  };

  /** The answer timer: when it started for which chain, and the nodes the 1-second tick updates. */
  let answer: { key: string; deadline: number } | null = null;
  let timerNodes: { ring: Graphics | null; label: Node | null; status: Node | null } = { ring: null, label: null, status: null };
  const secondsLeft = (): number => (answer ? Math.max(0, Math.ceil((answer.deadline - Date.now()) / 1000)) : ANSWER_SECONDS);
  const drawRing = (g: Graphics, left: number): void => {
    g.clear();
    g.lineWidth = 7;
    g.strokeColor = V.teal;
    const frac = left / ANSWER_SECONDS;
    if (frac > 0) {
      g.arc(0, 0, 24, Math.PI / 2, Math.PI / 2 - frac * Math.PI * 2, false);
      g.stroke();
    }
  };
  /** Test aid: `window.__autoplay = true` lets the shared bot play the person's side through the screen (end-to-end runs). */
  let lastAuto = 0;
  const tick = setInterval(() => {
    if (!board.isValid) return clearInterval(tick);
    const g = globalThis as Record<string, unknown>;
    if (g.__autoplay && !shown && !locked && Date.now() - lastAuto > 700) {
      const side = match.controlled();
      if (side && match.legal().length) {
        lastAuto = Date.now();
        try {
          const action = chooseAction(match.world, side, "normal");
          if (action) {
            reset();
            play(action);
          }
        } catch (err) {
          console.warn("[autoplay]", err);
        }
      }
    }
    if (!answer) return;
    const left = secondsLeft();
    const { ring, label, status } = timerNodes;
    if (ring?.isValid) drawRing(ring, left);
    if (label?.isValid) (label.getComponent(Label) as Label).string = String(left);
    if (status?.isValid) (status.getComponent(Label) as Label).string = "Chọn mục tiêu";
    if (left <= 0 && !shown && !locked) {
      const pass = match.legal().find((a) => a.type === "pass");
      answer = null;
      if (pass) {
        reset();
        notice = "Hết giờ trả lời: tự bỏ qua";
        play(pass);
      }
    }
  }, 250);

  /**
   * While the chain stage is up (lock 4.5, reference c4 v=4): every status icon on a hero, and the whole cards of the units the
   * playing link is about (its caster and targets), move above the stage's dim, keeping their place on screen.
   */
  const raiseOverStage = (): void => {
    if (!staging || !liftNode?.isValid) return;
    const lift = liftNode;
    const slots = (n: Node): Node[] => n.children.flatMap((c) => (c.name === "fx-slot" ? [c] : slots(c)));
    for (const [uid, card] of unitCards) {
      if (focus?.includes(uid)) card.setParent(lift, true);
      else for (const slot of slots(card)) slot.setParent(lift, true);
    }
  };

  /** "Phép của bạn" / "Phép của Bot": who played a spell link (lock section 3). */
  const spellOwner = (side: Side): string => {
    const label = sideLabel(side);
    return `Phép của ${label === "Bạn" ? "bạn" : label}`;
  };
  /** Who played a link, as a face chip: the caster hero's portrait (round), or the player's avatar (rounded square) for a spell. */
  const linkChip = (link: ChainLink, state: GameState): { path: string; round: boolean } | null => {
    if (link.spell) {
      const lead = state.players[link.side].roster[0];
      return lead ? { path: `art/heroes/${lead}/portrait`, round: false } : null;
    }
    const heroId = state.units.find((u) => u.uid === link.casterUid)?.heroId;
    return heroId && host.heroes.has(heroId) ? { path: `art/heroes/${heroId}/portrait`, round: true } : null;
  };
  /** The card face a chain link shows on the stage: the card played for it, else a face built from the link. */
  const linkFace = (link: ChainLink, state: GameState): CardFace => {
    const cards = (["A", "B"] as const).flatMap((sd) => [...state.players[sd].grave, ...state.players[sd].hand]);
    const played = link.cardCid ? cards.find((c) => c.cid === link.cardCid) : undefined;
    if (played) return { ...faceOf(played), nameScale: 1.55 };
    if (link.attack) return { ...faceOf({ cid: "", kind: "attack" } as Card), nameScale: 1.55 };
    if (link.spell) return { ...faceOf({ cid: "", kind: "spell", spellId: link.skillId } as Card), nameScale: 1.55 };
    const trigger = link.trigger ? host.triggers.get(link.skillId) : undefined;
    const heroId = state.units.find((u) => u.uid === link.casterUid)?.heroId ?? skillHero(link.skillId);
    if (trigger || !skillOf(link.skillId)) return { theme: "skill", art: `art/heroes/${heroId}/p`, name: trigger?.name ?? link.skillId, nameScale: 1.55 };
    return { ...faceOf({ cid: "", kind: "skill", skillId: link.skillId, heroId } as Card), nameScale: 1.55 };
  };
  /**
   * The stage links of a change that resolves a chain of 2+ links (engine `linkResolving` / `linkFizzled`), in resolve order;
   * null for anything else (a chain of one link resolves on the board, lock 4.4).
   */
  const stageLinksOf = (change: Change): StageLink[] | null => {
    const before = change.before;
    const out: StageLink[] = [];
    for (const e of change.events) {
      if (e.type === "linkResolving") {
        const link = e.link;
        const row = Math.min(LINKS_SHOWN - 1, Math.max(0, before.chain.length - e.n));
        const uids = [link.casterUid, ...link.targetUids].filter((uid) => !!uid);
        out.push({ seq: out.length, n: e.n, ours: link.side === bottomSide(), face: linkFace(link, before), chip: linkChip(link, before), fizzle: null, from: { x: COL.right, y: LINK.top - row * LINK.step }, uids });
      } else if (e.type === "linkFizzled" && out.length) {
        const caster = before.units.find((u) => u.uid === e.link.casterUid);
        out[out.length - 1].fizzle = { icon: e.cause === "status" && e.statusId ? (STATUS_ICON[e.statusId] ?? null) : null, from: caster ? slotOf(caster.side, caster.lane) : null };
      }
    }
    // a lone link plays here only when it fizzled (the same pieces, smaller, by the chain column); else it resolves on the board
    return out.length >= 2 || out[0]?.fizzle ? out : null;
  };

  /** The chain panel (right column, beside the field): title + count, the links newest on top (numbered), the status line. */
  const drawChain = (state: GameState, legal: Action[]): void => {
    const x = COL.right;
    const chain = state.chain;
    const me = bottomSide();
    timerNodes = { ring: null, label: null, status: null };
    if (!chain.length || staging || shown) {
      answer = null;
      return;
    }
    const span = { top: RIGHT.chain.top, bottom: LINK.top - Math.min(chain.length, LINKS_SHOWN) * LINK.step - 36 };
    colPanel(span, `Chuỗi · ${chain.length} lá`);
    const statusY = span.bottom + 26;
    const statusLine = (line: string, bg: Color, fg: Color): Node => {
      const bar = rect(board, PANEL_W - 24, 36, x, statusY, bg, undefined, 10, 0);
      return text(bar, line, 0, 0, { size: 14, title: true, color: fg, width: PANEL_W - 44 });
    };
    const resolving = !!shown;
    const order = [...chain].reverse();
    const shownLinks = staging ? [] : order.slice(0, LINKS_SHOWN);
    shownLinks.forEach((link: ChainLink, i) => {
      const n = chain.length - i;
      const y = LINK.top - i * LINK.step;
      const mine = link.side === me;
      // a link row in the arena look (mockup `.lk`): dark violet, rimmed in the side's colour
      const slot = rect(board, LINK.w, LINK.h, x, y, alpha(new Color(20, 8, 34, 255), 205), alpha(mine ? V.blue : V.red, 200), 10, 2);
      if (resolving && i === 0) rect(slot, LINK.w + 4, LINK.h + 4, 0, 0, alpha(V.gold, 40), V.gold, 10, 3);
      const played = link.cardCid ? state.players[link.side].grave.find((c) => c.cid === link.cardCid) : undefined;
      if (played) peekAt(slot, () => ({ kind: "card", card: played, side: link.side }));
      const badge = rect(slot, 34, 34, -LINK.w / 2 + 24, 0, mine ? new Color(47, 127, 224, 255) : new Color(224, 87, 74, 255), new Color(255, 255, 255, 255), 17, 2);
      text(badge, String(n), 0, 1, { size: 20, num: true });
      const caster = unitBy(link.casterUid);
      const spell = link.spell ? host.spells.get(link.skillId) : undefined;
      const skill = link.attack || link.spell ? null : skillOf(link.skillId);
      const ix = -LINK.w / 2 + 70;
      if (spell) image(slot, `art/cards/${spell.id}`, 44, 44, ix, 0);
      else if (skill) image(slot, `art/heroes/${skillHero(skill.id)}/${skill.slot.toLowerCase()}`, 44, 44, ix, 0);
      else image(slot, "art/cards/basic-attack", 44, 44, ix, 0);
      const trigger = link.trigger ? host.triggers.get(link.skillId) : undefined;
      // a basic attack reads "Đánh thường" whether it came from a card or not (owner 2026-12-06)
      const what = link.attack ? "Đánh thường" : trigger ? `Kích hoạt: ${trigger.name}` : (spell?.name ?? SKILL_NAMES[link.skillId] ?? skill?.name ?? link.skillId);
      // lock section 3: "<Who> dùng <card> → <target>"; who = the hero, or "Phép của bạn / Bot" for spells
      const who = spell ? spellOwner(link.side) : caster ? `${heroName(caster.heroId)} dùng` : "?";
      const tx = ix + 34 + 95;
      text(slot, what, tx, 10, { size: 17, title: true, align: "left", width: 190 });
      const targets = link.targetUids.map((uid) => heroName(unitBy(uid)?.heroId ?? "")).filter(Boolean).join(", ");
      text(slot, ellipsize(`${who}${targets ? ` → ${targets}` : ""}`, 28), tx, -12, { size: 13, align: "left", width: 190, color: new Color(205, 212, 226, 255) });
      // who played it: the hero's portrait (round) for skills and attacks, the player's avatar (rounded square) for spells
      const chip = linkChip(link, state);
      if (chip) {
        const d = 34;
        const frame = rect(slot, d + 4, d + 4, LINK.w / 2 - 24, 0, V.bg, mine ? V.blue : V.red, chip.round ? (d + 4) / 2 : 7, 2);
        const clip = box("chip-clip", frame, d, d, 0, 0);
        clip.addComponent(Mask).type = chip.round ? Mask.Type.GRAPHICS_ELLIPSE : Mask.Type.GRAPHICS_RECT;
        image(clip, chip.path, d, d, 0, 0);
      }
    });
    if (order.length > LINKS_SHOWN && !staging) text(board, `+${order.length - LINKS_SHOWN} lá cũ hơn`, x, LINK.top - LINKS_SHOWN * LINK.step + LINK.step / 2 - 4, { size: 12, color: V.dim });
    // The panel's foot carries only a prompt that needs the player (lock 2b: "Chọn mục tiêu"); the answer seconds live in the
    // timer ring of the action panel, who is answering in the side-coloured links.
    const canPass = legal.some((a) => a.type === "pass");
    const key = `${state.priority}:${chain.length}:${chain.at(-1)?.cardCid ?? chain.at(-1)?.skillId ?? ""}`;
    if (canPass && (!answer || answer.key !== key)) answer = { key, deadline: Date.now() + ANSWER_SECONDS * 1000 };
    if (!canPass) answer = null;
    if (canPass && aiming) timerNodes.status = statusLine("Chọn mục tiêu", new Color(18, 61, 58, 235), new Color(143, 240, 226, 255));
    void me;
  };

  /** A gold arrow from the newest chain link (right column) to each unit it aims at on the board (owner 2026-12-06). */
  const drawChainArrows = (state: GameState): void => {
    const top = state.chain.at(-1);
    if (!top || staging) return;
    const from = { x: COL.right - LINK.w / 2 - 4, y: LINK.top };
    const g = box("chain-arrows", board, 1920, 1080).addComponent(Graphics);
    g.lineWidth = 4;
    g.strokeColor = V.gold;
    g.fillColor = V.gold;
    for (const uid of top.targetUids) {
      const unit = unitBy(uid);
      if (!unit) continue;
      const p = slotOf(unit.side, unit.lane);
      const to = unit.token ? { x: p.x + TOKEN_D / 2 + 6, y: p.y } : { x: p.x + CARD_W / 2 + 6, y: p.y + CARD_DY + CARD_H / 2 - 40 };
      const mid = { x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + 60 };
      // dashed (board final 2026-12-06): 28 segments of the curve, every other one drawn
      const at = (t: number): [number, number] => [(1 - t) ** 2 * from.x + 2 * (1 - t) * t * mid.x + t * t * to.x, (1 - t) ** 2 * from.y + 2 * (1 - t) * t * mid.y + t * t * to.y];
      for (let k = 0; k < 28; k += 2) {
        const [ax, ay] = at(k / 28);
        const [bx, by] = at((k + 1) / 28);
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
      }
      g.stroke();
      // head: a small triangle pointing from the curve's control point to the target
      const ang = Math.atan2(to.y - mid.y, to.x - mid.x);
      const h = 16;
      g.moveTo(to.x, to.y);
      g.lineTo(to.x - h * Math.cos(ang - 0.45), to.y - h * Math.sin(ang - 0.45));
      g.lineTo(to.x - h * Math.cos(ang + 0.45), to.y - h * Math.sin(ang + 0.45));
      g.close();
      g.fill();
    }
  };

  /** The summon tray (in the hand panel while a summon is legal): roster heroes waiting, tap one, then a glowing lane. */
  const drawSummonTray = (state: GameState, me: Side, legal: Action[]): void => {
    const z = box("summon", board, 1040, 254, BOARD_X, -400);
    const summons = new Set(legal.filter((a) => a.type === "summon").map((a) => (a.type === "summon" ? a.heroId : "")));
    const chosenHero = picks.find((p) => p.field === "heroId")?.value;
    const waiting = state.players[me].roster.filter((heroId) => !state.units.some((u) => u.side === me && u.heroId === heroId && !u.token));
    text(z, chosenHero ? `Chọn đường sáng xanh để đặt ${heroName(chosenHero)}` : "Chọn tướng để triệu hồi úp", 0, 96, { size: 17, title: true, width: 1100 });
    waiting.forEach((heroId, i) => {
      const x = (i - (waiting.length - 1) / 2) * 150;
      const can = summons.has(heroId);
      const holder = skin(z, "moon/label", 130, 166, x, -10, 0.35);
      image(holder, "art/heroes/" + heroId + "/portrait", 122, 122, 0, 18);
      skin(holder, chosenHero === heroId ? "moon/selection" : "moon/card", 130, 166, 0, 0, 0.38);
      text(holder, heroName(heroId), 0, -59, { size: 19, title: true, width: 116 });
      if (!can) holder.addComponent(UIOpacity).opacity = 110;
      peekAt(holder, () => ({ kind: "hero", heroId, side: me }));
      if (can) onTap(holder, () => ((selection = { kind: "summon" }), (picks = [{ field: "heroId", value: heroId }]), advance()));
    });
  };

  /** What a card shows, for the code-drawn frames (ui/card.ts). */
  const faceOf = (card: Card): CardFace => {
    if (card.kind === "skill") {
      const skill = skillOf(card.skillId);
      const owner = skillHero(card.skillId);
      const mana = typeof skill?.cost === "number" ? skill.cost : SHEET_MANA[card.skillId];
      const cost = card.fixedCost ?? (mana === undefined ? "?" : Math.max(0, mana - (card.discount ?? 0)));
      const extra = `${card.temp ? " · tạm" : ""}${card.shell ? " · Vỏ" : ""}${card.stolen ? " · cướp" : ""}`;
      return {
        theme: skill?.speed === "quick" ? "skill-quick" : "skill",
        art: `art/heroes/${owner}/${(skill?.slot ?? "q").toLowerCase()}`,
        name: skill?.name ?? card.skillId,
        type: `${skill?.speed === "quick" ? "Chiêu Nhanh" : "Chiêu"} · ${heroName(card.heroId)}${extra}`,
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
      name: ITEM_NAMES[card.itemId] ?? item?.name ?? card.itemId,
      type: item?.component ? "Mảnh ghép" : "Đồ hoàn chỉnh",
      desc: [stats, effect && effect !== "Không có nội tại." ? effect : ""].filter(Boolean).join(". ") || undefined,
      mana: 0,
    };
  };

  /** Is a card Quick (playable on an open chain)? */
  const isQuick = (card: Card): boolean =>
    card.kind === "skill" ? skillOf(card.skillId)?.speed === "quick" : card.kind === "spell" ? host.spells.get(card.spellId)?.speed === "quick" : false;

  const drawHand = (state: GameState, side: Side, legal: Action[]): void => {
    const hiddenHand = personSide !== null && side !== personSide;
    const hand = state.players[side].hand;
    const playable = new Set(
      legal.flatMap((a) =>
        a.type === "combine" ? a.cardIds : (a.type === "skill" || a.type === "attack" || a.type === "spell" || a.type === "equip") && a.cardId ? [a.cardId] : [],
      ),
    );
    const canAct = playable.size > 0;
    const lasting = hand.filter((c) => !isTempCard(c)).length;
    const sel = selection?.kind === "card" ? selection.cardId : null;
    const over = lasting - RULES.handLimit;
    if (!sel && hand.length) text(board, "Tay " + lasting + "/" + RULES.handLimit + (over > 0 ? " · bỏ " + over : ""), 0, practice ? -198 : HINT_Y, { size: 19, bold: true, color: over > 0 ? C.enemy : C.text, outline: 2 });
    const w = HAND_CARD_W;
    const h = w * BACK_RATIO;
    // the selected card is drawn last so it rises above its neighbours
    const order = hand.map((card, i) => ({ card, i })).sort((a, b) => Number(a.card.cid === sel) - Number(b.card.cid === sel));
    order.forEach(({ card, i }) => {
      if (flying.has(card.cid)) return;
      const x = handX(hand.length, i);
      const selected = sel === card.cid;
      const can = playable.has(card.cid);
      const lift = selected ? SELECTED_LIFT : can && canAct ? 10 : 0;
      const holder = box("hand-card", board, w, h, x, HAND_Y + lift);
      if (!hiddenHand && (selected || (can && answer))) skin(holder, "moon/selection", w + 16, h + 16);
      const node = hiddenHand ? drawCardBack(holder, w, 0, 0, backArt(side)) : drawShortCard(holder, { ...faceOf(card), temp: isTempCard(card) }, w, 0, 0);
      if (!hiddenHand && (canAct || answer) && !can && !selected) node.addComponent(UIOpacity).opacity = answer ? 98 : 163;
      if (!hiddenHand) peekAt(node, () => ({ kind: "card", card, side }));
      if (!can || hiddenHand) return;
      const select = (): void => {
        selection = selected ? null : { kind: "card", cardId: card.cid };
        picks = [];
        onlyType = null;
        notice = "";
        advance();
      };
      if (card.kind !== "item") {
        onTap(node, select);
        return;
      }
      const targets = legal.filter((a): a is Extract<Action, {type: "equip"}> => a.type === "equip" && a.cardId === card.cid);
      let ghost: Node | null = null;
      const drag = (e: EventTouch): void => {
        const p = e.getUILocation();
        if (!ghost && e.getUIStartLocation().subtract(p).length() < 10) return;
        if (!ghost) {
          peek = null;
          drawDetail();
          ghost = box("equipment-drag", board, 1920, 1080);
          for (const target of targets) {
            const spot = unitCards.get(target.unitUid)?.position;
            if (spot) skin(ghost, "moon/selection", CARD_W + 16, CARD_H + 16, spot.x, spot.y);
          }
          drawShortCard(ghost, faceOf(card), 120);
        }
        const pos = board.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x, p.y));
        ghost.children[ghost.children.length - 1]?.setPosition(pos);
      };
      const drop = (e: EventTouch): void => {
        if (!ghost) {
          if (e.type === Node.EventType.TOUCH_END) select();
          return;
        }
        ghost.destroy();
        ghost = null;
        const target = targets.find(a => unitCards.get(a.unitUid)?.getComponent(UITransform)?.hitTest(e.getLocation()));
        if (target && !locked && !shown) play(target);
      };
      node.on(Node.EventType.TOUCH_MOVE, drag);
      node.on(Node.EventType.TOUCH_END, drop);
      // Cocos sends CANCEL on release outside the source card.
      node.on(Node.EventType.TOUCH_CANCEL, drop);
    });
  };

  /** A dim veil over everything behind a modal (taps on it do nothing, or `close`). */
  const veil = (parent: Node = board, close?: () => void, a = 225): Node => {
    const node = rect(parent, 1920, 1080, 0, 0, alpha(new Color(5, 9, 18, 255), a), undefined, 0, 0);
    onTap(node, close ?? (() => undefined));
    return node;
  };

  /** Context-sensitive actions. A played card does not require a second confirmation. */
  const drawActions = (legal: Action[], cands: Action[], field: string | null, types: Set<string>): void => {
    const span = RIGHT.actions;
    const has = (type: Action["type"]) => legal.find((a) => a.type === type);
    const state = S();
    const side = match.controlled();
    const W = PANEL_W - 32;
    const rowY = (i: number): number => span.top - 70 - i * 60;
    let hint = "";
    // nothing to press (effects playing, the short lock after a change, the opponent acting): say whose move it is
    const myTurn = state.turn === bottomSide();
    // the idle label says what is happening now (test video 2026-12-07: "Đang dùng lá…" showed with an empty chain)
    // button labels stay at three words or fewer (lock 2b)
    const idle = !myTurn ? "Lượt đối thủ" : state.chain.length ? "Đang giải chuỗi" : shown ? "Đang diễn" : "Lượt của bạn";
    let main: { label: string; go?: () => void; kind: "gold" | "teal" | "red" | "ghost"; size?: number } = { label: idle, kind: "ghost" };
    const passAction = has("pass");
    const answering = !!passAction && state.chain.length > 0;
    if (state.winner) (hint = "Trận đã kết thúc"), (main = { label: "Trận đã kết thúc", kind: "ghost" });
    else if (state.pendingDiscard && state.pendingDiscard.side === side) (hint = "Bước Kết thúc · tay quá giới hạn"), (main = { label: "Chọn lá để bỏ", kind: "red" });
    else if (selection && selection.kind !== "summon") {
      const ask: Record<string, string> = {
        casterUid: "Chọn tướng", unitUid: "Chọn tướng", attackerUid: "Chọn tướng đánh",
        targetUid: "Chọn mục tiêu", targetUids: "Chọn mục tiêu", innerTargetUids: "Chọn mục tiêu",
      };
      main = { label: aiming ? "Chọn mục tiêu" : field ? (ask[field] ?? "Chọn") : types.size > 1 ? "Chọn cách dùng" : "Chọn", kind: "ghost", size: 21 };
    } else if (answering) {
      // Tap a glowing Quick card to answer, or pass directly beside the countdown.
      main = { label: "Bỏ qua", go: () => play(passAction), kind: "gold", size: 20 };
    } else if (has("endStandby")) {
      const standby = has("endStandby") as Action;
      (hint = "Bước Chuẩn bị"), (main = { label: "Vào bước Chính", go: () => play(standby), kind: "gold" });
    } else if (has("endTurn")) (hint = "Bước Chính của bạn"), (main = { label: "Chưa chọn lá", kind: "ghost", size: 18 });
    else if (has("summon") && !has("skipSummon")) (hint = "Triệu hồi úp"), (main = { label: "Chọn tướng", kind: "ghost", size: 18 });
    else if (has("skipSummon")) (hint = "Triệu hồi úp"), (main = { label: "Chọn tướng", kind: "ghost", size: 18 });
    else if (state.chain.length || !!shown || locked) hint = state.turn === bottomSide() ? "Lượt của bạn" : "Lượt đối thủ";
    if (shown || staging || !legal.length || state.winner) return;
    const x = COL.right;
    const end = has("endTurn");
    const skip = has("skipSummon");
    if (!selection && end && !answering) {
      arenaButton(board, "Kết thúc lượt", 352, 84, 736, -414, () => play(end));
      return;
    }
    if (answering) {
      const ring = image(board, "skin/moon/medal", 68, 68, x - W / 2 + 32, rowY(0));
      const g = box("timer-arc", ring, 64, 64).addComponent(Graphics);
      drawRing(g, secondsLeft());
      timerNodes.ring = g;
      timerNodes.label = text(ring, String(secondsLeft()), 0, 1, { size: 26, num: true });
      arenaButton(board, main.label, W - 78, 60, x + 39, rowY(0), main.go ?? (() => undefined), main.kind, !!main.go, main.size);
    } else if (selection || main.go || state.pendingDiscard) {
      arenaButton(board, main.label, W, 62, x, rowY(0), main.go ?? (() => undefined), main.kind, !!main.go, main.size);
    }
    if (selection && selection.kind !== "summon") arenaButton(board, "Huỷ chọn", W, 52, x, rowY(1), () => (reset(), render()), "ghost");
    if (skip) arenaButton(board, "Không triệu hồi", W, 54, x, rowY(2), () => play(skip), "ghost");
    if (answering && selection) arenaButton(board, "Bỏ qua", W, 54, x, rowY(2), () => play(passAction));
  };

  /** Modals over the board: Draw Phase, End-Phase discard, kind / amount choices, the rules, the whole log. */
  const drawOverlays = (state: GameState, legal: Action[], cands: Action[], field: string | null, types: Set<string>): void => {
    // The Draw Phase is automatic (owner, 2026-12-10): no draw modal; the drawn cards just arrive in the hand.
    const pending = state.pendingDiscard;
    if (pending && pending.side === match.controlled() && legal.some((a) => a.type === "discard")) drawDiscard(state, pending.side, pending.count);
    else if (discardPick.size) discardPick = new Set();

    // A unit selection that mixes kinds (cardless attack, hero actions, combine): one button per kind.
    if (types.size > 1 || (cands[0]?.type === "heroAction" && field) || (cands[0]?.type === "combine" && field)) {
      const options: { label: string; picksTo: () => void }[] = [];
      for (const a of cands) {
        if (a.type === "equip" && !options.some((o) => o.label === "Đeo cho một tướng")) options.push({ label: "Đeo cho một tướng", picksTo: () => narrowTo("equip") });
        if (a.type === "combine") {
          const [x, y] = a.cardIds.map((cid) => findCard(cid));
          const result = x?.kind === "item" && y?.kind === "item" ? recipeResult(host, x.itemId, y.itemId) : null;
          const label = `Ghép ${cardLabel(x)} + ${cardLabel(y)}: ${result?.name ?? "?"}`;
          if (!options.some((o) => o.label === label)) options.push({ label, picksTo: () => play(a) });
        }
        if (a.type === "heroAction") {
          const unit = unitBy(a.unitUid);
          const name = unit ? (host.heroes.get(unit.heroId)?.actions?.find((h) => h.id === a.actionId)?.name ?? a.actionId) : a.actionId;
          const argLabel = (arg: string): string => {
            const card = findCard(arg);
            if (card) return cardLabel(card);
            const u = unitBy(arg);
            return u ? heroName(u.heroId) : arg;
          };
          const label = a.args.length ? `${name}: ${a.args.map(argLabel).join(", ")}` : name;
          if (!options.some((o) => o.label === label)) options.push({ label, picksTo: () => play(a) });
        }
      }
      const shownOptions = options.slice(0, 7);
      veil(board, () => (reset(), render()));
      const h = 130 + shownOptions.length * 60;
      const m = skin(board, "moon/panel", 680, h, BOARD_X, 120, 0.4);
      text(m, "Chọn cách dùng", 0, h / 2 - 44, { size: 22, title: true });
      shownOptions.forEach((o, i) => arenaButton(m, o.label, 580, 50, 0, h / 2 - 100 - i * 60, o.picksTo, "gold", true, 16));
    }
    // A chosen-cost skill: one button per amount.
    if (field === "spend") {
      const amounts = [...new Set(cands.map((a) => (a.type === "skill" ? (a.spend ?? 0) : 0)))].sort((p, q) => p - q);
      veil(board, () => (reset(), render()));
      const m = skin(board, "moon/panel", 700, 200, BOARD_X, 120, 0.4);
      text(m, "Chọn số mana chi", 0, 50, { size: 22, title: true });
      amounts.forEach((n, i) => arenaButton(m, `${n}`, 100, 50, (i - (amounts.length - 1) / 2) * 112, -26, () => pick("spend", String(n)), "gold"));
    }
    if (showLog) drawLogModal(state);
    if (showRules) drawRules();
  };

  /** End-Phase discard (hand limit): only lasting cards are listed; tap to mark, the button unlocks at `count`. */
  const drawDiscard = (state: GameState, side: Side, count: number): void => {
    veil();
    const cards = state.players[side].hand.filter((c) => !isTempCard(c));
    const m = skin(board, "moon/panel", 1560, 640, 0, 20, 0.5);
    const tag = rect(m, 220, 22, -620, 318, V.red, undefined, 4, 0);
    text(tag, "Bỏ bài · Bước Kết thúc", 0, 0, { size: 12, title: true });
    text(m, `Tay có ${cards.length} lá, giữ tối đa ${RULES.handLimit}`, -300, 250, { size: 30, title: true, align: "left", width: 800 });
    text(m, `Đã chọn ${discardPick.size} / ${count}`, 560, 250, { size: 18, title: true, align: "right", width: 300, color: new Color(255, 179, 182, 255) });
    text(m, `Chạm để đánh dấu ${count} lá sẽ bỏ vào Mộ. Lá Tạm không tính và không bỏ được, nên không có ở đây.`, -110, 206, { size: 15, color: V.muted, align: "left", width: 1100 });
    const w = 158;
    cards.forEach((card, i) => {
      const x = (i - (cards.length - 1) / 2) * Math.min(176, 1400 / cards.length);
      const marked = discardPick.has(card.cid);
      const cy = marked ? 26 : 0;
      if (marked) rect(m, w + 16, w * 1.4 + 16, x, cy, alpha(V.red, 120), V.red, 12, 4);
      const node = drawShortCard(m, faceOf(card), w, x, cy);
      peekAt(node, () => ({ kind: "card", card, side }));
      text(m, marked ? "Sẽ bỏ" : "Giữ", x, -w * 0.7 - 22, { size: 16, title: true, color: marked ? new Color(255, 179, 182, 255) : V.muted });
      onTap(node, () => {
        if (marked) discardPick.delete(card.cid);
        else if (discardPick.size < count) discardPick.add(card.cid);
        render();
      });
    });
    arenaButton(m, `Bỏ ${count} lá`, 300, 60, 0, -255, () => {
      const cardIds = [...discardPick];
      discardPick = new Set();
      play({ type: "discard", cardIds });
    }, "red", discardPick.size === count, 20);
  };

  /** The rules panel from "?" (Rules canvas): a win line, 6 short blocks; X or a tap outside closes it; timers keep running. */
  const drawRules = (): void => {
    const close = (): void => ((showRules = false), render());
    veil(board, close);
    const m = skin(board, "moon/panel", 1440, 820, 0, 0, 0.6);
    onTap(m, () => undefined);
    const x = image(m, "skin/moon/medal", 48, 48, 670, 360);
    text(x, "X", 0, 1, { size: 20, title: true });
    onTap(x, close);
    text(m, "Luật chơi", -360, 340, { size: 40, title: true, align: "left", width: 600 });
    text(m, `Thắng khi đối thủ hết ${RULES.lives} mạng, hoặc đối thủ phải rút từ bộ bài đã hết.`, -10, 290, { size: 20, color: V.gold, align: "left", width: 1300 });
    const o = RULES.skillDrawOdds;
    const blocks: [string, string][] = [
      ["Lượt", `Mỗi lượt có 4 bước: Rút bài, Chuẩn bị, Chính, Kết thúc. Lá tốc thường chỉ dùng ở bước Chính khi chuỗi trống. Cuối lượt, tay giữ tối đa ${RULES.handLimit} lá; lá Tạm không tính.`],
      ["Rút bài", `Từ lượt thứ hai, rút ${RULES.deckDraw} lá phép hoặc trang bị từ bộ bài. Tạo thêm 1 lá trên tay. Có ${RULES.skillPileSkillChance * 100}% cơ hội nhận chiêu của một tướng còn sống (Q ${o.Q * 100}%, E ${o.E * 100}%, R ${o.R * 100}%). Các trường hợp khác nhận Đánh thường.`],
      ["Mana", `Cả đội dùng chung một bình mana, tối đa ${RULES.mana.max}, bắt đầu ${RULES.mana.start}, mỗi lượt cộng ${RULES.mana.regen}. Giá chiêu nằm ở góc dưới bên trái hình minh họa.`],
      ["Chuỗi", "Đánh một lá là mở chuỗi. Bên kia được trả lời bằng lá Nhanh, lá mới chồng lên trên. Khi cả hai cùng bỏ qua, chuỗi giải từ trên xuống."],
      ["Lá Nhanh", "Khi đối thủ mở chuỗi, chọn một lá có viền sáng trong 5 giây. Hết giờ sẽ tự bỏ qua."],
      ["Đánh thường", "Chỉ Xạ thủ chọn kẻ địch. Các vai trò khác đánh thẳng vào ô đối diện. Đầu lượt, mỗi Đấu sĩ có 50% cơ hội tự đánh một lần với 100% Công."],
    ];
    blocks.forEach(([title, body], i) => {
      const bx = -460 + (i % 3) * 460;
      const by = 130 - Math.floor(i / 3) * 250;
      const b = rect(m, 440, 230, bx, by, new Color(14, 24, 48, 255), V.line, 12, 1);
      const n = rect(b, 30, 30, -195, 85, V.gold, undefined, 15, 0);
      text(n, String(i + 1), 0, 0, { size: 15, title: true, color: V.ink });
      text(b, title, 15, 85, { size: 22, title: true, align: "left", width: 360 });
      text(b, body, 0, -20, { size: 15, color: new Color(195, 203, 218, 255), align: "left", width: 400 });
    });
    text(m, `Tướng gục nằm xám ở đường của mình và hồi sinh đầy máu sau ${RULES.respawnRounds} vòng; mỗi tướng gục mất 1 mạng. Đồng hồ trả lời vẫn chạy khi bảng này mở.`, -10, -330, { size: 15, color: V.muted, align: "left", width: 1300 });
  };

  /** The whole match log ("Xem cả trận"). */
  const drawLogModal = (state: GameState): void => {
    const close = (): void => ((showLog = false), render());
    veil(board, close);
    const m = skin(board, "moon/panel", 1000, 860, 0, -10);
    onTap(m, () => undefined);
    const x = image(m, "skin/moon/medal", 52, 52, 440, 350);
    text(x, "✕", 0, 1, { size: 22, color: new Color(255, 231, 168, 255), system: true });
    onTap(x, close);
    text(m, "Nhật ký", -140, 330, { size: 32, gold: true, align: "left", width: 600 });
    state.log.slice(-26).forEach((line, i) => text(m, prettyLog(line), 0, 280 - i * 23, { size: 15, color: new Color(232, 220, 255, 255), align: "left", width: 860 }));
    arenaButton(m, "Rời trận", 240, 56, 0, -350, leave, "ghost", true, 20);
  };

  /** The result (Result canvas): outcome, summary, Về sảnh / Đấu lại. */
  const drawResult = (state: GameState, me: Side, foe: Side): void => {
    const winner = state.winner as Side;
    veil();
    const won = personSide ? winner === personSide : null;
    const title = won === null ? `${sideLabel(winner)} thắng` : won ? "Thắng" : "Thua";
    const color = won === false ? V.red : V.gold;
    image(board, won === false ? "skin/ornament/defeat-wings" : "skin/ornament/victory-wings", 1100, 275, 0, 280);
    text(board, "Kết thúc trận", 0, 340, { size: 18, title: true, color: V.muted });
    text(board, title, 0, 270, { size: 96, title: true, color });
    const loser = winner === "A" ? "B" : "A";
    const why = state.players[loser].livesLost >= RULES.lives ? "hết mạng" : "hết bài để rút";
    text(board, won === null ? `${sideLabel(loser)} ${why}.` : won ? `Đối thủ ${why}.` : `Bạn ${why}. Thử một bộ bài khác?`, 0, 180, { size: 22, color: C.text, width: 1000 });
    const sum = zone(board, "Tóm tắt", 560, 230, 0, -20);
    const rows: [string, string][] = [
      ["Số vòng", String(state.round)],
      [personSide ? "Mạng của bạn" : `Mạng ${sideLabel(me)}`, `${RULES.lives - state.players[me].livesLost} / ${RULES.lives}`],
      [personSide ? "Mạng đối thủ" : `Mạng ${sideLabel(foe)}`, `${RULES.lives - state.players[foe].livesLost} / ${RULES.lives}`],
      ["Lá còn trong bộ", `${state.players[me].deck.length}`],
    ];
    rows.forEach(([k, v], i) => {
      text(sum, k, -100, 70 - i * 44, { size: 18, color: V.muted, align: "left", width: 300 });
      text(sum, v, 150, 70 - i * 44, { size: 20, title: true, align: "right", width: 200 });
    });
    arenaButton(board, "Về sảnh", 260, 64, -150, -220, leave, "ghost", true, 20);
    arenaButton(board, "Đấu lại", 260, 64, 150, -220, onReplay ?? leave, "gold", true, 20);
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
      title = "Đánh thường";
      sub = heroName(attacker.heroId);
    } else return;
    // A short toast on the field's middle line, between the two rows: it never covers a card (board v3).
    const node = box("banner", fx, 560, 44, BOARD_X, MID_Y);
    const color = side === bottomSide() ? C.ally : C.enemy;
    rect(node, 560, 44, 0, 0, alpha(new Color(8, 12, 26, 255), 235), color, 22, 2);
    if (icon) image(node, icon, 34, 34, -255, 0);
    text(node, `${title}  ·  ${sub}`, icon ? 20 : 0, 0, { size: 19, title: true, color: C.gold, width: 480 });
    tween(node.addComponent(UIOpacity)).delay(1.2).to(0.3, { opacity: 0 }).start();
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
    if (action.type === "unequip") {
      const wearer = before.units.find(u => u.uid === action.unitUid);
      if (!wearer) return;
      const hand = match.world.state.players[side].hand;
      const mine = side === bottomSide();
      const idx = hand.findIndex(c => c.cid === action.cardId);
      const index = idx < 0 ? hand.length - 1 : idx;
      const cid = hand[index]?.cid ?? action.cardId;
      flying.add(cid);
      if (shown && mine) shown.players[side].hand = hand.slice();
      render();
      const hero = unitCards.get(wearer.uid);
      const at = slotOf(side, wearer.lane);
      const x = at.x, y = at.y + CARD_DY;
      const offset = index - (hand.length - 1) / 2;
      const endX = mine ? handX(hand.length, index) : FOE_HAND.x + offset * Math.min(46, 310 / Math.max(1, hand.length - 1));
      const endY = mine ? HAND_Y : FOE_HAND.y + Math.abs(offset) * 3;
      const component = world.host.items.get(action.itemId)?.component;
      const wrap = box("gear-return", fx, 1, 1);
      const flare = cue(wrap, "remove");
      const node = drawShortCard(wrap, faceOf({ kind: "item", cid, itemId: action.itemId }), HAND_CARD_W);
      const dir = x < COL.centre ? 1 : -1;
      const edge = x + dir * CARD_W * .86;
      const start = x - CARD_W / 2 + 22;
      const top = y + 36;
      hero?.setParent(fx);
      let lifted = false;
      try {
        await engineOf(fx).after(1.02, t => {
          const a = Math.min(1, t / .36);
          const u = a * a * (3 - 2 * a);
          const b = Math.max(0, (t - .36) / .64);
          const v = b * b * (3 - 2 * b);
          if (!lifted && a === 1) { wrap.setSiblingIndex(fx.children.length - 1); lifted = true; }
          const px = start + (edge - start) * u + (endX - edge) * v;
          const py = top + (10 - 34 * action.slot - 36) * (1 - u) + (endY - top) * v + Math.sin(Math.PI * v) * 65;
          const scale = .24 + .54 * u + ((mine ? 1 : FOE_HAND.w / HAND_CARD_W) - .78) * v;
          node.setPosition(px, py);
          node.setScale(scale, scale, 1);
          node.angle = -dir * 14 * Math.sin(Math.PI * t);
          if (hero?.isValid) hero.setPosition(x, y + 20 * Math.sin(Math.PI * Math.min(1, t / .5)));
          flare(px, py, component ? 265 : 366, (component ? .68 : 1) * Math.sin(Math.PI * t), t);
        });
      } finally {
        if (hero?.isValid) { hero.setParent(board); hero.setPosition(x, y); }
        wrap.destroy();
        flying.delete(cid);
      }
      return;
    }
    if(action.type==="combine" && side===bottomSide() && (personSide===null || personSide===side)){
      const hand=before.players[side].hand;
      const wrap=box("combine",fx,1,1);
      const parts=action.cardIds.map(cid=>{
        const index=hand.findIndex(c=>c.cid===cid);
        if(index<0)return null;
        flying.add(cid);
        return {node:drawShortCard(wrap,faceOf(hand[index]),HAND_CARD_W),x:handX(hand.length,index)};
      });
      const glow=cue(wrap,"craft");
      render();
      await engineOf(fx).after(.63,t=>{
        const u=t*t*(3-2*t);
        parts.forEach((part,i)=>{
          if(!part)return;
          const k=1-.94*u**4;
          part.node.setPosition(part.x*(1-u),HAND_Y+122*Math.sin(Math.PI*u));
          part.node.angle=(i?1:-1)*17*Math.sin(Math.PI*u);
          part.node.setScale(k,k,1);
        });
        glow(0,HAND_Y+74,375,Math.sin(Math.PI*t*t));
      });
      wrap.destroy();
      action.cardIds.forEach(cid=>flying.delete(cid));
      return;
    }
    const cardId = action.type === "skill" || action.type === "spell" || action.type === "equip" ? action.cardId : action.type === "attack" ? action.cardId : null;
    if (!cardId) return;
    const hand = before.players[side].hand;
    const index = hand.findIndex((c) => c.cid === cardId);
    const card = hand[index];
    if (!card) return;
    const mine = side === bottomSide();
    const from = mine ? { x: handX(hand.length, index), y: HAND_Y } : { x: FOE_HAND.x, y: FOE_HAND.y };
    flying.add(cardId);
    render();
    const cast = box("cast-trail",fx,1,1);
    const light = cue(cast,"play");
    const landing = cue(cast,action.type==="equip" ? "equip" : "link");
    const node = drawShortCard(fx, { ...faceOf(card), temp: isTempCard(card) }, HAND_CARD_W, from.x, from.y);
    node.setScale(mine ? 1 : 0.2, mine ? 1 : 0.2, 1);
    const trail = engineOf(fx).after(ANIM.toShowcase+ANIM.hold+ANIM.toChain,t=>{
      light(node.position.x,node.position.y,355,Math.sin(Math.PI*t),t);
    });
    await glide(node, SHOWCASE.x, SHOWCASE.y, 1.25, ANIM.toShowcase);
    await new Promise((r) => setTimeout(r, ANIM.hold * 1000));
    const wearer = action.type==="equip" ? before.units.find(u=>u.uid===action.unitUid) : undefined;
    const to=wearer ? slotOf(wearer.side,wearer.lane) : CHAIN_TOP;
    if(wearer){
      const hero=unitCards.get(wearer.uid);
      await glide(node,to.x+CARD_W*.6,to.y+24,.78,.26);
      if(hero?.isValid)hero.setParent(fx);
      await engineOf(fx).after(.36,t=>{
        const u=t*t*(3-2*t);
        node.setPosition(to.x+CARD_W*.6*(1-u),to.y+24-64*u);
        node.angle=-16*Math.sin(Math.PI*u);
        node.setScale(.78-.46*u,.78-.46*u,1);
        if(hero?.isValid)hero.setPosition(to.x,to.y+CARD_DY+Math.sin(Math.PI*t)*19);
      });
      if(hero?.isValid)hero.setParent(board);
    }else await glide(node,to.x,to.y,.45,ANIM.toChain);
    await trail;
    node.destroy();
    await engineOf(fx).after(wearer ? .55 : .30,t=>{
      landing(to.x,to.y,wearer?354:240,Math.sin(Math.PI*t),t);
    });
    cast.destroy();
    flying.delete(cardId);
  };

  /** Only cards discarded by the player or expiring at end of turn leave
   * this way. A played card already has a flight and a counter has its tear. */
  const animateDepartures = async ({before,action,side}:Change):Promise<void>=>{
    if(action.type!=="discard" && action.type!=="endTurn")return;
    const me=bottomSide();
    if(personSide!==null && personSide!==me)return;
    const old=before.players[me].hand;
    const kept=new Set(match.world.state.players[me].hand.map(c=>c.cid));
    const lost=old.filter(c=>!kept.has(c.cid) && (action.type==="discard" ?
      side===me && action.cardIds.includes(c.cid) : isTempCard(c)));
    if(!lost.length)return;
    lost.forEach(c=>flying.add(c.cid));
    render();
    await Promise.all(lost.map(async(c,i)=>{
      const start=handX(old.length,old.indexOf(c));
      const temp=isTempCard(c);
      const wrap=box(temp?"expire":"discard",fx,1,1);
      const card=drawShortCard(wrap,{...faceOf(c),temp},HAND_CARD_W,start,HAND_Y);
      const smoke=cue(wrap,temp?"summon":"ash");
      const op=card.getComponent(UIOpacity)??card.addComponent(UIOpacity);
      const secs=temp ? .52 : .63;
      await engineOf(fx).after(secs+i*.085,t=>{
        const u=Math.max(0,(t*(secs+i*.085)-i*.085)/secs);
        const p=u*u*(3-2*u),arc=Math.sin(Math.PI*u);
        const x=temp?start:start+(PILE.grave.x-start)*p;
        const y=temp?HAND_Y+94*p:HAND_Y+(PILE.grave.y-HAND_Y)*p+91*arc;
        card.setPosition(x,y);
        card.angle=(temp?-7:15)*arc;
        card.setScale(1-.45*p,1-.45*p,1);
        op.opacity=temp?Math.round(255*(1-p)):255;
        smoke(x,y,246,arc*(temp ? .98 : .45),u);
      });
      wrap.destroy();
      flying.delete(c.cid);
    }));
  };

  /** A deck card starts face-down. Generated cards come from the caster,
   * while returned cards already shown by a hero effect settle in place. */
  const animateDraws = async (change:Change):Promise<void>=>{
    const me=bottomSide();
    const foe=me==="A"?"B":"A";
    const before=change.before.players[me];
    const hidden=personSide!==null && me!==personSide;
    const old=new Set(before.hand.map(c=>c.cid));
    const hand=match.world.state.players[me].hand;
    const fresh=hand.filter(c=>!old.has(c.cid));
    if(!fresh.length)return;
    fresh.forEach(c=>flying.add(c.cid));
    render();
    await Promise.all(fresh.map(async(c,j)=>{
      const x=handX(hand.length,hand.indexOf(c));
      const returned=before.grave.some(g=>g.cid===c.cid);
      const taken=change.before.players[foe].hand.some(h=>h.cid===c.cid) ||
        change.before.players[foe].grave.some(g=>g.cid===c.cid);
      const crafted=change.action.type==="combine";
      const generated=!returned && !taken && (c.kind==="skill" || c.kind==="attack");
      const hero=generated && !hidden && c.kind==="skill" ?
        match.world.state.units.find(u=>u.side===me && u.heroId===c.heroId && !u.token && u.respawnRound===null) : undefined;
      const deck=!(generated || taken || returned || crafted);
      const from=hero ? slotOf(me,hero.lane) : deck ? PILE.deck : returned ? PILE.grave : {x:crafted?0:x,y:HAND_Y+70};
      const wrap=box(deck?"deck-flight":returned?"reclaim":"hand-gain",fx,1,1);
      const trail=cue(wrap,crafted?"craft":deck?"draw":"summon");
      const front=hidden ? null : drawShortCard(wrap,{...faceOf(c),temp:isTempCard(c)},HAND_CARD_W);
      const back=deck || hidden ? drawCardBack(wrap,HAND_CARD_W,0,0,backArt(me)) : null;
      const glint=cue(wrap,"flare");
      const delay=j*.095, duration=deck ? ANIM.draw : hero || returned ? .65 : .42;
      wrap.active=false;
      await engineOf(fx).after(duration+delay,t=>{
        const u=Math.max(0,(t*(duration+delay)-delay)/duration);
        if(!u)return;
        wrap.active=true;
        const p=u*u*(3-2*u), arc=Math.sin(Math.PI*p);
        const px=from.x+(x-from.x)*p,py=from.y+(HAND_Y-from.y)*p+arc*(deck?124:44);
        const flip=deck && !hidden ? Math.max(0,Math.min(1,(u-.36)/.38)):1;
        const k=(deck || returned ? .56 : .08)*(1-p)+p+.19*arc;
        if(front)front.active=flip>=.5;
        if(back)back.active=hidden || flip<.5;
        const card=hidden || flip<.5 ? back : front;
        if(card){
          card.setPosition(px,py);
          card.angle=(deck ? 13 : -8)*arc;
          card.setScale(k*Math.max(.025,Math.abs(Math.cos(flip*Math.PI))),k,1);
        }
        trail(px+(from.x-x)*.09*arc,py+25,330,arc,u);
        glint(px,py+14,245,.72*Math.max(0,1-Math.abs(u-.55)*5));
      });
      wrap.destroy();
      flying.delete(c.cid);
      render();
    }));
  };

  /** Plays a change: the played card's flight, the effects over the state before it, then the new state and the draws. */
  const onChange = (change: Change): void => {
    if (inspector.children.length) {
      clear(inspector);
      inspectVisible?.(false);
    }
    // A change that made the selection impossible (a bot acted, a card left the hand) clears it.
    const hands = [...match.world.state.players.A.hand, ...match.world.state.players.B.hand];
    if (selection?.kind === "card" && !hands.some((c) => c.cid === (selection as { cardId: string }).cardId)) reset();
    const hits = change.events.some(
      (e) => e.type === "damageDealt" || e.type === "healed" || e.type === "shielded" || e.type === "skillResolved" || e.type === "basicAttack" || e.type === "spellResolved",
    );
    const after = match.world.state;
    // a registered stack that grew (Aurelle's Lumen from mana paid on the chain, Krillmaw's Hunger) plays even with no hit
    const grew = [...stackReactions().keys()].some((id) =>
      after.units.some((u) => (u.stacks[id] ?? 0) > (change.before.units.find((b) => b.uid === u.uid)?.stacks[id] ?? 0)),
    );
    // a registered status gained (Rinka's Hồ Ly Lướt charge) plays too
    const gained = [...statusReactions().keys()].some((id) =>
      after.units.some((u) => u.statuses.some((s) => s.id === id) && !change.before.units.find((b) => b.uid === u.uid)?.statuses.some((s) => s.id === id)),
    );
    // a Shell card entering a hand (Cinderclaw's Scrap Shell, Draw Phase) plays its `<hero>_shell` too (match-fx, additive 2026-12-05)
    const shellTaken = (["A", "B"] as const).some((sd) =>
      after.players[sd].hand.some((c) => (c as { shell?: boolean }).shell === true && !change.before.players[sd].hand.some((b) => b.cid === c.cid)),
    );
    locked = true;
    shown = structuredClone(change.before);
    render();
    const staged = stageLinksOf(change);
    const run = async (): Promise<void> => {
      await animatePlay(change);
      await animateDepartures(change);
      if (!("cardId" in change.action && change.action.cardId)) banner(change);
      if (hits || grew || gained || shellTaken || staged) {
        // a chain of 2+ links resolves on the centre stage (lock 4.5): its cards leave the chain column for the stage
        const single = staged?.length === 1;
        const stage = staged
          ? chainStage(
              {
                layer: stageLayer,
                fx,
                shake: [board, stageLayer],
                centre: single ? { x: COL.right, y: LINK.top - 110 } : { x: SHOWCASE.x, y: SHOWCASE.y },
                single,
                onFocus: (uids) => {
                  focus = uids;
                  if (board.isValid) render();
                },
              },
              staged,
            )
          : null;
        staging = !!stage;
        liftNode = stage?.lift ?? null;
        focus = null;
        render();
        await playChangeFx({ host, layer: fx, shown: shown as GameState, slot: slotOf, redraw: render, onLink: stage?.onLink }, change.events, after).catch((err) =>
          console.warn("[vfx] change failed", err),
        );
        await stage?.onLink(null);
        staging = false;
        liftNode = null;
        focus = null;
      }
      shown = null;
      if (change.action.type !== "unequip") await animateDraws(change);
      render();
      await pause(hits ? PAUSE_AFTER_EFFECTS_MS : change.action.type === "pass" ? 40 : PAUSE_AFTER_PLAY_MS);
      if (after.winner && !resultReady) {
        await new Promise((resolve) => setTimeout(resolve, RESULT_DELAY_MS));
        resultReady = true;
        if (board.isValid) render();
      }
    };
    match.hold(run().catch((err) => {
      console.warn("[anim] change failed", err);
      shown=null;staging=false;locked=false;focus=null;liftNode=null;
      flying.clear();
      if(board.isValid)render();
    }));
  };
  match.onChange(onChange);
  // Test aid: `__matchState()` returns the shown state (the driver waits on phases with it).
  (globalThis as Record<string, unknown>).__matchState = (): GameState => S();
  // Test aid: `__demoNumbers()` floats every kind of combat number over the heroes on the field (art/ui/board/shots/dmg.png).
  (globalThis as Record<string, unknown>).__demoNumbers = (): void => {
    const units = S().units.filter((u) => !u.token);
    const kinds: [string, "physical" | "magic" | "true" | "heal" | "shield", boolean][] = [["-86", "physical", false], ["-120", "magic", false], ["-45", "true", false], ["-172", "physical", true], ["+60", "heal", false], ["(-30)", "shield", false]];
    kinds.forEach(([v, look, crit], i) => {
      const u = units[i % Math.max(1, units.length)];
      if (u) setTimeout(() => floatNumber(fx, slotOf(u.side, u.lane), v, look, 0, crit), Math.floor(i / Math.max(1, units.length)) * 260);
    });
  };
  render();
};
