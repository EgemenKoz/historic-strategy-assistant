/**
 * Applies pending migrations from ../migrations, in journal order, inside one transaction.
 * Used instead of `drizzle-kit migrate`, which exits without printing the cause on failure,
 * and so deploys need only drizzle-orm, not the drizzle-kit dev tool.
 *
 * Run with `pnpm db:migrate`. Any error is thrown, so Node prints it and exits with code 1.
 */
import { resolve } from "node:path";
import { DbEnvSchema, parseEnv } from "@hsa/env";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb } from "./client.ts";

const env = parseEnv(DbEnvSchema, process.env);
const db = createDb(env.DATABASE_URL);

try {
  await migrate(db, { migrationsFolder: resolve(import.meta.dirname, "../migrations") });
  console.log("Migrations applied.");
} finally {
  // Close the pool even on failure; otherwise open connections keep Node from exiting.
  await db.$client.end();
}
