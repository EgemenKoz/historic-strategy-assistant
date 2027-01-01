import { createGoogle, type GoogleEmbeddingModelOptions } from "@ai-sdk/google";
import type { AiEnv } from "@hsa/env";
import type { EmbeddingModel, embedMany, LanguageModel } from "ai";
import { createOllama } from "ai-sdk-ollama";

/**
 * Retrieval embeds a search query and the documents it searches differently: embedding
 * models are trained on that pair, and get it from a text prefix or a task type.
 */
export type EmbeddingPurpose = "query" | "document";

/** The type `ai` uses for providerOptions; the package does not export it by name. */
type ProviderOptions = NonNullable<Parameters<typeof embedMany>[0]["providerOptions"]>;

/** What to send for one embedding call: the texts as the model expects them, and options. */
export interface EmbeddingRequest {
  values: string[];
  providerOptions?: ProviderOptions;
}

export interface AiModels {
  chat: LanguageModel;
  embedding: {
    model: EmbeddingModel;
    /** Stored with every vector (chunks.embedding_model): vectors from different models are not comparable. */
    name: string;
    request(purpose: EmbeddingPurpose, values: string[]): EmbeddingRequest;
  };
}

/**
 * Task prefixes that Ollama embedding models were trained with, keyed by model name without
 * its tag. Leaving them out lowers retrieval quality. Models not listed get no prefix.
 */
const OLLAMA_TASK_PREFIXES: Record<string, Record<EmbeddingPurpose, string>> = {
  "nomic-embed-text": { query: "search_query: ", document: "search_document: " },
};

/**
 * How many tokens the prompt, the reasoning and the answer may have together. Ollama's default
 * depends on the GPU and is 4,096 on a small one, and it cuts off a longer prompt without an error.
 * An assessment with its passages needed up to 12,000. More context needs more GPU memory.
 */
const OLLAMA_CONTEXT_TOKENS = 16_384;

const GEMINI_TASK_TYPES = {
  query: "RETRIEVAL_QUERY",
  document: "RETRIEVAL_DOCUMENT",
} as const satisfies Record<EmbeddingPurpose, GoogleEmbeddingModelOptions["taskType"]>;

/**
 * Builds the chat and embedding models for the provider in LLM_PROVIDER. The only place
 * that knows provider packages: everything else depends on the AI SDK's model types, so
 * switching provider is an env change. Makes no network call; a wrong model or URL shows
 * up on the first request.
 */
export function createModels(env: AiEnv): AiModels {
  switch (env.LLM_PROVIDER) {
    case "ollama": {
      const ollama = createOllama({ baseURL: env.OLLAMA_BASE_URL });
      const prefixes = OLLAMA_TASK_PREFIXES[env.EMBEDDING_MODEL.split(":")[0] ?? ""];
      return {
        // No `think` setting, so Ollama uses the model's default: a thinking model returns
        // its reasoning apart from the answer, and a model without thinking is not sent an
        // option it rejects. Sending think: false to a thinking-only model leaks reasoning.
        chat: ollama(env.LLM_MODEL, { options: { num_ctx: OLLAMA_CONTEXT_TOKENS } }),
        embedding: {
          // Fail on text longer than the model's context instead of embedding a cut-off copy.
          model: ollama.embedding(env.EMBEDDING_MODEL, { truncate: false }),
          name: env.EMBEDDING_MODEL,
          request: (purpose, values) => ({
            values: prefixes ? values.map((value) => prefixes[purpose] + value) : values,
          }),
        },
      };
    }
    case "gemini": {
      const google = createGoogle({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
      return {
        chat: google(env.LLM_MODEL),
        embedding: {
          model: google.embedding(env.EMBEDDING_MODEL),
          name: env.EMBEDDING_MODEL,
          request: (purpose, values) => ({
            values,
            providerOptions: {
              google: {
                taskType: GEMINI_TASK_TYPES[purpose],
              } satisfies GoogleEmbeddingModelOptions,
            },
          }),
        },
      };
    }
  }
}
