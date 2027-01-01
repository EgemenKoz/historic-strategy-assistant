import { ScenarioSchema } from "@hsa/schema";
import type { UIMessageChunk } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AssessmentMessage,
  type AssessmentPart,
  getAnswer,
  getPassages,
  readAssessment,
} from "./assessment.ts";

const SCENARIO = ScenarioSchema.parse({
  timeframe: { start: "1943-07-05" },
  terrain: { type: "open" },
  forces: { personnel: 20_000 },
  enemy: { personnel: 12_000 },
  objective: { mission: "attack", description: "Take the ridge" },
});

const passage = (number: number, seenBefore = false) => ({
  number,
  seenBefore,
  chunkId: `chunk-${number}`,
  headingPath: "Battle of Kursk",
  text: "Text.",
  documentTitle: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
});

const search = (...passages: ReturnType<typeof passage>[]): AssessmentPart => ({
  type: "tool-search_battles",
  toolCallId: "call",
  state: "output-available",
  input: { query: "ridge" },
  output: { passages },
});

const TEXT: UIMessageChunk[] = [
  { type: "start" },
  { type: "text-start", id: "text" },
  { type: "text-delta", id: "text", delta: "The belts " },
  { type: "text-delta", id: "text", delta: "held." },
  { type: "text-end", id: "text" },
];

/** Lets the server answer with these chunks. */
function serve(...chunks: UIMessageChunk[]) {
  const body = chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("");
  const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(body));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

/** Reads to the end and returns the last state. */
async function readAll() {
  let last: AssessmentMessage | undefined;
  for await (const message of readAssessment(SCENARIO, new AbortController().signal)) {
    last = message;
  }
  return last;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readAssessment", () => {
  it("sends the scenario and puts the text together", async () => {
    const fetch = serve(...TEXT, { type: "finish" });

    expect(getAnswer((await readAll())?.parts ?? [])).toBe("The belts held.");
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual(SCENARIO);
  });

  it("throws if the stream ends before the assessment is complete", async () => {
    serve(...TEXT);
    await expect(readAll()).rejects.toThrow("before it was complete");
  });

  it("throws if the server reports an error", async () => {
    serve(...TEXT, { type: "error", errorText: "Something went wrong" }, { type: "finish" });
    await expect(readAll()).rejects.toThrow("Something went wrong");
  });

  it("throws if the server refuses the scenario", async () => {
    vi.stubGlobal("fetch", async () => Response.json({}, { status: 400 }));
    await expect(readAll()).rejects.toThrow("status 400");
  });
});

describe("getAnswer", () => {
  it("leaves out what the model wrote before its last search", () => {
    expect(
      getAnswer([
        { type: "text", text: "I will search." },
        search(passage(1)),
        { type: "reasoning", text: "Kursk fits." },
        { type: "text", text: "The belts held [1]." },
      ]),
    ).toBe("The belts held [1].");
  });
});

describe("getPassages", () => {
  it("returns a passage that two searches found once", () => {
    const passages = getPassages([
      search(passage(1), passage(2)),
      search(passage(2, true), passage(3)),
    ]);
    expect(passages.map(({ number }) => number)).toEqual([1, 2, 3]);
  });
});
