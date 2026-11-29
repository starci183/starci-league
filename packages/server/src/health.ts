import type { IncomingMessage, ServerResponse } from 'node:http';

/** One dependency the health endpoint asks; `check` resolves when it answers. */
export type Probe = { name: string; check: () => Promise<unknown> };

export type Health = { ok: boolean; checks: Record<string, 'up' | 'down' | 'memory'> };

const within = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

/** Asks every probe at once; a store the server runs without (memory fallback) reports `memory` and stays healthy. */
export const readHealth = async (probes: Probe[], memory: string[], timeoutMs = 2000): Promise<Health> => {
  const checks: Health['checks'] = {};
  for (const name of memory) checks[name] = 'memory';
  const results = await Promise.allSettled(probes.map((probe) => within(probe.check(), timeoutMs)));
  probes.forEach((probe, index) => {
    checks[probe.name] = results[index]?.status === 'fulfilled' ? 'up' : 'down';
  });
  return { ok: Object.values(checks).every((state) => state !== 'down'), checks };
};

/** The HTTP handler beside the WebSocket: GET /health answers 200 when healthy, 503 otherwise; every other path 404. */
export const healthHandler =
  (probes: Probe[], memory: string[]) =>
  (request: IncomingMessage, response: ServerResponse): void => {
    const path = (request.url ?? '/').split('?')[0];
    if (request.method !== 'GET' || path !== '/health') {
      response.writeHead(404, { 'content-type': 'application/json' }).end('{"error":"not found"}');
      return;
    }
    void readHealth(probes, memory).then((health) => {
      response.writeHead(health.ok ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(health));
    });
  };
