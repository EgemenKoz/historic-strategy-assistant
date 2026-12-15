import type { AiEnv } from "@hsa/env";
import type { LanguageModel } from "ai";
import { createEmbedder, type Embedder } from "./embeddings.ts";
import { createModels } from "./providers.ts";

export { EMBEDDING_DIMENSIONS, type Embedder, type EmbeddingResult } from "./embeddings.ts";
export type { EmbeddingPurpose } from "./providers.ts";

export interface Ai extends Embedder {
  /** Pass to the AI SDK's generateText / streamText as `model`. */
  chatModel: LanguageModel;
}

/**
 * The package's entry point. Validate the environment once at startup and pass it in:
 *
 *   const ai = createAi(parseEnv(AiEnvSchema, process.env));
 *
 * Callers get the chat model and embedding functions without knowing which provider
 * serves them.
 */
export function createAi(env: AiEnv): Ai {
  const { chat, embedding } = createModels(env);
  return { chatModel: chat, ...createEmbedder(embedding) };
}
