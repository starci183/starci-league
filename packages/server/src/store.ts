import { createHash } from 'node:crypto';
import type pg from 'pg';
import { STARTER_DECKS } from '@starci-league/shared/src/content/starter-decks.ts';
import type { DeckCard } from '@starci-league/shared/src/engine/deck.ts';
import { DEFAULT_AVATAR, DEFAULT_BACK, type CardBack, type DeckSummary } from '@starci-league/shared/src/online.ts';

/** A guest player and its decks. */
export type PlayerRecord = { id: string; name: string; cardBack: CardBack; avatar: string; decks: DeckSummary[] };

/** Where players and their decks live: Postgres in production, memory without DATABASE_URL (local dev, tests). */
export type PlayerStore = {
  /** The player of a guest token, created with its 10 starter decks the first time the token is seen. */
  playerFor: (token: string, selectBack?: CardBack, avatar?: string) => Promise<PlayerRecord>;
};

/** The hash a token is stored under: the token itself never reaches the database. */
export const tokenHash = (token: string): string => createHash('sha256').update(token).digest('hex');

/** A guest's display name, stable for its token: "Khách" and four letters of the hash. */
export const guestName = (hash: string): string => `Khách ${hash.slice(0, 4).toUpperCase()}`;

/** The 10 starter decks as a new player's own decks (ids are the starter ids in memory). */
const starterCopies = (): DeckSummary[] => STARTER_DECKS.map((d) => ({ id: d.id, name: d.name, theme: d.theme, cards: d.cards.map((c) => ({ ...c })) }));

/** Players kept in memory for the life of the process. */
export const memoryStore = (): PlayerStore => {
  const players = new Map<string, PlayerRecord>();
  return {
    playerFor: async (token, selectBack, avatar) => {
      const hash = tokenHash(token);
      let player = players.get(hash);
      if (!player) {
        player = { id: hash.slice(0, 32), name: guestName(hash), cardBack: DEFAULT_BACK, avatar: DEFAULT_AVATAR, decks: starterCopies() };
        players.set(hash, player);
      }
      if (selectBack) player.cardBack = selectBack;
      if (avatar) player.avatar = avatar;
      return player;
    },
  };
};

type DeckRow = { id: string; name: string; starter_id: string | null; cards: DeckCard[] };

/**
 * Players in Postgres (migrations 0001 and 0002). The upsert tells the one request that really inserted the row (`xmax = 0`),
 * and only that request seeds the starter decks, in the same transaction, so two first requests at once seed once.
 */
export const postgresStore = (pool: pg.Pool): PlayerStore => ({
  playerFor: async (token, selectBack, avatar) => {
    const hash = tokenHash(token);
    const client = await pool.connect();
    try {
      await client.query('begin');
      const upsert = await client.query<{ id: string; name: string; card_back: CardBack; avatar: string; inserted: boolean }>(
        `insert into players (name, token_hash, card_back, avatar) values ($1, $2, coalesce($3::text, $4), coalesce($5::text, $6))
         on conflict (token_hash) do update set card_back = coalesce($3::text, players.card_back), avatar = coalesce($5::text, players.avatar)
         returning id, name, card_back, avatar, (xmax = 0) as inserted`,
        [guestName(hash), hash, selectBack ?? null, DEFAULT_BACK, avatar ?? null, DEFAULT_AVATAR],
      );
      const row = upsert.rows[0];
      if (!row) throw new Error('store: player upsert returned no row');
      if (row.inserted) {
        for (const deck of STARTER_DECKS) {
          await client.query('insert into decks (player_id, name, starter_id, cards) values ($1, $2, $3, $4::jsonb)', [row.id, deck.name, deck.id, JSON.stringify(deck.cards)]);
        }
      }
      const decks = await client.query<DeckRow>('select id, name, starter_id, cards from decks where player_id = $1 order by created_at, id', [row.id]);
      await client.query('commit');
      // Starter decks in menu order, then the player's own decks in the order they were made.
      const order = (r: DeckRow): number => (r.starter_id === null ? STARTER_DECKS.length : STARTER_DECKS.findIndex((d) => d.id === r.starter_id));
      const list = [...decks.rows]
        .sort((a, b) => order(a) - order(b))
        .map((d): DeckSummary => {
          // A starter deck always plays its current cards: rows seeded before the owner's draw rule of 2026-12-02 still hold
          // basic attacks, which a deck may no longer contain.
          const starter = STARTER_DECKS.find((s) => s.id === d.starter_id);
          return { id: d.id, name: d.name, theme: starter?.theme ?? '', cards: starter ? starter.cards.map((c) => ({ ...c })) : d.cards };
        });
      return { id: row.id, name: row.name, decks: list, cardBack: row.card_back, avatar: row.avatar };
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  },
});
