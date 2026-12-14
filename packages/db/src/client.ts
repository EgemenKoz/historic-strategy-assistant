import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

/**
 * Creates a Drizzle client for the given connection string. Pass the URL from `parseEnv(DbEnvSchema, ...)`;
 * taking it as a parameter keeps this module free of global config.
 * Close the pool with `await db.$client.end()` when a script is done.
 */
export function createDb(url: string) {
  return drizzle({ client: postgres(url), schema });
}

export type Db = ReturnType<typeof createDb>;
