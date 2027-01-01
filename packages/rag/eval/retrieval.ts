/**
 * Measures how well the search finds the passages listed in queries.ts. Run with
 * `pnpm eval:retrieval`, before and after a change to the ingest or the search, and put both
 * scores in the pull request (ADR 0002). It needs Ollama and the ingested articles, and only
 * reads the database. With the reranker it takes several minutes; `--no-rerank` scores the search
 * without it, in seconds.
 */
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { createAi } from "@hsa/ai";
import { chunks, createDb, type Db, documents, eq } from "@hsa/db";
import { AiEnvSchema, DbEnvSchema, parseEnv } from "@hsa/env";
import { type EvaluateResult, evaluate } from "promptfoo";
import { createReranker, createSearch, type Search } from "../src/index.ts";
import { type EvalQuery, FACTS, SCENARIOS } from "./queries.ts";
import { findRank, type Scores, scoreRank } from "./score.ts";

/** Fixed rather than the search's default, so that scores stay comparable if that changes. */
const LIMIT = 5;

const MODELS_DIR = resolve(import.meta.dirname, "../../../data/models");

const GROUPS = { scenarios: SCENARIOS, facts: FACTS };

const { values: args } = parseArgs({
  allowNegative: true,
  options: { rerank: { type: "boolean", default: true } },
});

const ai = createAi(parseEnv(AiEnvSchema, process.env));
const db = createDb(parseEnv(DbEnvSchema, process.env).DATABASE_URL);
try {
  await checkQuotes(db);
  const search = createSearch(db, ai, args.rerank ? createReranker(MODELS_DIR) : undefined);
  const table: Record<string, Scores> = {};
  for (const [group, queries] of Object.entries(GROUPS)) {
    const results = await runEval(search, queries);
    console.log(`\n${group}`);
    for (const { testCase, success, error, namedScores, response } of results) {
      const { MRR = 0 } = namedScores;
      if (success) {
        console.log(`- ${testCase.description}: place ${Math.round(1 / MRR)}`);
      } else {
        console.log(`- ${testCase.description}: ${error}\n${response?.output}`);
      }
    }
    table[`${group} (${results.length})`] = average(results);
  }
  console.table(table);
} finally {
  // Close the pool even on failure; otherwise open connections keep Node from exiting.
  await db.$client.end();
}

/**
 * Fails if a quote is not in the database. The articles change when they are ingested again, and
 * without this a passage that was rewritten would look like a search that got worse.
 */
async function checkQuotes(db: Db) {
  const stored = await db
    .select({ article: documents.title, content: chunks.content })
    .from(chunks)
    .innerJoin(documents, eq(documents.id, chunks.documentId));
  const missing = Object.values(GROUPS)
    .flat()
    .flatMap(({ id, passages }) => passages.map((passage) => ({ id, ...passage })))
    .filter(
      ({ article, quote }) =>
        !stored.some((chunk) => chunk.article === article && chunk.content.includes(quote)),
    );
  if (missing.length > 0) {
    const list = missing.map(({ id, article, quote }) => `- ${id}: "${quote}" (${article})`);
    throw new Error(
      `Not in the database. Run the ingest, or update queries.ts if the article changed:\n${list.join("\n")}`,
    );
  }
}

/** Runs the queries through promptfoo, with the search in the place of a model. */
async function runEval(search: Search, queries: readonly EvalQuery[]): Promise<EvaluateResult[]> {
  const evaluation = await evaluate(
    {
      prompts: ["{{text}}"],
      providers: [
        {
          id: () => "hybrid-search",
          callApi: async (text) => {
            const results = await search(text, { limit: LIMIT });
            const output = results.map(({ headingPath }) => `    ${headingPath}`).join("\n");
            return { output, metadata: { results } };
          },
        },
      ],
      tests: queries.map(({ id, text, passages }) => ({
        description: id,
        vars: { text },
        assert: [
          {
            type: "javascript",
            value: (_output, { metadata }) => {
              const { results } = metadata ?? {};
              const rank = findRank(results, passages);
              const scores = scoreRank(rank);
              return {
                pass: rank !== undefined,
                score: scores.MRR,
                reason: rank === undefined ? "not found, but these were:" : `place ${rank}`,
                namedScores: scores,
              };
            },
          },
        ],
      })),
    },
    // One query at a time: the reranker already uses every core.
    { cache: false, showProgressBar: true, maxConcurrency: 1 },
  );
  const { results } = await evaluation.toEvaluateSummary();
  // promptfoo scores a search that threw as 0, which would look like a bad search.
  const failed = results.find(({ response }) => !response);
  if (failed) {
    throw new Error(`The search failed for ${failed.testCase.description}: ${failed.error}`);
  }
  // They come in the order they finished.
  return results.toSorted((a, b) => a.testIdx - b.testIdx);
}

/** The average of each score over the queries. */
function average(results: EvaluateResult[]): Scores {
  const mean = (name: keyof Scores) => {
    const total = results.reduce((sum, { namedScores }) => sum + (namedScores[name] ?? 0), 0);
    return Number((total / results.length).toFixed(3));
  };
  return { "hit@1": mean("hit@1"), "hit@5": mean("hit@5"), MRR: mean("MRR") };
}
