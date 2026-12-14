import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DbEnvSchema, parseEnv } from "@hsa/env";
import { defineConfig } from "drizzle-kit";

// Load the repo root .env for local runs. In CI there is no file; variables come from the
// job, and loadEnvFile never overrides variables that are already set.
// Paths are relative to the working directory, as for `schema` and `out` below: drizzle-kit
// runs from packages/db and loads this file as CommonJS, where import.meta.dirname is undefined.
const envFile = resolve("../../.env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const env = parseEnv(DbEnvSchema, process.env);

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: { url: env.DATABASE_URL },
});
