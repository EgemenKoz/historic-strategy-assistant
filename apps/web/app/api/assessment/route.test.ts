import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Assistant, getAssistant } from "../../../lib/assistant.ts";
import { POST } from "./route.ts";

// The real one needs a database and a model.
vi.mock("../../../lib/assistant.ts", () => ({ getAssistant: vi.fn() }));

const SCENARIO = {
  timeframe: { start: "1943-07-05" },
  terrain: { type: "open" },
  forces: { personnel: 20_000 },
  enemy: { personnel: 12_000 },
  objective: { mission: "attack", description: "Take the ridge" },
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

/** A model that searches once and then answers. */
const createModel = () =>
  new MockLanguageModelV4({
    doStream: [
      reply("tool-calls", {
        type: "tool-call",
        toolCallId: "call-1",
        toolName: "search_battles",
        input: JSON.stringify({ query: "attack on a ridge" }),
      }),
      reply(
        "stop",
        { type: "text-start", id: "text" },
        { type: "text-delta", id: "text", delta: "The belts held [1]." },
        { type: "text-end", id: "text" },
      ),
    ],
  });

const search = vi.fn<Assistant["search"]>();

const post = (body: string, signal?: AbortSignal) =>
  POST(
    new Request("http://127.0.0.1/api/assessment", {
      method: "POST",
      body,
      ...(signal && { signal }),
    }),
  );

describe("POST /api/assessment", () => {
  let model: MockLanguageModelV4;

  beforeEach(() => {
    model = createModel();
    vi.mocked(getAssistant).mockReturnValue({ model, search });
    search.mockResolvedValue([
      {
        chunkId: "chunk-1",
        headingPath: "Battle of Kursk",
        text: "The Soviets built several belts of defences.",
        documentTitle: "Battle of Kursk",
        url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
        license: "CC BY-SA 4.0",
        score: 1,
      },
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  it("streams the search, the passages with their sources, and the answer", async () => {
    const response = await post(JSON.stringify(SCENARIO));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(body).toContain("attack on a ridge");
    expect(body).toContain("https://en.wikipedia.org/wiki/Battle_of_Kursk");
    expect(body).toContain("The belts held [1].");
  });

  it.each([
    ["text that is not JSON", "attack"],
    ["an empty body", ""],
    ["a value outside the enum", JSON.stringify({ ...SCENARIO, terrain: { type: "moon" } })],
  ])("rejects %s without calling the model", async (_name, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(model.doStreamCalls).toHaveLength(0);
  });

  it("logs why a search failed, but does not tell the browser", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("Failed query: select secret");
    search.mockRejectedValue(error);

    const body = await (await post(JSON.stringify(SCENARIO))).text();

    expect(body).toContain("Something went wrong on the server.");
    expect(body).not.toContain("select secret");
    expect(log).toHaveBeenCalledWith(error);
  });

  it("passes the abort signal of the request on to the model", async () => {
    const controller = new AbortController();
    await (await post(JSON.stringify(SCENARIO), controller.signal)).text();
    controller.abort();

    expect(model.doStreamCalls[0]?.abortSignal?.aborted).toBe(true);
  });
});
