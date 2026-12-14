import { allPlugins } from '@starci-league/shared/src/content/index.ts';
import { STARTER_DECKS } from '@starci-league/shared/src/content/starter-decks.ts';
import { createDraft, draftBotChoice, draftChoose, draftDone, draftTurn, draftViewFor, type Draft } from '@starci-league/shared/src/draft.ts';
import { createGame, otherSide, RuleError, RULES, type GameState, type Side, type World } from '@starci-league/shared/src/engine/index.ts';
import { applyAction, canAct, chooseAction, legalActions, type Action, type BotLevel } from '@starci-league/shared/src/bot/index.ts';
import { BOT_BACK, DEFAULT_BACK, type CardBack, hiddenFor, recordingHost, redactAction, viewFor, type ChangeMessage, type DeckSummary, type DraftMessage, type ErrorMessage, type SeatMessage, type StartMessage, type ViewMessage } from '@starci-league/shared/src/online.ts';

/** Where a match stands: waiting for its second player, drafting, playing, or over. */
export type FlowPhase = 'waiting' | 'draft' | 'game' | 'over';

/** One seat of a match: the player's name and chosen deck, or the bot. */
export type Seat = { name: string; deck: DeckSummary; cardBack: CardBack; bot: boolean };

/** Every message the flow sends, by type (see shared/online.ts). */
export type Outgoing = { seat: SeatMessage; draft: DraftMessage; start: StartMessage; change: ChangeMessage; view: ViewMessage; error: ErrorMessage };

/** Sends one message to the player of a side (the room maps sides to clients). */
export type Send = <K extends keyof Outgoing>(side: Side, type: K, payload: Outgoing[K]) => void;

export type FlowOptions = {
  send: Send;
  /** The bot plays side B at this level; null for a match between two people. */
  bot: BotLevel | null;
  /** Runs `fn` after `ms` (setTimeout by default; tests queue the calls and run them by hand). */
  schedule?: (fn: () => void, ms: number) => void;
  /** 0 ≤ x < 1, for the seed, the bot's deck and draft, and the decoys of the face-down picks. */
  random?: () => number;
  /** Told whenever the phase changes (the room mirrors it in its public state). */
  onPhase?: (phase: FlowPhase) => void;
};

/** Pause before each bot draft step and each bot move, so a person can follow them. */
export const BOT_DRAFT_MS = 700;
export const BOT_PACE_MS = 900;

/** A content host shared by every match of the process; `record` gives the engine events of one action. */
const shared = recordingHost(allPlugins);

const HERO_POOL = [...shared.host.heroes.keys()].sort();
const roleOf = (heroId: string): string | undefined => shared.host.heroes.get(heroId)?.role;

/** Whether a client's message has the shape of an `Action` (the engine checks the rest and refuses with a RuleError). */
const looksLikeAction = (action: unknown): action is Action => typeof action === 'object' && action !== null && typeof (action as { type?: unknown }).type === 'string';

/**
 * One online match, free of Colyseus so it can be tested alone: seats, then the shared ban and pick (draft.ts) with both
 * players, then the shared engine with each player's deck. The server decides everything; each player gets only its own
 * side's views (`viewFor`, `draftViewFor`, `hiddenFor`), its legal actions, and the engine events of every action.
 */
