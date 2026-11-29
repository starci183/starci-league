// A match that runs entirely in the client: the shared engine (the same code the server runs) plus, against the bot,
// the shared bot playing side B. Hot-seat mode lets two people play on one machine, each acting when the rules say so.
import { allPlugins } from "../shared/content/index";
import { createGame, createHost, loadPlugin, RuleError, type PluginHost, type Side, type World } from "../shared/engine/index";
import { applyAction, canAct, chooseAction, legalActions, type Action, type BotLevel } from "../shared/bot/index";

export type MatchMode = { kind: "bot"; level: BotLevel } | { kind: "hotseat" };

/** What a screen needs from a match: the world to draw, who acts now, and a way to act. */
export type LocalMatch = {
  world: World;
  mode: MatchMode;
  /** The side the person at the screen controls right now (always A against the bot). */
  controlled: () => Side | null;
  legal: () => Action[];
  /** Applies an action for the controlled side; returns the rule message when it was refused. */
  act: (action: Action) => string | null;
  /** Called after every change (the person's and the bot's). */
  onChange: (fn: () => void) => void;
  stop: () => void;
};

let sharedHost: PluginHost | null = null;

/** One plugin host for the whole client session: content is loaded once. */
export const contentHost = (): PluginHost => {
  if (sharedHost) return sharedHost;
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  sharedHost = host;
  return host;
};

/** Five different heroes picked at random (until the draft screen exists). */
export const randomRoster = (host: PluginHost, avoid: string[] = []): string[] => {
  const pool = [...host.heroes.keys()].filter((id) => !avoid.includes(id));
  const picked: string[] = [];
  while (picked.length < 5 && pool.length > 0) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0] as string);
  return picked;
};

/** Delay between two bot actions, so the person can follow what it does. */
const BOT_PACE_MS = 700;

/** Starts a local match with random rosters. */
export const startLocalMatch = (mode: MatchMode): LocalMatch => {
  const host = contentHost();
  const a = randomRoster(host);
  const b = randomRoster(host, a);
  const world = createGame(host, { seed: Math.floor(Math.random() * 2 ** 31), rosters: { A: a, B: b } });
  const listeners: (() => void)[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  const changed = (): void => listeners.forEach((fn) => fn());

  const controlled = (): Side | null => {
    if (world.state.winner) return null;
    if (mode.kind === "bot") return canAct(world, "A") ? "A" : null;
    // Hot seat: whoever may act; in the hidden summon both may, so A chooses first, then B.
    if (canAct(world, "A")) return "A";
    if (canAct(world, "B")) return "B";
    return null;
  };

  const runBot = (): void => {
    if (mode.kind !== "bot" || stopped || timer || world.state.winner || !canAct(world, "B")) return;
    // In the hidden summon the bot chooses at once; elsewhere it waits its pace.
    // `__botPace` in the browser console speeds the bot up for testing.
    const pace = Number((globalThis as Record<string, unknown>).__botPace ?? BOT_PACE_MS);
    const delay = world.state.phase === "summon" ? 0 : pace;
    timer = setTimeout(() => {
      timer = null;
      if (stopped) return;
      const action = chooseAction(world, "B", mode.level);
      if (action) {
        try {
          applyAction(world, "B", action);
        } catch (err) {
          // A bot move the engine refuses is a bot bug: log it and end its turn or pass so the game goes on.
          console.warn("bot move refused", action, err);
          const fallback = legalActions(world, "B").find((x) => x.type === "pass" || x.type === "endTurn" || x.type === "skipSummon");
          if (fallback) applyAction(world, "B", fallback);
        }
      }
      changed();
      autoPass();
      runBot();
    }, delay);
  };

  /**
   * When the person's only legal move is to pass on an open chain (no Quick card to answer with), pass for them after a
   * short pause, so they do not click "pass" on every link they cannot answer.
   */
  const autoPass = (): void => {
    if (stopped || world.state.winner || world.state.chain.length === 0) return;
    const side = controlled();
    if (!side || (mode.kind === "bot" && side !== "A")) return;
    const legal = legalActions(world, side);
    if (legal.length !== 1 || legal[0]?.type !== "pass") return;
    setTimeout(() => {
      if (stopped || controlled() !== side || world.state.chain.length === 0) return;
      const now = legalActions(world, side);
      if (now.length === 1 && now[0]?.type === "pass") match.act(now[0]);
    }, 500);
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
        applyAction(world, side, action);
      } catch (err) {
        if (err instanceof RuleError) return err.message;
        throw err;
      }
      changed();
      autoPass();
      runBot();
      return null;
    },
    onChange: (fn) => listeners.push(fn),
    stop: () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
  // Handle for debugging in the browser console (`__match.legal()`).
  (globalThis as Record<string, unknown>).__match = match;
  // The bot may have to act first (its summon, or B opening the round).
  setTimeout(runBot, 0);
  return match;
};
