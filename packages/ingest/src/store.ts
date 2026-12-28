import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { z } from "zod";
import type { KnownRevisions, SourceDocument } from "./source.ts";

const EXTENSION = ".md";

/** The provenance block at the top of each file. */
const FrontMatterSchema = z.object({
  title: z.string(),
  url: z.url(),
  license: z.string(),
  revision: z.string(),
  retrievedAt: z.iso.datetime().transform((value) => new Date(value)),
});

/**
 * A document as a Markdown file with YAML front matter. The id is not repeated inside: it is
 * the file name. Values are written as JSON strings, which YAML also accepts, so a colon or
 * a quote in a title needs no special care and reading them back needs no YAML parser.
 */
export function formatDocument(document: SourceDocument): string {
  const { id: _, content, ...frontMatter } = document;
  const lines = Object.entries(frontMatter).map(
    ([key, value]) => `${key}: ${JSON.stringify(value)}`,
  );
  return `---\n${lines.join("\n")}\n---\n\n${content}\n`;
}

/** The inverse of formatDocument. Throws if the front matter is missing or incomplete. */
export function parseDocument(id: string, file: string): SourceDocument {
  const [, block, content] = /^---\n(.*?)\n---\n\n(.*)\n$/s.exec(file) ?? [];
  if (block === undefined || content === undefined) {
    throw new Error(`${id}${EXTENSION} has no front matter; delete it and ingest again`);
  }
  const entries = block.split("\n").map((line) => {
    const colon = line.indexOf(": ");
    return [line.slice(0, colon), JSON.parse(line.slice(colon + 2))];
  });
  return { id, ...FrontMatterSchema.parse(Object.fromEntries(entries)), content };
}

/** Reads which revision of each document the directory holds. */
export async function readRevisions(directory: string): Promise<KnownRevisions> {
  const names = (await readdir(directory)).filter((name) => name.endsWith(EXTENSION));
  const documents = await Promise.all(
    names.map(async (name) =>
      parseDocument(basename(name, EXTENSION), await readFile(join(directory, name), "utf8")),
    ),
  );
  return new Map(documents.map(({ id, revision }) => [id, revision]));
}

/**
 * Writes a document, replacing its older version. It goes to a temporary file first, because
 * a half-written file with a valid revision would be skipped as unchanged from then on;
 * a rename either happens completely or not at all.
 */
export async function writeDocument(directory: string, document: SourceDocument): Promise<void> {
  const path = join(directory, `${document.id}${EXTENSION}`);
  await writeFile(`${path}.tmp`, formatDocument(document));
  await rename(`${path}.tmp`, path);
}
