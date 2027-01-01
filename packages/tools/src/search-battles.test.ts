import type { Search, SearchResult } from "@hsa/rag";
import { describe, expect, it, vi } from "vitest";
import {
  createSearchBattles,
  SearchBattlesInputSchema,
  type SearchBattlesOutput,
} from "./search-battles.ts";

const RESULT: SearchResult = {
  chunkId: "0198c5a0-0000-7000-8000-000000000001",
  headingPath: "Battle of Kursk > Prelude",
  text: "## Battle of Kursk > Prelude\n\nThe Soviets built several belts of defences.",
  documentTitle: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
  score: 2.5,
};

const OTHER: SearchResult = {
  ...RESULT,
  chunkId: "0198c5a0-0000-7000-8000-000000000002",
  headingPath: "Battle of Kursk > Aftermath",
  text: "## Battle of Kursk > Aftermath\n\nThe initiative passed to the Soviets.",
};

/**
 * Runs one search after the other with the same tool, as in one answer. Calls the tool as the AI
 * SDK does once the input is valid, and returns what the app and what the model get.
 */
async function runAll(...searches: SearchResult[][]) {
  const search = vi.fn<Search>();
  const searchBattles = createSearchBattles(search);
  const input = { query: "layered defence" };
  const toolCallId = "call-1";
  const outputs: SearchBattlesOutput[] = [];
  const modelOutputs: unknown[] = [];
  for (const results of searches) {
    search.mockResolvedValueOnce(results);
    const output = (await searchBattles.execute?.(input, {
      toolCallId,
      messages: [],
      context: {},
    })) as SearchBattlesOutput;
    outputs.push(output);
    modelOutputs.push(await searchBattles.toModelOutput?.({ toolCallId, input, output }));
  }
  return { search, outputs, modelOutputs };
}

describe("search_battles", () => {
  it("returns the passages with what is needed to cite them, without the score", async () => {
    const { search, outputs } = await runAll([RESULT]);
    const { score: _score, ...passage } = RESULT;

    expect(outputs).toEqual([{ passages: [{ ...passage, number: 1, seenBefore: false }] }]);
    expect(search).toHaveBeenCalledExactlyOnceWith("layered defence");
  });

  it("keeps the number of a passage that a later search finds again", async () => {
    // The same passage, found through another chunk of it.
    const again = { ...RESULT, chunkId: "0198c5a0-0000-7000-8000-000000000003" };
    const { outputs } = await runAll([RESULT], [OTHER, again]);

    expect(outputs[1]?.passages).toMatchObject([
      { number: 2, seenBefore: false, chunkId: OTHER.chunkId },
      // One number stands for one chunk in the whole answer.
      { number: 1, seenBefore: true, chunkId: RESULT.chunkId },
    ]);
  });

  it("starts at 1 again for the next answer", async () => {
    await runAll([RESULT]);
    const { outputs } = await runAll([OTHER]);
    expect(outputs[0]?.passages).toMatchObject([{ number: 1, seenBefore: false }]);
  });

  it("shows the model numbers instead of ids, and every text once", async () => {
    const { modelOutputs } = await runAll([RESULT], [OTHER, RESULT]);
    expect(modelOutputs).toEqual([
      { type: "text", value: `[1] ${RESULT.headingPath}\n\n${RESULT.text}` },
      {
        type: "text",
        value: `[2] ${OTHER.headingPath}\n\n${OTHER.text}\n\n---\n\n[1] ${RESULT.headingPath}: see the earlier search result`,
      },
    ]);
  });

  it("tells the model if nothing was found", async () => {
    const { outputs, modelOutputs } = await runAll([]);
    expect(outputs).toEqual([{ passages: [] }]);
    expect(modelOutputs).toEqual([{ type: "text", value: "No passages found." }]);
  });

  it("fails on a source that cannot be a safe link", async () => {
    await expect(runAll([{ ...RESULT, url: "javascript:alert(1)" }])).rejects.toThrow();
  });
});

describe("the input of search_battles", () => {
  it("is trimmed", () => {
    expect(SearchBattlesInputSchema.parse({ query: " Kursk " })).toEqual({ query: "Kursk" });
  });

  it.each([
    ["no query", {}],
    ["a blank query", { query: "  " }],
    ["a query that is not text", { query: ["Kursk"] }],
    ["a query longer than 300 characters", { query: "a".repeat(301) }],
  ])("is rejected with %s", (_name, input) => {
    expect(SearchBattlesInputSchema.safeParse(input).success).toBe(false);
  });
});
