/**
 * Takes a source from its website to searchable rows, in two steps:
 *
 * 1. Fetch: saves new or changed texts to data/raw/<source>/ as Markdown.
 * 2. Load: chunks every saved text, embeds what is new and stores it in Postgres. It reads
 *    the files, not what was just fetched, so it also completes an earlier run that failed.
 *
 * Run with `pnpm ingest --source=wikipedia`. Add `--force` to download everything again, which
 * is needed after a change to the cleaning rules: revisions only tell whether the source
 * changed. Any error is thrown, so Node prints it and exits with code 1; documents finished
 * before it are kept, and the next run continues from there.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { createAi } from "@hsa/ai";
import { createDb } from "@hsa/db";
import { AiEnvSchema, DbEnvSchema, parseEnv } from "@hsa/env";
import { loadDocument } from "./load.ts";
import type { Source } from "./source.ts";
import { readDocuments, writeDocument } from "./store.ts";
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

// Checked before the download, so that a missing variable does not show up minutes later.
const ai = createAi(parseEnv(AiEnvSchema, process.env));
const { DATABASE_URL } = parseEnv(DbEnvSchema, process.env);

const directory = resolve(RAW_DATA, source.name);
await mkdir(directory, { recursive: true });
await fetchDocuments(source, directory, args.force);
await loadDocuments(source, directory);

async function fetchDocuments(source: Source, directory: string, force: boolean) {
  const known = force ? [] : await readDocuments(directory);
  const revisions = new Map(known.map(({ id, revision }) => [id, revision]));

  let saved = 0;
  for await (const document of source.fetchChanged(revisions)) {
    await writeDocument(directory, document);
    saved += 1;
    console.log(`Fetched ${document.id} (${document.content.length} characters)`);
  }
  console.log(`Fetched ${saved} new or changed documents.`);
}

async function loadDocuments(source: Source, directory: string) {
  const db = createDb(DATABASE_URL);
  const documents = { added: 0, updated: 0, unchanged: 0 };
  const chunks = { embedded: 0, reused: 0 };
  try {
    for (const document of await readDocuments(directory)) {
      const { status, embedded, reused } = await loadDocument(db, ai, source.name, document);
      documents[status] += 1;
      chunks.embedded += embedded;
      chunks.reused += reused;
      if (status !== "unchanged") {
        console.log(`Loaded ${document.id}: ${embedded} chunks embedded, ${reused} reused`);
      }
    }
  } finally {
    // Close the pool even on failure; otherwise open connections keep Node from exiting.
    await db.$client.end();
  }
  console.log(
    `Documents: ${documents.added} added, ${documents.updated} updated, ${documents.unchanged} unchanged.\n` +
      `Chunks: ${chunks.embedded} embedded, ${chunks.reused} reused.`,
  );
}
