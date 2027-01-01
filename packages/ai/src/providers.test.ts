import type { AiEnv } from "@hsa/env";
import { generateText } from "ai";
import { describe, expect, it, vi } from "vitest";
import { createModels } from "./providers.ts";

const OLLAMA: AiEnv = {
  LLM_PROVIDER: "ollama",
  LLM_MODEL: "qwen3:4b-thinking-2507-q4_K_M",
  EMBEDDING_MODEL: "nomic-embed-text",
  OLLAMA_BASE_URL: "http://127.0.0.1:11434",
};
const GEMINI: AiEnv = {
  LLM_PROVIDER: "gemini",
  LLM_MODEL: "gemini-model",
  EMBEDDING_MODEL: "gemini-embedding-model",
  GOOGLE_GENERATIVE_AI_API_KEY: "test-key",
};

/** Provider and model id of a model object; the AI SDK also accepts a plain string id. */
function describeModel(model: string | { provider: string; modelId: string }) {
  return typeof model === "string" ? model : { provider: model.provider, modelId: model.modelId };
}

describe("createModels", () => {
  describe("with LLM_PROVIDER=ollama", () => {
    const { chat, embedding } = createModels(OLLAMA);

    it("builds Ollama models with the ids from the env", () => {
      expect(describeModel(chat)).toEqual({ provider: "ollama", modelId: OLLAMA.LLM_MODEL });
      expect(describeModel(embedding.model)).toEqual({
        provider: "ollama",
        modelId: "nomic-embed-text",
      });
      expect(embedding.name).toBe("nomic-embed-text");
    });

    it("asks Ollama for a context that is long enough for an assessment", async () => {
      const fetch = vi.fn<typeof globalThis.fetch>(async () =>
        Response.json({ message: { role: "assistant", content: "Yes." }, done: true }),
      );
      vi.stubGlobal("fetch", fetch);
      try {
        await generateText({ model: createModels(OLLAMA).chat, prompt: "Ready?" });
      } finally {
        vi.unstubAllGlobals();
      }

      const body = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body));
      expect(body.options).toMatchObject({ num_ctx: 16_384 });
    });

    it.each([
      ["query", "search_query: "],
      ["document", "search_document: "],
    ] as const)("prefixes a %s the way nomic-embed-text was trained", (purpose, prefix) => {
      expect(embedding.request(purpose, ["Cannae", "Austerlitz"])).toEqual({
        values: [`${prefix}Cannae`, `${prefix}Austerlitz`],
      });
    });

    it("finds the prefixes when the model name carries a tag", () => {
      const tagged = createModels({ ...OLLAMA, EMBEDDING_MODEL: "nomic-embed-text:v1.5" });
      expect(tagged.embedding.request("query", ["Cannae"]).values).toEqual([
        "search_query: Cannae",
      ]);
    });

    it("sends the text unchanged to a model with no known prefixes", () => {
      const other = createModels({ ...OLLAMA, EMBEDDING_MODEL: "some-other-embed" });
      expect(other.embedding.request("query", ["Cannae"])).toEqual({ values: ["Cannae"] });
    });
  });

  describe("with LLM_PROVIDER=gemini", () => {
    const { chat, embedding } = createModels(GEMINI);

    it("builds Gemini models with the ids from the env", () => {
      expect(describeModel(chat)).toEqual({
        provider: "google.generative-ai",
        modelId: "gemini-model",
      });
      expect(describeModel(embedding.model)).toEqual({
        provider: "google.generative-ai",
        modelId: "gemini-embedding-model",
      });
      expect(embedding.name).toBe("gemini-embedding-model");
    });

    it.each([
      ["query", "RETRIEVAL_QUERY"],
      ["document", "RETRIEVAL_DOCUMENT"],
    ] as const)("marks a %s with task type %s and leaves the text as is", (purpose, taskType) => {
      expect(embedding.request(purpose, ["Cannae"])).toEqual({
        values: ["Cannae"],
        providerOptions: { google: { taskType } },
      });
    });
  });
});
