import { APICallError } from "ai";
import { MockEmbeddingModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmbedder, EMBEDDING_DIMENSIONS } from "./embeddings.ts";
import type { AiModels } from "./providers.ts";

/** A 768-dimensional vector of length 5: [3, 4, 0, 0, ...]. Normalized it is [0.6, 0.8, 0, ...]. */
const VECTOR = [3, 4, ...new Array<number>(EMBEDDING_DIMENSIONS - 2).fill(0)];
const UNIT = [0.6, 0.8, ...new Array<number>(EMBEDDING_DIMENSIONS - 2).fill(0)];

/** A model that returns `vector` for every input and records each call. */
function mockModel(vector: number[] = VECTOR) {
  return new MockEmbeddingModelV4({
    doEmbed: async ({ values }) => ({ embeddings: values.map(() => vector), warnings: [] }),
  });
}

/** A model that answers with an HTTP error `failures` times before it works. */
function failingModel(statusCode: number, failures: number) {
  let calls = 0;
  return new MockEmbeddingModelV4({
    doEmbed: async ({ values }) => {
      calls += 1;
      if (calls <= failures) {
        throw new APICallError({
          message: `HTTP ${statusCode}`,
          url: "https://example.com",
          requestBodyValues: {},
          statusCode,
        });
      }
      return { embeddings: values.map(() => VECTOR), warnings: [] };
    },
  });
}

/** An embedding config like createModels builds, with a visible prefix and option per purpose. */
function config(model: MockEmbeddingModelV4): AiModels["embedding"] {
  return {
    model,
    name: "test-embed",
    request: (purpose, values) => ({
      values: values.map((value) => `${purpose}: ${value}`),
      providerOptions: { test: { purpose } },
    }),
  };
}

describe("createEmbedder", () => {
  describe("embedQuery", () => {
    it("returns a unit-length vector tagged with the model name", async () => {
      const result = await createEmbedder(config(mockModel())).embedQuery("Cannae");
      expect(result.model).toBe("test-embed");
      expect(result.embedding).toHaveLength(EMBEDDING_DIMENSIONS);
      expect(result.embedding.slice(0, 2)).toEqual(UNIT.slice(0, 2));
      expect(Math.hypot(...result.embedding)).toBeCloseTo(1, 12);
    });

    it("sends the query request: purpose-specific text and options, 768 dimensions", async () => {
      const model = mockModel();
      await createEmbedder(config(model)).embedQuery("Cannae");
      expect(model.doEmbedCalls).toHaveLength(1);
      expect(model.doEmbedCalls[0]).toMatchObject({
        values: ["query: Cannae"],
        dimensions: EMBEDDING_DIMENSIONS,
        providerOptions: { test: { purpose: "query" } },
      });
    });
  });

  describe("embedDocuments", () => {
    it("embeds each text as a document, in order, every result tagged", async () => {
      // One axis per text, so each result shows which input it came from. embedMany may
      // split the texts into several calls (the mock takes one per call by default).
      const axis: Record<string, number> = { "document: a": 0, "document: b": 1, "document: c": 2 };
      const model = new MockEmbeddingModelV4({
        doEmbed: async ({ values }) => ({
          embeddings: values.map((value) => VECTOR.map((_, i) => (i === axis[value] ? 2 : 0))),
          warnings: [],
        }),
      });
      const results = await createEmbedder(config(model)).embedDocuments(["a", "b", "c"]);

      expect(model.doEmbedCalls.flatMap((call) => call.values)).toEqual([
        "document: a",
        "document: b",
        "document: c",
      ]);
      expect(results.map((r) => r.model)).toEqual(["test-embed", "test-embed", "test-embed"]);
      expect(results.map((r) => r.embedding.indexOf(1))).toEqual([0, 1, 2]);
    });

    it("returns nothing for no texts, without calling the model", async () => {
      const model = mockModel();
      expect(await createEmbedder(config(model)).embedDocuments([])).toEqual([]);
      expect(model.doEmbedCalls).toHaveLength(0);
    });
  });

  describe("when a request fails", () => {
    // The waits between attempts add up to a minute; fake timers skip them.
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("keeps trying for about a minute to embed documents", async () => {
      const model = failingModel(429, 5);
      const start = Date.now();
      const results = createEmbedder(config(model)).embedDocuments(["a"]);
      await vi.runAllTimersAsync();

      expect(await results).toHaveLength(1);
      expect(model.doEmbedCalls).toHaveLength(6);
      expect(Date.now() - start).toBe(62_000);
    });

    it("gives up sooner on a query, because a user is waiting", async () => {
      const model = failingModel(429, 5);
      const result = createEmbedder(config(model)).embedQuery("Cannae");
      // Attached before the timers run, so the rejection never counts as unhandled.
      const rejection = expect(result).rejects.toThrow("Failed after 3 attempts");
      await vi.runAllTimersAsync();

      await rejection;
      expect(model.doEmbedCalls).toHaveLength(3);
    });

    it("does not repeat a request that cannot succeed, e.g. with a wrong key", async () => {
      const model = failingModel(401, 1);
      await expect(createEmbedder(config(model)).embedDocuments(["a"])).rejects.toThrow("HTTP 401");
      expect(model.doEmbedCalls).toHaveLength(1);
    });
  });

  describe("rejects a vector", () => {
    it.each([
      ["too short", EMBEDDING_DIMENSIONS - 1],
      ["too long, e.g. Gemini's full 3072", 3072],
    ])("that is %s", async (_label, length) => {
      const embedder = createEmbedder(config(mockModel(new Array<number>(length).fill(1))));
      await expect(embedder.embedQuery("Cannae")).rejects.toThrow(
        `returned ${length} dimensions; expected ${EMBEDDING_DIMENSIONS}`,
      );
    });

    it.each([
      ["all zeros", 0],
      ["containing NaN", Number.NaN],
      ["containing Infinity", Number.POSITIVE_INFINITY],
    ])("that is %s", async (_label, value) => {
      const embedder = createEmbedder(config(mockModel([value, ...VECTOR.slice(1)].fill(value))));
      await expect(embedder.embedDocuments(["Cannae"])).rejects.toThrow(
        "returned a zero or non-finite vector",
      );
    });
  });
});
