import type { Search, SearchResult } from "@hsa/rag";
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
      number: z.int().min(1).describe("What the answer cites the passage by, as in [1]"),
      seenBefore: z.boolean().describe("Whether an earlier search already returned the passage"),
      chunkId: z.string().describe("The chunk that the number stands for"),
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
 *
 * Create one for every answer: it numbers the passages across all searches of that answer. The
 * model cites these numbers and not the chunk ids, which are long and so alike that a small model
 * confuses them.
 */
export function createSearchBattles(search: Search): Tool<SearchBattlesInput, SearchBattlesOutput> {
  /** The first result for each passage, whose place in the list is its number. */
  const found: SearchResult[] = [];

  function numberPassage(result: SearchResult) {
    // Compared by text: two searches can find the same passage through different chunks of it.
    const index = found.findIndex(({ url, text }) => url === result.url && text === result.text);
    if (index === -1) {
      return { ...result, number: found.push(result), seenBefore: false };
    }
    return { ...(found[index] as SearchResult), number: index + 1, seenBefore: true };
  }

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
      SearchBattlesOutputSchema.parse({ passages: (await search(query)).map(numberPassage) }),
    // The app gets the whole output; the model only what it needs to write and cite.
    toModelOutput: ({ output }) => ({ type: "text", value: toModelText(output) }),
  });
}

/** Leaves out the text of a passage the model has already read, which would only fill its context. */
function toModelText({ passages }: SearchBattlesOutput): string {
  if (passages.length === 0) {
    return "No passages found.";
  }
  return passages
    .map(({ number, seenBefore, headingPath, text }) =>
      seenBefore
        ? `[${number}] ${headingPath}: see the earlier search result`
        : `[${number}] ${headingPath}\n\n${text}`,
    )
    .join("\n\n---\n\n");
}
