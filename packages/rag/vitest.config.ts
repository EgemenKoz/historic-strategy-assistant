import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// The search tests need DATABASE_URL. In CI there is no .env file: it comes from the job, and
// loadEnvFile never overrides variables that are already set.
const envFile = resolve(import.meta.dirname, "../../.env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({});