export const createMatchFlow = (options: FlowOptions) => {
  const { send, bot } = options;
  const schedule = options.schedule ?? ((fn: () => void, ms: number) => void setTimeout(fn, ms));
  const random = options.random ?? Math.random;
  const seats: Partial<Record<Side, Seat>> = {};
  let phase: FlowPhase = 'waiting';
  let draft: Draft | null = null;
  let world: World | null = null;
  let botWaiting = false;

  const setPhase = (next: FlowPhase): void => {
    phase = next;
    options.onPhase?.(next);
  };
  const people = (): Side[] => (['A', 'B'] as const).filter((side) => seats[side] && !seats[side]?.bot);
  const fail = (side: Side, message: string): void => send(side, 'error', { message });
  const legalFor = (side: Side): Action[] => (world && canAct(world, side) ? legalActions(world, side) : []);

  // ---------------------------------------------------------------- seats

  /** Seats a player; with both seats taken (or the bot's), the draft starts. */
  const seat = (side: Side, name: string, deck: DeckSummary, cardBack: CardBack = DEFAULT_BACK): void => {
    if (phase !== 'waiting' || seats[side]) throw new Error(`flow: seat ${side} is not free`);
    seats[side] = { name, deck, cardBack, bot: false };
    if (bot && !seats.B) {
      const deck = STARTER_DECKS[Math.floor(random() * STARTER_DECKS.length)] ?? STARTER_DECKS[0];
      if (!deck) throw new Error('flow: no starter deck');
      seats.B = { name: 'Bot', cardBack: BOT_BACK, deck: { id: deck.id, name: deck.name, theme: deck.theme, cards: deck.cards }, bot: true };
    }
    if (!seats.A || !seats.B) return;
    const names = { A: seats.A.name, B: seats.B.name };
    const cardBacks = { A: seats.A.cardBack, B: seats.B.cardBack };
    for (const s of people()) send(s, 'seat', { side: s, names, cardBacks, vsBot: bot });
    startDraft();
  };

  /** The side a new player takes: A first, then B (null when the match is full). */
  const freeSide = (): Side | null => (!seats.A ? 'A' : !seats.B ? 'B' : null);

  // ---------------------------------------------------------------- draft

  const publishDraft = (): void => {
    if (!draft) return;
    for (const s of people()) send(s, 'draft', { draft: draftViewFor(draft, s) });
  };

  const startDraft = (): void => {
    draft = createDraft(HERO_POOL);
    setPhase('draft');
    publishDraft();
    botDraft();
  };

  const botDraft = (): void => {
    const turn = draft && draftTurn(draft);
    if (!draft || !turn || !seats[turn.side]?.bot) return;
    schedule(() => {
      if (phase !== 'draft' || !draft) return;
      pick(turn.side, draftBotChoice(draft, turn.side, roleOf, random));
    }, BOT_DRAFT_MS);
  };

  /** A player's ban or pick on its draft step. */
  const pick = (side: Side, heroId: unknown): void => {
    if (phase !== 'draft' || !draft) return fail(side, 'Không phải lúc cấm/chọn');
    try {
      draftChoose(draft, side, String(heroId), random);
    } catch (error) {
      return fail(side, error instanceof Error ? error.message : 'Không chọn được');
    }
    publishDraft();
    if (draftDone(draft)) startGame();
    else botDraft();
  };

  // ---------------------------------------------------------------- game

  const startGame = (): void => {
    if (!draft || !seats.A || !seats.B) return;
    world = createGame(shared.host, {
      seed: Math.floor(random() * 2 ** 31),
      rosters: { A: [...draft.picks.A], B: [...draft.picks.B] },
      deck: { A: seats.A.deck.cards, B: seats.B.deck.cards },
    });
    setPhase('game');
    for (const s of people()) send(s, 'start', { view: viewFor(world.state, s), legal: legalFor(s), hidden: hiddenFor(draft.hidden, s) });
    runBot();
  };

  /** Applies one action for a side and tells every player, with the events it caused. Returns the refusal, if any. */
  const apply = (side: Side, action: Action): string | null => {
    const w = world as World;
    const before: GameState = structuredClone(w.state);
    let events;
    try {
      events = shared.record(() => applyAction(w, side, action));
    } catch (error) {
      // A refused move must change nothing, whatever the engine did before it threw.
      w.state = before;
      if (error instanceof RuleError) return error.message;
      console.error('match: action failed', action, error);
      return 'Nước đi không hợp lệ';
    }
    for (const viewer of people()) {
      send(viewer, 'change', {
        side,
        action: redactAction(action, side, viewer),
        before: viewFor(before, viewer),
        events,
        view: viewFor(w.state, viewer),
        legal: legalFor(viewer),
      });
    }
    if (w.state.winner) setPhase('over');
    return null;
  };

  /** A player's move in the game. */
  const act = (side: Side, action: unknown): void => {
    if (phase !== 'game' || !world) return fail(side, 'Trận chưa bắt đầu');
    if (!looksLikeAction(action)) return fail(side, 'Nước đi không hợp lệ');
    if (!canAct(world, side)) return fail(side, 'Chưa tới lượt của bạn');
    const refused = apply(side, action);
    if (refused) return fail(side, refused);
    runBot();
  };

  /** Lets the bot move when it may, one move at a time at a human pace. */
  const runBot = (): void => {
    const w = world;
    if (!bot || !w || botWaiting || phase !== 'game' || !canAct(w, 'B')) return;
    botWaiting = true;
    schedule(() => {
      botWaiting = false;
      if (phase !== 'game' || world !== w || !canAct(w, 'B')) return;
      const action = chooseAction(w, 'B', bot);
      const refused = action ? apply('B', action) : 'Bot không có nước đi';
      if (refused) {
        // A bot move the engine refuses is a bot bug: pass, end the turn, skip the summon or the Standby so the game goes on.
        console.warn('match: bot move refused', action, refused);
        const fallback = legalActions(w, 'B').find(
          (x) => x.type === 'pass' || x.type === 'endTurn' || x.type === 'skipSummon' || x.type === 'endStandby',
        );
        if (fallback) apply('B', fallback);
      }
      runBot();
    }, w.state.phase === 'summon' ? 0 : w.state.chain.length ? RULES.chainAnswer.botMs : BOT_PACE_MS);
  };

  /**
   * A player left. Before the draft its seat frees up again; once the draft started the other player wins by forfeit
   * (during the draft there is no game yet: the other player is told and the match ends).
   */
  const leave = (side: Side): void => {
    if (phase === 'waiting') {
      delete seats[side];
      return;
    }
    if (phase === 'over') return;
    const other = otherSide(side);
    if (phase === 'draft') {
      setPhase('over');
      if (seats[other] && !seats[other]?.bot) fail(other, 'Đối thủ đã rời trận');
      return;
    }
    const w = world as World;
    w.state.winner = other;
    w.state.phase = 'over';
    w.state.log.push(`${side} rời trận: ${other} thắng`);
    setPhase('over');
    if (seats[other] && !seats[other]?.bot) send(other, 'view', { view: viewFor(w.state, other), legal: [] });
  };

  return {
    seat,
    freeSide,
    pick,
    act,
    leave,
    phase: (): FlowPhase => phase,
    world: (): World | null => world,
    draft: (): Draft | null => draft,
  };
};

export type MatchFlow = ReturnType<typeof createMatchFlow>;
