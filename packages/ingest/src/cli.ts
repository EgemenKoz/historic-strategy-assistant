/**
 * Downloads a source's texts to data/raw/<source>/ as Markdown, skipping unchanged ones.
 *
 * Run with `pnpm ingest --source=wikipedia`. Add `--force` to download everything again, which
 * is needed after a change to the cleaning rules: revisions only tell whether the source
 * changed. Any error is thrown, so Node prints it and exits with code 1; documents saved
 * before it are kept, and the next run continues from there.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import type { Source } from "./source.ts";
import { readRevisions, writeDocument } from "./store.ts";
import { WIKIPEDIA_ARTICLES } from "./wikipedia/articles.ts";
import { createWikipediaClient } from "./wikipedia/client.ts";
import { createWikipediaSource } from "./wikipedia/source.ts";

const RAW_DATA = resolve(import.meta.dirname, "../../../data/raw");

const SOURCES: readonly Source[] = [
  createWikipediaSource(createWikipediaClient(), WIKIPEDIA_ARTICLES),
];

const { values: args } = parseArgs({
  options: {
    source: { type: "string" },
    force: { type: "boolean", default: false },
  },
});

const source = SOURCES.find(({ name }) => name === args.source);
if (!source) {
  const names = SOURCES.map(({ name }) => name).join(", ");
  throw new Error(`Pass --source=<name>; available: ${names}`);
}

const directory = resolve(RAW_DATA, source.name);
await mkdir(directory, { recursive: true });
const known = args.force ? new Map() : await readRevisions(directory);

let saved = 0;
for await (const document of source.fetchChanged(known)) {
  await writeDocument(directory, document);
  saved += 1;
  console.log(`Saved ${document.id} (${document.content.length} characters)`);
}
console.log(saved === 0 ? "Nothing changed." : `${saved} documents saved to ${directory}`);
