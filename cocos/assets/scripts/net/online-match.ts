// Online play against the Colyseus server (packages/server; protocol in shared/online.ts). The server runs the draft and the
// engine; this client only shows what the server sends and sends the person's intents. `joinOnline` seats the guest in a
// match (matchmaking, or a room against the server's bot) and returns a session that buffers every message, so the screens
// can attach in turn: the waiting screen (seat), the draft screen (`RemoteDraft`), then the match screen, which gets a
// `LocalMatch`-shaped adapter (`session.match`) fed by the server's views, legal actions and engine events.
import type * as ColyseusModule from "colyseus.js";
import type { Room } from "colyseus.js";
import type { Action, BotLevel } from "../shared/bot/index";
import type { Draft } from "../shared/draft";
import { otherSide, type Card, type GameState, type Side, type World } from "../shared/engine/index";
import type { ChangeMessage, DecksResponse, DraftMessage, ErrorMessage, GameView, JoinOptions, PlayerView, SeatMessage, StartMessage, ViewMessage } from "../shared/online";
import type { RemoteDraft } from "../screens/draft";
import { guestToken } from "./identity";
import { contentHost, type Change, type LocalMatch } from "./local-match";
import { serverUrl } from "./server-url";

/**
 * The Colyseus client library: vendor/colyseus.js, the library's Cocos Creator bundle (copied by scripts/sync-cocos.mjs from
 * cocos/node_modules/colyseus.js), runs as a plugin script before the game scripts and sets the global `Colyseus`.
 */
const colyseus = (): typeof ColyseusModule => {
  const lib = (globalThis as unknown as { Colyseus?: typeof ColyseusModule }).Colyseus;
  if (!lib) throw new Error("Thiếu thư viện Colyseus (vendor/colyseus.js)");
  return lib;
};

/** The server's HTTP origin (the same host as its WebSocket). */
export const serverHttpUrl = (): string => serverUrl().replace(/^ws/, "http");

/** The guest's name and decks (`GET /decks`); the server seeds the 10 starter decks the first time it sees the token. */
export const fetchDecks = async (): Promise<DecksResponse> => {
  const res = await fetch(`${serverHttpUrl()}/decks`, { headers: { authorization: `Bearer ${guestToken()}` } });
  if (!res.ok) throw new Error(`Máy chủ trả lỗi ${res.status}`);
  return (await res.json()) as DecksResponse;
};

/** Placeholder cards for what a view only counts (the foe's hand, both decks): the screen draws backs and counts. */
const placeholders = (n: number, tag: string): Card[] => Array.from({ length: n }, (_, i): Card => ({ cid: `${tag}-${i}`, kind: "attack" }));

/** A side's view as an engine `Player`, so the match screen reads it like a local game. */
const playerOf = (p: PlayerView, side: Side): GameState["players"][Side] => ({
  ...p,
  hand: Array.isArray(p.hand) ? p.hand : placeholders(p.hand, `hidden-${side}`),
  deck: placeholders(p.deck, `deck-${side}`),
  pendingSummon: p.pendingSummon === "hidden" ? null : p.pendingSummon,
});

/** A server view as a `GameState` for the screen (never fed to the engine: the client runs no rule online). */
export const stateOf = (view: GameView): GameState => ({ ...view, players: { A: playerOf(view.players.A, "A"), B: playerOf(view.players.B, "B") } });

/** One joined online match, from the seat to the end of the game. */
export type OnlineSession = {
  room: Room;
  /** Called once both seats are taken (at once against the bot), with this client's side and both names. */
  onSeat: (fn: (seat: SeatMessage) => void) => void;
  /** The draft as the server shows it to this side; ready once `onSeat` fired and the first view came. */
  draft: RemoteDraft;
  /** Called when the first draft view arrived (the draft screen can be built). */
  onDraft: (fn: () => void) => void;
  /** Called when the game starts (after the last pick). */
  onStart: (fn: (start: StartMessage) => void) => void;
  /** Called when the match ends before the game started (the other player left) or the connection was lost. */
  onEnd: (fn: (message: string) => void) => void;
  /** The match screen's adapter for the started game. */
  match: (start: StartMessage) => LocalMatch;
  leave: () => void;
};

/** A listener list that remembers its last value, so a late listener still hears it. */
const latch = <T>() => {
  let value: { v: T } | null = null;
  const fns: ((v: T) => void)[] = [];
  return {
    on: (fn: (v: T) => void): void => {
      fns.push(fn);
      if (value) fn(value.v);
    },
    fire: (v: T): void => {
      value = { v };
      for (const fn of [...fns]) fn(v);
    },
    get: (): T | null => (value ? value.v : null),
  };
};

/**
 * Joins an online match with one of the guest's decks: `joinOrCreate` against another person (matchmaking), `create`
 * against the server's bot. Rejects when the server is unreachable or refuses the join.
 */
