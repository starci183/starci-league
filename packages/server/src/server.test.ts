import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig, readSetting } from './config.ts';
import { migrationFiles } from './db.ts';
import { readHealth } from './health.ts';

test('config: no store variables means memory for both', () => {
  assert.deepEqual(loadConfig({}), { port: 2667, databaseUrl: undefined, redisUrl: undefined });
});

test('config: a *_FILE setting is read from its file and trimmed', () => {
  const files: Record<string, string> = { '/run/secrets/db': 'postgres://u:p@db/league\n' };
  const config = loadConfig({ PORT: '8080', DATABASE_URL_FILE: '/run/secrets/db', REDIS_URL: 'redis://redis:6379' }, (path) => files[path] ?? '');
  assert.deepEqual(config, { port: 8080, databaseUrl: 'postgres://u:p@db/league', redisUrl: 'redis://redis:6379' });
});

test('config: a value and its file together are refused', () => {
  assert.throws(() => readSetting({ REDIS_URL: 'a', REDIS_URL_FILE: 'b' }, 'REDIS_URL'), /not both/);
});

test('config: a bad port is refused', () => {
  assert.throws(() => loadConfig({ PORT: 'x' }), /not a port/);
});

test('migrations: the first one creates players and decks and they apply in name order', () => {
  const files = migrationFiles();
  assert.equal(files[0], '0001_players_decks.sql');
  assert.equal(files[1], '0002_player_tokens.sql');
  assert.deepEqual(files, [...files].sort());
});

test('health: memory stores stay healthy, a failing probe is down', async () => {
  const healthy = await readHealth([{ name: 'database', check: async () => 1 }], ['redis']);
  assert.deepEqual(healthy, { ok: true, checks: { redis: 'memory', database: 'up' } });
  const sick = await readHealth([{ name: 'redis', check: async () => Promise.reject(new Error('no')) }], []);
  assert.deepEqual(sick, { ok: false, checks: { redis: 'down' } });
});
