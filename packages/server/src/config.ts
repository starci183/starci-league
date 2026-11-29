import { readFileSync } from 'node:fs';

/** What the server reads from its environment. Without DATABASE_URL or REDIS_URL it runs on memory alone (local dev). */
export type ServerConfig = {
  port: number;
  databaseUrl: string | undefined;
  redisUrl: string | undefined;
};

type Env = Record<string, string | undefined>;

/**
 * One setting: `NAME`, or the file `NAME_FILE` points at (a Swarm secret mounted under /run/secrets), trimmed.
 * Both set is refused: two sources for one value hide which one runs.
 */
export const readSetting = (env: Env, name: string, readFile: (path: string) => string = (path) => readFileSync(path, 'utf8')): string | undefined => {
  const direct = env[name];
  const file = env[`${name}_FILE`];
  if (direct !== undefined && direct !== '' && file !== undefined && file !== '') throw new Error(`config: set ${name} or ${name}_FILE, not both`);
  if (file !== undefined && file !== '') return readFile(file).trim();
  return direct === '' ? undefined : direct;
};

/** Reads and validates the server configuration once, at boot. */
export const loadConfig = (env: Env = process.env, readFile?: (path: string) => string): ServerConfig => {
  const port = Number(env.PORT ?? 2667);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`config: PORT ${env.PORT ?? ''} is not a port`);
  return {
    port,
    databaseUrl: readSetting(env, 'DATABASE_URL', readFile),
    redisUrl: readSetting(env, 'REDIS_URL', readFile),
  };
};
