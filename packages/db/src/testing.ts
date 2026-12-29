import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { DbEnvSchema, parseEnv } from "@hsa/env";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb, type Db } from "./client.ts";

export interface TestDb {
  db: Db;
  /** Deletes the database. Call it in afterAll. */
  drop(): Promise<void>;
}

/**
 * Creates an empty, migrated database for one test file, on the server in DATABASE_URL. Tests
 * never touch the development data, and files that run in parallel do not see each other's.
 */
export async function createTestDb(): Promise<TestDb> {
  const { DATABASE_URL } = parseEnv(DbEnvSchema, process.env);
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = createDb(DATABASE_URL);
  // An identifier cannot be a query parameter; this one is generated above, so it is safe.
  await admin.$client.unsafe(`CREATE DATABASE ${name}`);

  const url = new URL(DATABASE_URL);
  url.pathname = name;
  const db = createDb(url.href);

  async function drop() {
    await db.$client.end();
    await admin.$client.unsafe(`DROP DATABASE ${name}`);
    await admin.$client.end();
  }

  try {
    await migrate(db, { migrationsFolder: resolve(import.meta.dirname, "../migrations") });
  } catch (error) {
    await drop();
    throw error;
  }
  return { db, drop };
}
