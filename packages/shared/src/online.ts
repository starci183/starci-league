/**
 * Online play: what the server and the client say to each other, and the views that keep hidden cards hidden. The
 * server is authoritative (conventions rule 2): it runs the draft and the engine, and each client gets its own side's
 * view, the legal actions of that side, and the engine events of every action so it plays the same VFX as a local game.
 *
 * Messages, server → client (Colyseus `client.send(type, payload)`):
 * - `seat` ({@link SeatMessage}): the side this client plays, both names, the bot level of a bot room.
 * - `draft` ({@link DraftMessage}): the ban and pick after every step, seen from the client's side (`draftViewFor`).
 * - `start` ({@link StartMessage}): the game begins: first view, legal actions, both face-down picks (the foe's veiled).
 * - `change` ({@link ChangeMessage}): one action of either side: the view before and after, the engine events between.
 * - `view` ({@link ViewMessage}): a new view without an action (the other player left: the game is over).
 * - `error` ({@link ErrorMessage}): a refused draft pick or action, in Vietnamese.
 *
 * Client → server: `pick` ({@link PickMessage}) on its draft step, `action` (the shared `Action`) in the game.
 * Joining: `joinOrCreate("match", { token, deckId })` for a match against a person, `create("match", { token, deckId,
 * vsBot })` against the bot. The player's decks: `GET /decks` with `Authorization: Bearer <token>` ({@link DecksResponse}).
 */
import type { Action } from "./bot/action.ts";
import type { BotLevel } from "./bot/bot.ts";
import { HIDDEN_HERO, type Draft, type HiddenPick } from "./draft.ts";
import type { DeckCard } from "./engine/deck.ts";
import type { GameEvent } from "./engine/events.ts";
import { createHost, loadPlugin, type HeroDef, type Plugin, type PluginHost } from "./engine/host.ts";
import { otherSide, type Card, type GameState, type Player, type Side } from "./engine/types.ts";

/** One player as a side sees it: the other side's hand is a count, both decks are counts, a hidden summon is "hidden". */
export type PlayerView = Omit<Player, "hand" | "deck" | "pendingSummon"> & {
  hand: Card[] | number;
  deck: number;
  pendingSummon: Player["pendingSummon"] | "hidden";
};

/** The game as a side sees it. */
export type GameView = Omit<GameState, "players"> & { players: Record<Side, PlayerView> };

/** Log lines a view carries (the newest ones): the full log only grows. */
export const VIEW_LOG_LINES = 40;

/** What one side may see: its own hand and the board; the enemy's hand, deck and hidden summon become counts. */
export const viewFor = (state: GameState, side: Side): GameView => {
  const foe = otherSide(side);
  const own = state.players[side];
  const enemy = state.players[foe];
  return {
    ...state,
    log: state.log.slice(-VIEW_LOG_LINES),
    players: {
      [side]: { ...own, deck: own.deck.length },
      [foe]: { ...enemy, hand: enemy.hand.length, deck: enemy.deck.length, pendingSummon: enemy.pendingSummon === undefined ? undefined : "hidden" },
    } as Record<Side, PlayerView>,
  };
};

/**
 * An action as the other side may see it: a hidden summon names no hero and no lane (both show when the round reveals).
 * Every other action only names cards and units the other side sees once it is played.
 */
export const redactAction = (action: Action, actor: Side, viewer: Side): Action =>
  actor !== viewer && action.type === "summon" ? { type: "summon", heroId: HIDDEN_HERO, lane: 0 } : action;

/** Both face-down picks as one side may see them: the other side's real hero is veiled (its candidates stay). */
export const hiddenFor = (hidden: Record<Side, HiddenPick | null>, side: Side): Record<Side, HiddenPick | null> => {
  const foe = otherSide(side);
  const theirs = hidden[foe];
  return { [side]: hidden[side], [foe]: theirs && { heroId: HIDDEN_HERO, candidates: [...theirs.candidates] } } as Record<Side, HiddenPick | null>;
};

/**
 * A plugin host that records the engine events of each action. The engine is content-free and has no observer, but every
 * living unit hears every event through its hero's passive, so each hero's passive is wrapped to report what it hears; one
 * event reaches several units, so it is kept once. `record(fn)` returns the events `fn` caused, in engine order. The local
 * client and the server both use it, so a change carries the same events in both.
 */
export const recordingHost = (plugins: readonly Plugin[], onLinkStart?: (n: number, state: GameState) => void): { host: PluginHost; record: (fn: () => void) => GameEvent[] } => {
  let heard: GameEvent[] | null = null;
  const seen = new WeakSet<object>();
  const listening = (hero: HeroDef): HeroDef => ({
    ...hero,
    passive: {
      ...hero.passive,
      onEvent: (world, carrier, event) => {
        if (heard && !seen.has(event)) {
          seen.add(event);
          heard.push(event);
          if (event.type === "linkResolving") onLinkStart?.(event.n, world.state);
        }
        hero.passive?.onEvent?.(world, carrier, event);
      },
    },
  });
  const host = createHost();
  for (const plugin of plugins) loadPlugin(host, plugin.heroes ? ({ ...plugin, heroes: plugin.heroes.map(listening) } as Plugin) : plugin);
  const record = (fn: () => void): GameEvent[] => {
    const outer = heard;
    const mine: GameEvent[] = [];
    heard = mine;
    try {
      fn();
    } finally {
      heard = outer;
    }
    return mine;
  };
  return { host, record };
};

/** A deck as the server lists it for a player. */
export type DeckSummary = { id: string; name: string; theme: string; cards: DeckCard[] };

/** Guest profile presets. Uploaded avatars stay outside game messages. */
export const AVATARS = { sangrath: "Sangrath", lirien: "Lirien", pyrra: "Pyrra", sylvaren: "Sylvaren", orrund: "Orrund" } as const;
export type AvatarId = keyof typeof AVATARS;
export const DEFAULT_AVATAR: AvatarId = "sangrath";
export const isAvatarId = (v: unknown): v is AvatarId => typeof v === "string" && Object.prototype.hasOwnProperty.call(AVATARS, v);

export const CARD_BACKS = {
  a: "Nhật thực", b: "Sen ngọc", c: "Thạch anh", d: "Song ngư", e: "Mầm sao",
  f: "Băng tinh", g: "Hồng gai", h: "Cát thời gian", i: "Điệp mộng", j: "Nguyệt khuyết",
} as const;
export type CardBack = keyof typeof CARD_BACKS;
export const isCardBack = (v: unknown): v is CardBack => typeof v === "string" && Object.prototype.hasOwnProperty.call(CARD_BACKS, v);
export const DEFAULT_BACK: CardBack = "c";
export const BOT_BACK: CardBack = "a";
export type DecksResponse = { name: string; decks: DeckSummary[]; cardBack: CardBack };

/** Options of `joinOrCreate` / `create` on the `match` room. */
export type JoinOptions = { token: string; deckId?: string; vsBot?: BotLevel };

export type SeatMessage = { side: Side; names: Record<Side, string>; cardBacks: Record<Side, CardBack>; vsBot: BotLevel | null };
export type DraftMessage = { draft: Draft };
export type StartMessage = { view: GameView; legal: Action[]; hidden: Record<Side, HiddenPick | null> };
export type ChangeMessage = { side: Side; action: Action; before: GameView; events: GameEvent[]; view: GameView; legal: Action[] };
export type ViewMessage = { view: GameView; legal: Action[] };
export type ErrorMessage = { message: string };
export type PickMessage = { heroId: string };

/** Guest tokens: long random strings the client makes once (no password); the server keys a player by a hash of it. */
export const isGuestToken = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(token);
