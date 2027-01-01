import type { SearchBattlesOutput } from "@hsa/tools";

export type Passage = SearchBattlesOutput["passages"][number];

/** One number in brackets, or several: [1] or [1, 2]. */
const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

export interface CitationCheck {
  /** The passages the answer cites, in the order of their first citation. */
  cited: Passage[];
  /** Numbers the answer cites although no search returned such a passage. */
  unknown: number[];
}

/**
 * Looks up the citations of an answer among the passages its searches returned. It finds made-up
 * numbers, but cannot tell whether a passage supports the sentence that cites it.
 */
export function checkCitations(answer: string, passages: Passage[]): CitationCheck {
  const numbers = new Set(
    [...answer.matchAll(CITATION)].flatMap(([, list]) => (list ?? "").split(",").map(Number)),
  );
  // A passage found by two searches is in the list twice, under the same number.
  const byNumber = new Map(passages.map((passage) => [passage.number, passage]));

  const check: CitationCheck = { cited: [], unknown: [] };
  for (const number of numbers) {
    const passage = byNumber.get(number);
    if (passage) {
      check.cited.push(passage);
    } else {
      check.unknown.push(number);
    }
  }
  return check;
}
