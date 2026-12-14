import type { IncomingMessage, ServerResponse } from 'node:http';
import { isGuestToken, isCardBack, type CardBack, type DecksResponse } from '@starci-league/shared/src/online.ts';
import { healthHandler, type Probe } from './health.ts';
import type { PlayerStore } from './store.ts';
import { readAvatar } from './avatar.ts';

/** The web build is served from another origin than the API: the decks route answers any origin (no cookies, a bearer token). */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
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
 * decks on first sight. GET /decks/back reads the current style. PUT /decks/back?id=b selects one.
 */
export const apiHandler = (probes: Probe[], memory: string[], store: PlayerStore) => {
  const health = healthHandler(probes, memory);
  return (request: IncomingMessage, response: ServerResponse): void => {
    const path = (request.url ?? '/').split('?')[0];
    const back = path === '/decks/back';
    const avatar = path === '/profile/avatar';
    if (!back && !avatar && path !== '/decks') return health(request, response);
    if (request.method === 'OPTIONS') {
      response.writeHead(204, CORS).end();
      return;
    }
    if (request.method !== 'GET' && !((back || avatar) && request.method === 'PUT')) return json(response, 405, { error: 'method not allowed' });
    const token = bearerToken(request);
    if (!token) return json(response, 401, { error: 'Thiếu mã khách (Authorization: Bearer <token>)' });
    if (avatar) {
      const write = request.method === 'PUT';
      void (async () => {
        const value = write ? await readAvatar(request) : undefined;
        if (value === null) {
          request.resume();
          return json(response, 400, { error: 'Ảnh đại diện không hợp lệ' });
        }
        const player = await store.playerFor(token, undefined, value);
        json(response, 200, { avatar: player.avatar });
      })().catch(() => json(response, 500, { error: 'Không thể truy cập hồ sơ' }));
      return;
    }
    let selected: CardBack | undefined;
    if (request.method === 'PUT') {
      const ids = new URLSearchParams(request.url?.split('?')[1]).getAll('id');
      if (ids.length !== 1 || !isCardBack(ids[0])) return json(response, 400, { error: 'Mặt úp không hợp lệ' });
      selected = ids[0];
    }
    store.playerFor(token, selected).then(
      (player) => json(response, 200, back ? { cardBack: player.cardBack } : { name: player.name, decks: player.decks, cardBack: player.cardBack } satisfies DecksResponse),
      (error: unknown) => {
        console.error('decks: lookup failed', error instanceof Error ? error.message : error);
        json(response, 500, { error: 'Không tải được bộ bài' });
      },
    );
  };
};
