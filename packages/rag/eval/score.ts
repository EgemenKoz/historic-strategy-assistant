import type { SearchResult } from "../src/index.ts";
import type { Passage } from "./queries.ts";

/** A type, not an interface, because promptfoo asks for one with an index signature. */
export type Scores = {
  /** 1 if the first result has one of the passages, else 0. The average is the hit rate. */
  "hit@1": number;
  /** 1 if any result has one of the passages, else 0. */
  "hit@5": number;
  /** 1 / the place of the first result with a passage, or 0. The average is the MRR. */
  MRR: number;
};

/** The place, from 1, of the first result that has one of the passages; undefined if none has. */
export function findRank(
  results: Pick<SearchResult, "documentTitle" | "text">[],
  passages: Passage[],
): number | undefined {
  const index = results.findIndex(({ documentTitle, text }) =>
    passages.some(({ article, quote }) => article === documentTitle && text.includes(quote)),
  );
  return index === -1 ? undefined : index + 1;
}

/** Scores one query by the place of its first useful result, out of five. */
export function scoreRank(rank: number | undefined): Scores {
  return {
    "hit@1": rank === 1 ? 1 : 0,
    "hit@5": rank === undefined ? 0 : 1,
    MRR: rank === undefined ? 0 : 1 / rank,
  };
}
