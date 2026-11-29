import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/** The folder of the SQL migrations, applied in file-name order (`0001_*.sql`, `0002_*.sql`, ...). */
export const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

/** Any number fixed for this app, so two servers booting at once take turns on the migrations. */
const MIGRATION_LOCK = 26670001;

/** The migration files of a folder, in the order they apply. */
export const migrationFiles = (dir: string = MIGRATIONS_DIR): string[] =>
  readdirSync(dir)
    .filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name))
    .sort();

export const createPool = (url: string): pg.Pool => new pg.Pool({ connectionString: url, max: 10 });

/**
 * Waits until the database answers, so a server that starts beside its database (the first deploy of a stack, a node
 * restart) migrates once it is up instead of crashing; after `attempts` the last error is thrown.
 */
export const waitForDatabase = async (pool: pg.Pool, attempts = 30, delayMs = 2000): Promise<void> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await pool.query('select 1');
      return;
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.log(`starci-league server: database not ready (${error instanceof Error ? error.message : String(error)}), retry ${attempt}/${attempts - 1}`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
};

/**
 * Applies every migration the database has not recorded, each in its own transaction with its ledger row, under an
 * advisory lock. Returns the names it applied.
 */
export const migrate = async (pool: pg.Pool, dir: string = MIGRATIONS_DIR): Promise<string[]> => {
  const client = await pool.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await client.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
    const done = new Set((await client.query<{ name: string }>('select name from schema_migrations')).rows.map((row) => row.name));
    const applied: string[] = [];
    for (const name of migrationFiles(dir)) {
      if (done.has(name)) continue;
      await client.query('begin');
      try {
        await client.query(readFileSync(join(dir, name), 'utf8'));
        await client.query('insert into schema_migrations (name) values ($1)', [name]);
        await client.query('commit');
      } catch (error) {
        await client.query('rollback');
        throw new Error(`migrate: ${name} failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      applied.push(name);
    }
    return applied;
  } finally {
    await client.query('select pg_advisory_unlock($1)', [MIGRATION_LOCK]).catch(() => undefined);
    client.release();
  }
};
