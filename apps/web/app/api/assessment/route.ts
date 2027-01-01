import { streamHistorian } from "@hsa/agents";
import { ScenarioSchema } from "@hsa/schema";
import { createUIMessageStreamResponse, toUIMessageStream } from "ai";
import { getAssistant } from "../../../lib/assistant.ts";

/**
 * Streams the historian's assessment of the scenario in the request body: its reasoning, its
 * searches with the passages they found, and its text.
 */
export async function POST(request: Request): Promise<Response> {
  // Anyone can call this with any data, so a body that is not JSON is an invalid scenario too.
  const scenario = ScenarioSchema.safeParse(await request.json().catch(() => undefined));
  if (!scenario.success) {
    return Response.json({ error: "Invalid scenario" }, { status: 400 });
  }

  const { stream } = streamHistorian({
    ...getAssistant(),
    scenario: scenario.data,
    // Aborted when the user leaves the page or stops the answer, which can take minutes.
    abortSignal: request.signal,
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream,
      // The details stay on the server: a failed search would show its SQL query to the browser.
      onError: (error) => {
        console.error(error);
        return "Something went wrong on the server.";
      },
    }),
  });
}
