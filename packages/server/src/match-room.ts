import { Room, ServerError, type Client } from '@colyseus/core';
import { defineTypes, Schema } from '@colyseus/schema';
import { allPlugins } from '@starci-league/shared/src/content/index.ts';
import { createHost, loadPlugin, validateDeck, type Side } from '@starci-league/shared/src/engine/index.ts';
import type { BotLevel } from '@starci-league/shared/src/bot/index.ts';
import { isGuestToken, type CardBack, type DeckSummary, type JoinOptions } from '@starci-league/shared/src/online.ts';
import { createMatchFlow, type MatchFlow } from './match-flow.ts';
import { memoryStore, type PlayerStore } from './store.ts';

export { viewFor } from '@starci-league/shared/src/online.ts';

/**
 * The public part of a match, synced by Colyseus; the game itself travels as each player's own messages (see online.ts).
 * Fields are declared with `defineTypes` and set in the constructor (no decorators, no class fields), so the class works
 * the same under any TypeScript settings: tests run from the repository root, the server from its own folder.
 */
export class MatchState extends Schema {
  declare round: number;
  declare turn: string;
  declare phase: string;
  declare winner: string;
  constructor() {
    super();
    this.round = 0;
    this.turn = 'A';
    this.phase = 'waiting';
    this.winner = '';
  }
}
defineTypes(MatchState, { round: 'number', turn: 'string', phase: 'string', winner: 'string' });

/** What `onAuth` hands to `onJoin`: the player's name and the deck it plays. */
type Seated = { name: string; cardBack: CardBack; deck: DeckSummary };

const BOT_LEVELS: readonly BotLevel[] = ['easy', 'normal', 'hard'];

/** A host for checking decks (no events recorded). */
const deckHost = createHost();
for (const plugin of allPlugins) loadPlugin(deckHost, plugin);

/**
 * One 1v1 match (protocol in packages/shared/src/online.ts). A client joins with its guest token and the id of one of its
 * decks; the room seats it, runs the ban and pick with both players, then the game with each player's deck. With
 * `vsBot` the room takes one player and the shared bot drafts, picks a random starter deck and plays side B. The match
 * logic lives in `match-flow.ts`; this class only maps Colyseus clients to sides.
 */
export class MatchRoom extends Room<MatchState> {
  /** The players and decks of every room (set once at boot: Postgres, or memory without DATABASE_URL). */
  static store: PlayerStore = memoryStore();

  maxClients = 2;
  private sides = new Map<string, Side>();
  private flow!: MatchFlow;

  onCreate(options: JoinOptions): void {
    this.setState(new MatchState());
    const bot = BOT_LEVELS.includes(options.vsBot as BotLevel) ? (options.vsBot as BotLevel) : null;
    if (bot) this.maxClients = 1;
    this.flow = createMatchFlow({
      bot,
      send: (side, type, payload) => {
        for (const client of this.clients) if (this.sides.get(client.sessionId) === side) client.send(type, payload);
        this.mirror();
      },
      onPhase: (phase) => {
        this.state.phase = phase;
        // A match that is under way takes nobody else; one that is over lets its players go.
        if (phase !== 'waiting') void this.lock();
      },
    });
    this.onMessage('pick', (client, message: { heroId?: unknown }) => {
      const side = this.sides.get(client.sessionId);
      if (side) this.flow.pick(side, message?.heroId);
    });
    this.onMessage('action', (client, action: unknown) => {
      const side = this.sides.get(client.sessionId);
      if (side) this.flow.act(side, action);
    });
  }

  /** Finds (or creates) the guest player of the token and the deck it asked for; a bad token or deck refuses the join. */
  async onAuth(_client: Client, options: JoinOptions): Promise<Seated> {
    if (!isGuestToken(options?.token)) throw new ServerError(400, 'Thiếu mã khách');
    const player = await MatchRoom.store.playerFor(options.token);
    const deck = player.decks.find((d) => d.id === options.deckId) ?? player.decks[0];
    if (!deck) throw new ServerError(400, 'Bạn chưa có bộ bài nào');
    const errors = validateDeck(deckHost, deck.cards);
    if (errors.length > 0) throw new ServerError(400, `Bộ bài ${deck.name} không hợp lệ: ${errors.join('; ')}`);
    return { name: player.name, deck, cardBack: player.cardBack };
  }

  onJoin(client: Client, _options: JoinOptions, auth: Seated): void {
    const side = this.flow.freeSide();
    if (!side) throw new ServerError(409, 'Trận đã đủ người');
    this.sides.set(client.sessionId, side);
    this.flow.seat(side, auth.name, auth.deck, auth.cardBack);
  }

  onLeave(client: Client): void {
    const side = this.sides.get(client.sessionId);
    this.sides.delete(client.sessionId);
    if (side) this.flow.leave(side);
  }

  /** Mirrors the public counters of the game in the synced state. */
  private mirror(): void {
    const state = this.flow.world()?.state;
    if (!state) return;
    this.state.round = state.round;
    this.state.turn = state.turn;
    this.state.winner = state.winner ?? '';
  }
}
