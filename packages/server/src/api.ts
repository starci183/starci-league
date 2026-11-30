import type { IncomingMessage, ServerResponse } from 'node:http';
import { isGuestToken, type DecksResponse } from '@starci-league/shared/src/online.ts';
import { healthHandler, type Probe } from './health.ts';
import type { PlayerStore } from './store.ts';

/** The web build is served from another origin than the API: the decks route answers any origin (no cookies, a bearer token). */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'Authorization, Content-Type',
  'access-control-max-age': '86400',
};

const json = (response: ServerResponse, status: number, body: unknown): void => {
  response.writeHead(status, { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body));
};

/** The guest token of a request: `Authorization: Bearer <token>` (never a query string, so it stays out of access logs). */
export const bearerToken = (request: IncomingMessage): string | null => {
  const header = request.headers.authorization ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match && isGuestToken(match[1]) ? (match[1] as string) : null;
};

/**
 * The HTTP side of the server, beside Colyseus (which takes `/matchmake/*` first): `GET /health`, and `GET /decks` with a
 * guest token, which answers the player's name and decks (`DecksResponse`) and creates the player with its 10 starter
 * decks on first sight. Every other path is 404.
 */
export const apiHandler = (probes: Probe[], memory: string[], store: PlayerStore) => {
  const health = healthHandler(probes, memory);
  return (request: IncomingMessage, response: ServerResponse): void => {
    const path = (request.url ?? '/').split('?')[0];
    if (path !== '/decks') return health(request, response);
    if (request.method === 'OPTIONS') {
      response.writeHead(204, CORS).end();
      return;
    }
    if (request.method !== 'GET') return json(response, 405, { error: 'method not allowed' });
    const token = bearerToken(request);
    if (!token) return json(response, 401, { error: 'Thiếu mã khách (Authorization: Bearer <token>)' });
    store.playerFor(token).then(
      (player) => json(response, 200, { name: player.name, decks: player.decks } satisfies DecksResponse),
      (error: unknown) => {
        console.error('decks: lookup failed', error instanceof Error ? error.message : error);
        json(response, 500, { error: 'Không tải được bộ bài' });
      },
    );
  };
};
