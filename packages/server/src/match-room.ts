import { Room, type Client } from '@colyseus/core';
import { Schema, type } from '@colyseus/schema';
import { allPlugins } from '@starci-league/shared/src/content/index.ts';
import { createGame, createHost, loadPlugin, otherSide, RuleError, type GameState, type PluginHost, type Side, type World } from '@starci-league/shared/src/engine/index.ts';
import { applyAction, canAct, chooseAction, type Action, type BotLevel } from '@starci-league/shared/src/bot/index.ts';

/** The public part of a match, synced by Colyseus; the full game travels as each player's own view (`view` message). */
export class MatchState extends Schema {
  @type('number') round = 0;
  @type('string') turn = 'A';
  @type('string') phase = 'waiting';
  @type('string') winner = '';
}

/** Options a client may pass when it creates or joins a match. */
export type MatchOptions = { vsBot?: BotLevel; roster?: string[] };

/** What one side may see: its own hand and the board; the enemy's hand, deck and hidden summon become counts. */
export const viewFor = (state: GameState, side: Side): unknown => {
  const foe = otherSide(side);
  const enemy = state.players[foe];
  return {
    ...state,
    players: {
      [side]: { ...state.players[side], deck: state.players[side].deck.length },
      [foe]: { ...enemy, hand: enemy.hand.length, deck: enemy.deck.length, pendingSummon: enemy.pendingSummon === undefined ? undefined : 'hidden' },
    },
  };
};

const BOT_PACE_MS = 600;

const contentHost = (): PluginHost => {
  const host = createHost();
  for (const plugin of allPlugins) loadPlugin(host, plugin);
  return host;
};

/** Five different random heroes, or the client's roster when it names five valid ones. */
const rosterFrom = (host: PluginHost, wanted: string[] | undefined, avoid: string[]): string[] => {
  if (wanted && wanted.length === 5 && new Set(wanted).size === 5 && wanted.every((id) => host.heroes.has(id))) return wanted;
  const pool = [...host.heroes.keys()].filter((id) => !avoid.includes(id));
  const out: string[] = [];
  while (out.length < 5 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0] as string);
  return out;
};

/**
 * One 1v1 match. The server runs the shared engine and decides every rule; clients send `action` messages (the shared
 * `Action` shape) and receive `view` (their side's view of the state) and `error` (a refused action, in Vietnamese).
 * With `vsBot` the room takes one player and the shared bot plays side B.
 */
export class MatchRoom extends Room<MatchState> {
  maxClients = 2;
  private world: World | null = null;
  private sides = new Map<string, Side>();
  private rosters: Partial<Record<Side, string[]>> = {};
  private bot: BotLevel | null = null;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private host = contentHost();

  onCreate = (options: MatchOptions): void => {
    this.setState(new MatchState());
    this.bot = options.vsBot ?? null;
    if (this.bot) this.maxClients = 1;
    this.onMessage('action', (client, action: Action) => this.act(client, action));
  };

  onJoin = (client: Client, options: MatchOptions): void => {
    const side: Side = [...this.sides.values()].includes('A') ? 'B' : 'A';
    this.sides.set(client.sessionId, side);
    this.rosters[side] = rosterFrom(this.host, options.roster, this.rosters[otherSide(side)] ?? []);
    client.send('seat', { side });
    if (this.bot) this.rosters.B = rosterFrom(this.host, undefined, this.rosters.A ?? []);
    if (this.rosters.A && this.rosters.B) this.begin();
  };

  onLeave = (client: Client): void => {
    this.sides.delete(client.sessionId);
  };

  onDispose = (): void => {
    if (this.botTimer) clearTimeout(this.botTimer);
  };

  private begin = (): void => {
    this.world = createGame(this.host, { seed: Math.floor(Math.random() * 2 ** 31), rosters: { A: this.rosters.A as string[], B: this.rosters.B as string[] } });
    this.publish();
  };

  private act = (client: Client, action: Action): void => {
    const side = this.sides.get(client.sessionId);
    if (!this.world || !side) return;
    try {
      applyAction(this.world, side, action);
    } catch (err) {
      if (err instanceof RuleError) client.send('error', { message: err.message });
      else throw err;
      return;
    }
    this.publish();
  };

  /** Sends every player its view, mirrors the public counters, and lets the bot move when it may. */
  private publish = (): void => {
    const world = this.world;
    if (!world) return;
    const { state } = world;
    this.state.round = state.round;
    this.state.turn = state.turn;
    this.state.phase = state.phase;
    this.state.winner = state.winner ?? '';
    for (const client of this.clients) {
      const side = this.sides.get(client.sessionId);
      if (side) client.send('view', viewFor(state, side));
    }
    if (this.bot && !state.winner && !this.botTimer && canAct(world, 'B')) {
      this.botTimer = setTimeout(() => {
        this.botTimer = null;
        const action = chooseAction(world, 'B', this.bot as BotLevel);
        if (action) applyAction(world, 'B', action);
        this.publish();
      }, state.phase === 'summon' ? 0 : BOT_PACE_MS);
    }
  };
}
