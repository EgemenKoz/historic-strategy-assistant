import type { HistorianTools } from "@hsa/agents";
import type { Passage } from "@hsa/agents/citations";
import type { Scenario } from "@hsa/schema";
import {
  type InferUITools,
  parseJsonEventStream,
  readUIMessageStream,
  type UIMessage,
  type UIMessageChunk,
  uiMessageChunkSchema,
} from "ai";

/** What the historian has sent so far: its reasoning, searches and text, in order. */
export type AssessmentMessage = UIMessage<unknown, never, InferUITools<HistorianTools>>;

export type AssessmentPart = AssessmentMessage["parts"][number];

/**
 * Sends a scenario to the server and yields the assessment every time more of it arrives. Throws
 * if the server refuses the scenario, reports an error, or stops before the assessment is complete.
 */
export async function* readAssessment(
  scenario: Scenario,
  signal: AbortSignal,
): AsyncGenerator<AssessmentMessage> {
  const response = await fetch("/api/assessment", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(scenario),
    signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(`The server answered with status ${response.status}`);
  }
  yield* readUIMessageStream<AssessmentMessage>({
    stream: readChunks(response.body),
    terminateOnError: true,
  });
}

function readChunks(body: ReadableStream<Uint8Array>): ReadableStream<UIMessageChunk> {
  let finished = false;
  return parseJsonEventStream({ stream: body, schema: uiMessageChunkSchema }).pipeThrough(
    new TransformStream({
      transform(result, controller) {
        if (!result.success) {
          throw result.error;
        }
        finished ||= result.value.type === "finish";
        controller.enqueue(result.value);
      },
      flush() {
        // A server that dies ends the stream too, and half an answer would look like a whole one.
        if (!finished) {
          throw new Error("The assessment ended before it was complete");
        }
      },
    }),
  );
}

/** The text after the last search. What the model writes before that is not the assessment yet. */
export function getAnswer(parts: AssessmentPart[]): string {
  const lastSearch = parts.findLastIndex((part) => part.type === "tool-search_battles");
  return parts
    .slice(lastSearch + 1)
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n\n");
}

/** The passages of all searches, each once, by number. */
export function getPassages(parts: AssessmentPart[]): Passage[] {
  return parts.flatMap((part) =>
    part.type === "tool-search_battles" && part.state === "output-available"
      ? part.output.passages.filter(({ seenBefore }) => !seenBefore)
      : [],
  );
}
