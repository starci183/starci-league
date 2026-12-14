import { createServer } from 'node:http';
import { LocalDriver, LocalPresence, Server, type Presence } from '@colyseus/core';
import { RedisDriver } from '@colyseus/redis-driver';
import { RedisPresence } from '@colyseus/redis-presence';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { loadConfig } from './config.ts';
import { createPool, migrate, waitForDatabase } from './db.ts';
import { apiHandler } from './api.ts';
import type { Probe } from './health.ts';
import { MatchRoom } from './match-room.ts';
import { memoryStore, postgresStore } from './store.ts';

// Boot order: configuration, then the database migrated, then the listeners. Without DATABASE_URL or REDIS_URL the
// server keeps that store in memory, so `npm run dev:server` runs with nothing else on the machine.
const config = loadConfig();
const probes: Probe[] = [];
const memory: string[] = [];

const pool = config.databaseUrl === undefined ? undefined : createPool(config.databaseUrl);
if (pool === undefined) memory.push('database');
else {
  await waitForDatabase(pool);
  const applied = await migrate(pool);
  console.log(`starci-league server: migrations ${applied.length === 0 ? 'up to date' : `applied ${applied.join(', ')}`}`);
  probes.push({ name: 'database', check: () => pool.query('select 1') });
}

const presence: Presence = config.redisUrl === undefined ? new LocalPresence() : new RedisPresence(config.redisUrl);
if (config.redisUrl === undefined) memory.push('redis');
else probes.push({ name: 'redis', check: () => presence.exists('league:health') });

// Players and decks: Postgres when configured, else memory (guests and their starter decks live until the process ends).
MatchRoom.store = pool === undefined ? memoryStore() : postgresStore(pool);
const http = createServer(apiHandler(probes, memory, MatchRoom.store));
const server = new Server({
  transport: new WebSocketTransport({ server: http }),
  presence,
  driver: config.redisUrl === undefined ? new LocalDriver() : new RedisDriver(config.redisUrl),
});
server.define('match', MatchRoom);
server.onShutdown(async () => {
  await pool?.end();
});
await server.listen(config.port, process.env.STARCI_LOOPBACK === '1' ? '127.0.0.1' : undefined);
console.log(`starci-league server on ws://localhost:${config.port} (database ${pool ? 'postgres' : 'memory'}, presence ${config.redisUrl ? 'redis' : 'memory'})`);
