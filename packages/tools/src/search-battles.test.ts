import type { SearchResult } from "@hsa/rag";
import { describe, expect, it, vi } from "vitest";
import { createSearchBattles, SearchBattlesInputSchema } from "./search-battles.ts";

const RESULT: SearchResult = {
  chunkId: "0198c5a0-0000-7000-8000-000000000001",
  headingPath: "Battle of Kursk > Prelude",
  text: "## Battle of Kursk > Prelude\n\nThe Soviets built several belts of defences.",
  documentTitle: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
  score: 2.5,
};

/** Calls the tool as the AI SDK does once the input is valid. */
const run = (results: SearchResult[], query = "layered defence") => {
  const search = vi.fn(async () => results);
  const output = createSearchBattles(search).execute?.(
    { query },
    { toolCallId: "call-1", messages: [], context: {} },
  );
  return { search, output };
};

describe("search_battles", () => {
  it("returns the passages with what is needed to cite them, without the score", async () => {
    const { search, output } = run([RESULT]);
    const { score: _score, ...passage } = RESULT;

    expect(await output).toEqual({ passages: [passage] });
    expect(search).toHaveBeenCalledExactlyOnceWith("layered defence");
  });

  it("returns an empty list if nothing was found", async () => {
    expect(await run([]).output).toEqual({ passages: [] });
  });

  it("fails on a source that cannot be a safe link", async () => {
    await expect(run([{ ...RESULT, url: "javascript:alert(1)" }]).output).rejects.toThrow();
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
