/**
 * Manual end-to-end check against the configured provider (local Ollama by default): the
 * unit tests use mock models, this calls the real ones. Not run in CI, which has no model
 * server. Run with `pnpm --filter @hsa/ai smoke`; exits with code 1 if a check fails.
 */
import { AiEnvSchema, parseEnv } from "@hsa/env";
import { cosineSimilarity, generateText } from "ai";
import { createAi, EMBEDDING_DIMENSIONS } from "../src/index.ts";

function check(ok: boolean, label: string): void {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) {
    process.exitCode = 1;
  }
}

const env = parseEnv(AiEnvSchema, process.env);
const ai = createAi(env);
console.log(
  `Provider ${env.LLM_PROVIDER}, chat ${env.LLM_MODEL}, embedding ${env.EMBEDDING_MODEL}\n`,
);

// 1. Embeddings: shape, unit length, model tag, and that similarity means something.
const [cannae, waterloo] = await ai.embedDocuments([
  "At Cannae in 216 BC Hannibal's centre gave way while his wings closed in, encircling the Roman army.",
  "At Waterloo in 1815 Wellington's infantry squares held against repeated French cavalry charges.",
]);
if (!cannae || !waterloo) {
  throw new Error("embedDocuments returned fewer results than texts");
}
const query = await ai.embedQuery("How was the Roman army surrounded?");

for (const [label, result] of [
  ["query", query],
  ["document", cannae],
] as const) {
  check(
    result.embedding.length === EMBEDDING_DIMENSIONS,
    `${label} has ${result.embedding.length} dimensions`,
  );
  check(Math.abs(Math.hypot(...result.embedding) - 1) < 1e-9, `${label} has unit length`);
  check(result.model === env.EMBEDDING_MODEL, `${label} is tagged ${result.model}`);
}
const toCannae = cosineSimilarity(query.embedding, cannae.embedding);
const toWaterloo = cosineSimilarity(query.embedding, waterloo.embedding);
check(
  toCannae > toWaterloo,
  `query is closer to Cannae (${toCannae.toFixed(3)}) than to Waterloo (${toWaterloo.toFixed(3)})`,
);

// 2. Chat: an answer, with any reasoning kept out of it.
const started = performance.now();
const { text, reasoningText } = await generateText({
  model: ai.chatModel,
  prompt: "In one sentence: what manoeuvre did Hannibal use at Cannae?",
});
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  `\nAnswer (${seconds}s, ${reasoningText?.length ?? 0} reasoning chars):\n${text.trim()}\n`,
);
check(text.trim().length > 0, "chat model returned an answer");
check(!text.includes("</think>"), "no reasoning leaked into the answer");
