/**
 * Prints what a question finds in the database, to judge the search by eye. Run with
 * `pnpm retrieve "German losses at Kursk"`; add `--limit=<n>` for more or fewer results, and
 * `--no-rerank` for the faster search without the reranker.
 * The name is not `search` because `pnpm search` looks for packages in the npm registry.
 */
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { createAi } from "@hsa/ai";
import { createDb } from "@hsa/db";
import { AiEnvSchema, DbEnvSchema, parseEnv } from "@hsa/env";
import { createReranker, createSearch, type SearchOptions } from "./index.ts";

const MODELS_DIR = resolve(import.meta.dirname, "../../../data/models");

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  allowNegative: true,
  options: { limit: { type: "string" }, rerank: { type: "boolean", default: true } },
});

// Joined, so that a question typed without quotes works too.
const query = positionals.join(" ").trim();
if (!query) {
  throw new Error('Pass a question, e.g. pnpm retrieve "German losses at Kursk"');
}
// Left out if not passed, so that the default stays in one place: createSearch.
const options: SearchOptions = {};
if (args.limit !== undefined) {
  options.limit = Number(args.limit);
  if (!Number.isInteger(options.limit) || options.limit < 1) {
    throw new Error("--limit must be a whole number above 0");
  }
}

const ai = createAi(parseEnv(AiEnvSchema, process.env));
const db = createDb(parseEnv(DbEnvSchema, process.env).DATABASE_URL);
try {
  const search = createSearch(db, ai, args.rerank ? createReranker(MODELS_DIR) : undefined);
  const results = await search(query, options);
  for (const [i, { headingPath, score, url, license, text }] of results.entries()) {
    console.log(`=== ${i + 1}. ${headingPath} (score ${score.toFixed(4)})`);
    console.log(`${url} (${license})\n\n${text}\n`);
  }
  console.log(`${results.length} results.`);
} finally {
  // Close the pool even on failure; otherwise open connections keep Node from exiting.
  await db.$client.end();
}
