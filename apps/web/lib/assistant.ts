import { resolve } from "node:path";
import { createAi } from "@hsa/ai";
import { createDb } from "@hsa/db";
import { AiEnvSchema, DbEnvSchema, parseEnv } from "@hsa/env";
import { createReranker, createSearch, type Search } from "@hsa/rag";
import type { LanguageModel } from "ai";

/** What the server needs to answer a scenario. */
export interface Assistant {
  model: LanguageModel;
  search: Search;
}

/**
 * Kept on globalThis and not in this module: `next dev` runs a changed module again, and every run
 * would open new database connections and load the reranker (1.6 GB) once more.
 */
const shared = globalThis as typeof globalThis & { hsaAssistant?: Assistant };

/**
 * Returns the one assistant of this server. It is created by the first request and not on import,
 * because `next build` imports the routes too and has neither a database nor a model.
 */
export function getAssistant(): Assistant {
  shared.hsaAssistant ??= createAssistant();
  return shared.hsaAssistant;
}

function createAssistant(): Assistant {
  const ai = createAi(parseEnv(AiEnvSchema, process.env));
  const db = createDb(parseEnv(DbEnvSchema, process.env).DATABASE_URL);
  // From the folder Next.js runs in, apps/web: import.meta.dirname is undefined in bundled code.
  const reranker = createReranker(resolve(process.cwd(), "../../data/models"));
  return { model: ai.chatModel, search: createSearch(db, ai, reranker) };
}
