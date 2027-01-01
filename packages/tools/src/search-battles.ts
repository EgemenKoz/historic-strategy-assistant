import type { Search } from "@hsa/rag";
import { type Tool, tool } from "ai";
import { z } from "zod";

/** The model reads the descriptions here: they are the only instructions it has for the input. */
export const SearchBattlesInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .describe(
      "What to look for, in English, as one specific question or phrase. " +
        "For example: infantry defending a river line against tanks in winter",
    ),
});

export const SearchBattlesOutputSchema = z.object({
  passages: z.array(
    z.object({
      chunkId: z.string().describe("Identifies the passage in a citation"),
      headingPath: z.string().describe("Where the passage stands in its document"),
      text: z.string().describe("The passage, in Markdown"),
      documentTitle: z.string(),
      url: z.url({ protocol: /^https?$/ }),
      license: z.string(),
    }),
  ),
});

export type SearchBattlesInput = z.infer<typeof SearchBattlesInputSchema>;
export type SearchBattlesOutput = z.infer<typeof SearchBattlesOutputSchema>;

/**
 * Creates the `search_battles` tool. The search is passed in, so that a test needs no database
 * and no model.
 */
export function createSearchBattles(search: Search): Tool<SearchBattlesInput, SearchBattlesOutput> {
  return tool({
    description:
      "Searches historical texts about battles of the Second World War and returns the passages " +
      "that fit best. Use it before making any claim about history. Search again with other " +
      "words if the passages do not help.",
    inputSchema: SearchBattlesInputSchema,
    outputSchema: SearchBattlesOutputSchema,
    // The AI SDK checks the input against its schema, but uses the output schema only for types.
    // Parsing also drops the score, which means nothing outside of one search.
    execute: async ({ query }) =>
      SearchBattlesOutputSchema.parse({ passages: await search(query) }),
  });
}
