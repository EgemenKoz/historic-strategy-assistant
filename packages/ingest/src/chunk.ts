import { createHash } from "node:crypto";
import { parseSections, type Section } from "./sections.ts";

/** Small enough to be about one thing, so that a question matches it precisely. */
const CHILD_TOKENS = 250;
/** Large enough to answer from, small enough that several fit in a prompt. */
const PARENT_TOKENS = 800;

/**
 * The piece of a document that is embedded and searched. Chunks with the same parentIndex
 * form, in order, the longer text that the model reads when one of them matches.
 */
export interface Chunk {
  chunkIndex: number;
  parentIndex: number;
  /** Where the text stands, e.g. "Battle of Kursk > Prelude". */
  headingPath: string;
  /** Markdown, without its heading. */
  content: string;
  /** Estimate for searchText. */
  tokenCount: number;
  /** SHA-256 of searchText: while it is the same, the embedding is too. */
  contentHash: string;
}

type Child = Pick<Chunk, "headingPath" | "content">;

/**
 * Splits a document at its own boundaries. Text is only ever divided between blocks, never
 * inside a paragraph, list or table, so the token limits are targets: a chunk can be longer.
 */
export function chunkDocument(title: string, markdown: string): Chunk[] {
  const parents = toParents(parseSections(title, markdown));
  return parents
    .flatMap((children, parentIndex) => children.map((child) => ({ ...child, parentIndex })))
    .map((child, chunkIndex) => {
      const text = searchText(child);
      return {
        ...child,
        chunkIndex,
        tokenCount: estimateTokens(text),
        contentHash: createHash("sha256").update(text).digest("hex"),
      };
    });
}

/**
 * The text to embed for a chunk. It starts with the heading path, because "- 780,900 men"
 * alone does not say which battle or side it is about.
 */
export function searchText({ headingPath, content }: Child): string {
  return `${headingPath}\n\n${content}`;
}

/**
 * Groups a section's children into parents. A section that fits is one parent together with
 * its subsections, so that the strength of both sides is read together. Otherwise its own
 * text and each subsection are grouped separately.
 */
function toParents(section: Section): Child[][] {
  const all = allChildren(section);
  if (sum(all.map(childTokens)) <= PARENT_TOKENS) {
    return all.length > 0 ? [all] : [];
  }
  return [
    ...splitEvenly(ownChildren(section), childTokens, PARENT_TOKENS),
    ...section.subsections.flatMap(toParents),
  ];
}

function allChildren(section: Section): Child[] {
  return [...ownChildren(section), ...section.subsections.flatMap(allChildren)];
}

function ownChildren({ headingPath, blocks }: Section): Child[] {
  return splitEvenly(joinLeadIns(blocks), estimateTokens, CHILD_TOKENS).map((group) => ({
    headingPath: headingPath.join(" > "),
    content: group.join("\n\n"),
  }));
}

/**
 * Joins a block to the next one if it only introduces it: "Zhukov wrote:" before a quotation,
 * or the caption of a table, which unlike a sentence does not end with a full stop.
 */
function joinLeadIns(blocks: string[]): string[] {
  const joined: string[] = [];
  for (const block of blocks) {
    const previous = joined.at(-1);
    const isCaption = block.startsWith("|") && previous !== undefined && !/[.!?|]$/.test(previous);
    if (previous?.endsWith(":") || isCaption) {
      joined[joined.length - 1] = `${previous}\n\n${block}`;
    } else {
      joined.push(block);
    }
  }
  return joined;
}

/**
 * Divides items, in order, into groups of about equal size. Filling each group up to the
 * limit instead would leave a scrap at the end: 850 tokens would become 800 and 50.
 */
function splitEvenly<T>(items: T[], sizeOf: (item: T) => number, limit: number): T[][] {
  const total = sum(items.map(sizeOf));
  const groups: T[][] = Array.from({ length: Math.ceil(total / limit) }, () => []);
  let before = 0;
  for (const item of items) {
    // An item belongs to the group that its middle falls in.
    const middle = before + sizeOf(item) / 2;
    groups[Math.floor((middle / total) * groups.length)]?.push(item);
    before += sizeOf(item);
  }
  // One long item can span more than one group and leave the others empty.
  return groups.filter((group) => group.length > 0);
}

/**
 * About four characters per token. An estimate, because every embedding model counts
 * differently. nomic-embed-text needs fewer tokens than this for prose and more for tables,
 * up to twice as many, which is still below its limit of 2048 for the chunks made here.
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function childTokens({ content }: Child): number {
  return estimateTokens(content);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
