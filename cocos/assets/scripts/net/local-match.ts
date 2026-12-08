// A match that runs entirely in the client: the shared engine (the same code the server runs) plus the shared bot.
// Modes: the person (side A) against the bot, two people on one machine, or bot against bot to watch.
// Every change carries the engine events it caused and the state before it, so the screen can play the VFX of each hit
// in engine order before it shows the new state; while the screen is busy playing, the bots wait.
import { allPlugins } from "../shared/content/index";
import { STARTER_DECKS } from "../shared/content/starter-decks";
import type { GameEvent } from "../shared/engine/events";
import { createGame, RuleError, type DeckCard, type GameState, type PluginHost, type Side, type World } from "../shared/engine/index";
import { applyAction, canAct, chooseAction, legalActions, type Action, type BotLevel } from "../shared/bot/index";
import { recordingHost } from "../shared/online";

export type MatchMode = { kind: "bot"; level: BotLevel } | { kind: "hotseat" } | { kind: "watch"; level: BotLevel };

/** How the match screen labels the sides: a local mode, or an online match seen from side `me` against `foe` (a name). */
export type ScreenMode = MatchMode | { kind: "online"; me: Side; foe: string; vsBot: BotLevel | null };

/** One change of the match: who acted, what, the state before, and the engine events in the order they happened. */
export type Change = { side: Side; action: Action; before: GameState; events: GameEvent[] };

/** What a screen needs from a match: the world to draw, who acts now, and a way to act. */
export type LocalMatch = {
  world: World;
  mode: ScreenMode;
  /** The side the person at the screen controls right now (null when nobody may act, or in watch mode). */
  controlled: () => Side | null;
  legal: () => Action[];
  /** Applies an action for the controlled side; returns the rule message when it was refused. */
  act: (action: Action) => string | null;
  /** Called after every change (the person's and the bots'). */
  onChange: (fn: (change: Change) => void) => void;
  /** The screen reports it is busy (playing VFX) until the promise settles; the bots wait for it. */
  hold: (busy: Promise<void>) => void;
  stop: () => void;
};

let shared: ReturnType<typeof recordingHost> | null = null;

/** One plugin host for the whole client session: content is loaded once, heroes wrapped to report events (shared/online.ts). */
const recording = (): ReturnType<typeof recordingHost> => (shared ??= recordingHost(allPlugins));

/** The client's content host (the draft, the deck pick and every match read it). */
export const contentHost = (): PluginHost => recording().host;

/** Runs `fn` on a world of the content host and returns the engine events it caused (the VFX gallery's scenarios). */
export const recordEvents = (fn: () => void): GameEvent[] => recording().record(fn);

/** A random starter deck (a bot's deck). */
export const randomStarterDeck = (): DeckCard[] => (STARTER_DECKS[Math.floor(Math.random() * STARTER_DECKS.length)] ?? STARTER_DECKS[0])?.cards ?? [];

/** Delay between two bot actions, so a person can follow what it does. */
const BOT_PACE_MS = 650;

/** Starts a local match with the rosters the draft produced and each side's deck (a starter deck: see deck-pick.ts). */
export const startLocalMatch = (mode: MatchMode, rosters: Record<Side, string[]>, decks: Record<Side, DeckCard[]>, seed?: number): LocalMatch => {
  const { host, record } = recording();
  // A fixed seed (the dev board scenarios) replays the same shuffles, crits and dodges on every load.
  const world = createGame(host, { seed: seed ?? Math.floor(Math.random() * 2 ** 31), rosters, deck: decks });
  const listeners: ((change: Change) => void)[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let busy: Promise<void> = Promise.resolve();

  const isBot = (side: Side): boolean => mode.kind === "watch" || (mode.kind === "bot" && side === "B");
  const levelOf = (): BotLevel => (mode.kind === "hotseat" ? "normal" : mode.level);

  /** Applies an action and tells the listeners, with the events it caused. Throws RuleError when refused. */
  const apply = (side: Side, action: Action): void => {
    const before = structuredClone(world.state);
    const events = record(() => applyAction(world, side, action));
    const change: Change = { side, action, before, events };
    listeners.forEach((fn) => fn(change));
  };

  const controlled = (): Side | null => {
    if (world.state.winner || mode.kind === "watch") return null;
    if (mode.kind === "bot") return canAct(world, "A") ? "A" : null;
    // Hot seat: whoever may act; in the hidden summon both may, so A chooses first, then B.
    if (canAct(world, "A")) return "A";
    if (canAct(world, "B")) return "B";
    return null;
  };

  /** The bot side that may act now, if any. */
  const botToAct = (): Side | null => {
    if (world.state.winner) return null;
    for (const side of ["A", "B"] as const) if (isBot(side) && canAct(world, side)) return side;
    return null;
  };

  const runBot = (): void => {
    if (stopped || timer) return;
    const side = botToAct();
    if (!side) return;
    // `__botPace` in the browser console changes the pace for testing.
    // Watching two bots runs a little slower, so each card can be read.
    const pace = Number((globalThis as Record<string, unknown>).__botPace ?? (mode.kind === "watch" ? BOT_PACE_MS * 1.5 : BOT_PACE_MS));
    const delay = world.state.phase === "summon" ? 120 : pace;
    timer = setTimeout(() => {
      // Wait for the screen to finish what it plays, then act.
      void busy.then(() => {
        timer = null;
        if (stopped) return;
        const now = botToAct();
        if (!now) return;
        const action = chooseAction(world, now, levelOf());
        try {
          if (action) apply(now, action);
        } catch (err) {
          // A bot move the engine refuses is a bot bug: log it and pass or end the turn so the game goes on.
          console.warn("bot move refused", action, err);
          const fallback = legalActions(world, now).find((x) => x.type === "pass" || x.type === "endTurn" || x.type === "skipSummon" || x.type === "chooseDraw");
          if (fallback) apply(now, fallback);
        }
        autoPass();
        runBot();
      });
    }, delay);
  };

  /**
   * When the person's only legal move is to pass on an open chain (no Quick card to answer with), pass for them after a
   * short pause, so they do not click "pass" on every link they cannot answer.
   */
  const autoPass = (): void => {
    if (stopped || world.state.winner || world.state.chain.length === 0) return;
    const side = controlled();
    if (!side) return;
    const legal = legalActions(world, side);
    if (legal.length !== 1 || legal[0]?.type !== "pass") return;
    setTimeout(() => {
      void busy.then(() => {
        if (stopped || controlled() !== side || world.state.chain.length === 0) return;
        const now = legalActions(world, side);
        if (now.length === 1 && now[0]?.type === "pass") match.act(now[0]);
      });
    }, 350);
  };

  const match: LocalMatch = {
    world,
    mode,
    controlled,
    legal: () => {
      const side = controlled();
      return side ? legalActions(world, side) : [];
    },
    act: (action) => {
      const side = controlled();
      if (!side) return "Chưa tới lượt của bạn";
      try {
        apply(side, action);
      } catch (err) {
        if (err instanceof RuleError) return err.message;
        throw err;
      }
      autoPass();
      runBot();
      return null;
    },
    onChange: (fn) => listeners.push(fn),
    hold: (p) => {
      busy = busy.then(() => p).catch(() => undefined);
    },
    stop: () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
  // Handle for debugging in the browser console (`__match.legal()`).
  (globalThis as Record<string, unknown>).__match = match;
  // A bot may have to act first (its summon, or opening the round).
  setTimeout(runBot, 0);
  return match;
};