export const joinOnline = async (deckId: string, vsBot: BotLevel | null): Promise<OnlineSession> => {
  const client = new (colyseus().Client)(serverUrl());
  const options: JoinOptions = { token: guestToken(), deckId, ...(vsBot ? { vsBot } : {}) };
  const room = vsBot ? await client.create("match", options) : await client.joinOrCreate("match", options);

  const seat = latch<SeatMessage>();
  const draftReady = latch<true>();
  const start = latch<StartMessage>();
  const end = latch<string>();
  let draft: Draft | null = null;
  const draftFns: (() => void)[] = [];
  /** Game messages until the match screen attaches, then handed straight to it. */
  const inbox: ({ kind: "change"; m: ChangeMessage } | { kind: "view"; m: ViewMessage } | { kind: "error"; m: ErrorMessage })[] = [];
  let sink: ((item: (typeof inbox)[number]) => void) | null = null;
  const deliver = (item: (typeof inbox)[number]): void => (sink ? sink(item) : void inbox.push(item));
  let left = false;

  room.onMessage("seat", (m: SeatMessage) => seat.fire(m));
  room.onMessage("draft", (m: DraftMessage) => {
    draft = m.draft;
    if (!draftReady.get()) draftReady.fire(true);
    for (const fn of [...draftFns]) fn();
  });
  room.onMessage("start", (m: StartMessage) => start.fire(m));
  room.onMessage("change", (m: ChangeMessage) => deliver({ kind: "change", m }));
  room.onMessage("view", (m: ViewMessage) => deliver({ kind: "view", m }));
  room.onMessage("error", (m: ErrorMessage) => {
    // Before the game the only error that ends the match is the other player leaving; a refused pick is just logged.
    if (!start.get()) {
      if (m.message === "Đối thủ đã rời trận") end.fire(m.message);
      else console.warn("[online] refused:", m.message);
      return;
    }
    deliver({ kind: "error", m });
  });
  room.onLeave((code) => {
    if (!left) end.fire(code === 1000 ? "Trận đã kết thúc" : "Mất kết nối với máy chủ");
  });

  const leave = (): void => {
    if (left) return;
    left = true;
    void room.leave(true).catch(() => undefined);
  };

  const match = (first: StartMessage): LocalMatch => {
    const me = (seat.get() as SeatMessage).side;
    const names = (seat.get() as SeatMessage).names;
    const world: World = { host: contentHost(), state: stateOf(first.view) };
    let legal: Action[] = first.legal;
    /** An action was sent and its answer has not come yet: the person may not act meanwhile. */
    let waiting = false;
    let stopped = false;
    const listeners: ((change: Change) => void)[] = [];
    let busy: Promise<void> = Promise.resolve();
    /** Server messages are played one after another, each once the screen finished playing the one before. */
    let queue: Promise<void> = Promise.resolve();

    const notify = (change: Change): void => listeners.forEach((fn) => fn(change));
    /** A change with no action (a forfeit view, a refused move): the screen redraws the state as it is. */
    const redraw = (before: GameState): void => notify({ side: me, action: { type: "pass" }, before, events: [] });

    const handle = (item: (typeof inbox)[number]): void => {
      if (stopped) return;
      if (item.kind === "change") {
        const before = stateOf(item.m.before);
        world.state = stateOf(item.m.view);
        legal = item.m.legal;
        waiting = false;
        notify({ side: item.m.side, action: item.m.action, before, events: item.m.events });
        autoPass();
      } else if (item.kind === "view") {
        const before = world.state;
        world.state = stateOf(item.m.view);
        legal = item.m.legal;
        waiting = false;
        redraw(before);
      } else {
        console.warn("[online] refused:", item.m.message);
        waiting = false;
        redraw(world.state);
      }
    };
    sink = (item) => {
      queue = queue
        .then(() => busy)
        .then(() => handle(item))
        .catch((err) => console.warn("[online] message failed", err));
    };

    const controlled = (): Side | null => (!stopped && !waiting && !world.state.winner && legal.length > 0 ? me : null);

    /** When the only legal move is to pass on an open chain (nothing to answer with), pass after a short pause. */
    const autoPass = (): void => {
      if (world.state.chain.length === 0 || legal.length !== 1 || legal[0]?.type !== "pass") return;
      setTimeout(() => {
        void busy.then(() => {
          if (controlled() === me && world.state.chain.length > 0 && legal.length === 1 && legal[0]?.type === "pass") adapter.act({ type: "pass" });
        });
      }, 350);
    };

    const adapter: LocalMatch = {
      world,
      mode: { kind: "online", me, foe: names[otherSide(me)], vsBot: (seat.get() as SeatMessage).vsBot },
      controlled,
      legal: () => (controlled() ? legal : []),
      act: (action) => {
        if (!controlled()) return "Chưa tới lượt của bạn";
        waiting = true;
        room.send("action", action);
        return null;
      },
      onChange: (fn) => listeners.push(fn),
      hold: (p) => {
        busy = busy.then(() => p).catch(() => undefined);
      },
      stop: () => {
        stopped = true;
        leave();
      },
    };
    for (const item of inbox.splice(0)) sink(item);
    // Handle for debugging and the end-to-end test in the browser console (`__match.legal()`, `__match.act(...)`).
    (globalThis as Record<string, unknown>).__match = adapter;
    return adapter;
  };

  return {
    room,
    onSeat: seat.on,
    draft: {
      get me() {
        return (seat.get() as SeatMessage).side;
      },
      current: () => draft as Draft,
      choose: (heroId) => room.send("pick", { heroId }),
      onUpdate: (fn) => void draftFns.push(fn),
    },
    onDraft: (fn) => draftReady.on(() => fn()),
    onStart: start.on,
    onEnd: end.on,
    match,
    leave,
  };
};
