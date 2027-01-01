import type { SearchResult } from "@hsa/rag";
import { ScenarioSchema } from "@hsa/schema";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { streamHistorian } from "./historian.ts";

const SCENARIO = ScenarioSchema.parse({
  timeframe: { start: "1943-07-05" },
  terrain: { type: "open" },
  forces: { personnel: 20_000 },
  enemy: { personnel: 12_000 },
  objective: { mission: "attack", description: "Take the ridge" },
});

const RESULT: SearchResult = {
  chunkId: "chunk-1",
  headingPath: "Battle of Kursk",
  text: "The Soviets built several belts of defences.",
  documentTitle: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
  score: 1,
};

type StreamResult = Awaited<ReturnType<MockLanguageModelV4["doStream"]>>;
type Part = StreamResult["stream"] extends ReadableStream<infer P> ? P : never;

const USAGE = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

/** One reply of the model. */
const reply = (reason: "stop" | "tool-calls", ...parts: Part[]): StreamResult => ({
  stream: simulateReadableStream<Part>({
    chunks: [
      ...parts,
      { type: "finish", finishReason: { unified: reason, raw: undefined }, usage: USAGE },
    ],
  }),
});
const answers = (text: string) =>
  reply(
    "stop",
    { type: "text-start", id: "text" },
    { type: "text-delta", id: "text", delta: text },
    { type: "text-end", id: "text" },
  );
let calls = 0;
const searches = (input: object) =>
  reply("tool-calls", {
    type: "tool-call",
    toolCallId: `call-${++calls}`,
    toolName: "search_battles",
    input: JSON.stringify(input),
  });

/** Lets a model with these replies assess the scenario. */
async function run(...replies: StreamResult[]) {
  const model = new MockLanguageModelV4({ doStream: replies });
  const search = vi.fn(async () => [RESULT]);
  const result = streamHistorian({ model, search, scenario: SCENARIO });
  return {
    text: await result.text,
    search,
    /** What the model was sent, call by call. */
    prompts: model.doStreamCalls.map(({ prompt }) => JSON.stringify(prompt)),
    /** Whether the model could search, call by call. */
    couldSearch: model.doStreamCalls.map(({ tools }) => (tools ?? []).length > 0),
  };
}

describe("streamHistorian", () => {
  it("searches, shows the model the numbered passages and returns its answer", async () => {
    const { text, search, prompts } = await run(
      searches({ query: "attack on prepared defences" }),
      answers("The belts held [1]."),
    );

    expect(text).toBe("The belts held [1].");
    expect(search).toHaveBeenCalledExactlyOnceWith("attack on prepared defences");
    expect(prompts[0]).toContain("20,000 soldiers");
    expect(prompts[1]).toContain("[1] Battle of Kursk");
  });

  it("returns a wrong tool input to the model, which can correct it", async () => {
    const { text, search, prompts, couldSearch } = await run(
      searches({ question: "Kursk" }),
      searches({ query: "Kursk" }),
      answers("Done [1]."),
    );

    expect(text).toBe("Done [1].");
    expect(search).toHaveBeenCalledExactlyOnceWith("Kursk");
    expect(prompts[1]).toContain("Invalid input for tool search_battles");
    expect(couldSearch).toEqual([true, true, true]);
  });

  it("lets the model answer without the tool after a second wrong input", async () => {
    const { text, search, couldSearch } = await run(
      searches({ question: "Kursk" }),
      searches({ query: "" }),
      answers("I found no passages."),
    );

    expect(text).toBe("I found no passages.");
    expect(search).not.toHaveBeenCalled();
    expect(couldSearch).toEqual([true, true, false]);
  });

  it("ends with an answer even if the model keeps searching", async () => {
    const { text, couldSearch } = await run(
      searches({ query: "one" }),
      searches({ query: "two" }),
      searches({ query: "three" }),
      answers("Done [1]."),
    );

    expect(text).toBe("Done [1].");
    expect(couldSearch).toEqual([true, true, true, false]);
  });
});
