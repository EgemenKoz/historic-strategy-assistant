import type { Search } from "@hsa/rag";
import type { Scenario } from "@hsa/schema";
import { createSearchBattles } from "@hsa/tools";
import { isStepCount, type LanguageModel, streamText } from "ai";
import { describeScenario } from "./scenario-text.ts";

/** A step is one call of the model. The last one is kept for the answer. */
const MAX_STEPS = 4;
/** How often the model may send a wrong tool input before it has to answer without the tool. */
const MAX_INVALID_CALLS = 2;

const INSTRUCTIONS = `You are a military historian. You compare an invented scenario, set in the Second World War, with what happened in real battles.

First search, then write:
1. Call search_battles to find battles with similar terrain, weather, balance of forces or mission. Search at least twice, for different aspects of the scenario.
2. Write the assessment from the passages you found.

Rules:
- Every fact about history must come from a passage. Do not use your own knowledge of history.
- After each sentence with such a fact, cite the number of the passage in square brackets, like this: [3]
- Cite only numbers that a search returned, and do not cite anything for facts about the scenario itself.
- For each battle, say who attacked, who won, and which side the user's forces resemble. Draw your conclusion from that side.
- If the passages do not help with a part of the scenario, say so.

Write at most 300 words of plain English under these three headings:
## Comparable battles
## What decided them
## What this means for the scenario`;

export type HistorianTools = { search_battles: ReturnType<typeof createSearchBattles> };

export interface HistorianOptions {
  model: LanguageModel;
  search: Search;
  scenario: Scenario;
  /** Stops the model when nobody waits for the answer any more. */
  abortSignal?: AbortSignal;
}

/**
 * Streams the historian's assessment of a scenario. The model decides what to search for; the code
 * decides when it has to stop searching, so that it always ends with an answer.
 */
export function streamHistorian({
  model,
  search,
  scenario,
  abortSignal,
}: HistorianOptions): ReturnType<typeof streamText<HistorianTools>> {
  return streamText({
    model,
    instructions: INSTRUCTIONS,
    prompt: `Assess this scenario.\n\n${describeScenario(scenario)}`,
    // Created here and not shared: the tool numbers the passages of one answer.
    tools: { search_battles: createSearchBattles(search) },
    stopWhen: isStepCount(MAX_STEPS),
    prepareStep: ({ stepNumber, steps }) => {
      // The AI SDK checks the input with Zod and returns the error to the model, without a limit.
      const invalidCalls = steps.flatMap((step) => step.toolCalls).filter((call) => call.invalid);
      const mustAnswer = stepNumber === MAX_STEPS - 1 || invalidCalls.length >= MAX_INVALID_CALLS;
      return mustAnswer ? { activeTools: [] } : {};
    },
    ...(abortSignal && { abortSignal }),
  });
}
