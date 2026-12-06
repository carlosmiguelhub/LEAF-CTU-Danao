import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = join(__dirname, "..", "..", "supabase");

/**
 * What Supabase provides before our migrations run: its roles, the auth.users table, and the worst of its
 * default grants for us. Older projects hand every new table, sequence and function in public to the browser
 * roles: the migrations must take those back. Newer projects give the server role (service_role) no table
 * access at all: the migrations must grant what the server needs. tests/db/schema.test.ts checks both.
 */
const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

/**
 * A fresh in-memory Postgres with every migration and the seed applied, in order, the way
 * `supabase db reset` does it. No Docker, no Supabase project: this is how LEAF checks its schema
 * while Supabase is still a placeholder.
 */
export async function freshDb(opts: { seed?: boolean } = {}) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  const dir = join(root, "migrations");
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    try {
      await db.exec(readFileSync(join(dir, file), "utf8"));
    } catch (e) {
      throw new Error(`migration ${file} failed: ${(e as Error).message}`);
    }
  }
  if (opts.seed !== false) await db.exec(readFileSync(join(root, "seed.sql"), "utf8"));
  return db;
}

export type Db = Awaited<ReturnType<typeof freshDb>>;

/** First column of the first row. */
export async function one<T = unknown>(db: Db, sql: string, params: unknown[] = []): Promise<T> {
  const r = await db.query<Record<string, T>>(sql, params);
  const row = r.rows[0];
  if (!row) throw new Error(`no rows: ${sql}`);
  return Object.values(row)[0] as T;
}

/** Runs sql and returns the error message it raised (fails the test if it didn't raise). */
export async function raises(db: Db, sql: string, params: unknown[] = []): Promise<string> {
  try {
    await db.query(sql, params);
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error(`expected an error from: ${sql}`);
}
