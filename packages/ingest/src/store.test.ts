import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SourceDocument } from "./source.ts";
import { formatDocument, parseDocument, readRevisions, writeDocument } from "./store.ts";

const KURSK: SourceDocument = {
  id: "battle-of-kursk",
  title: "Battle of Kursk",
  url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  license: "CC BY-SA 4.0",
  revision: "101",
  retrievedAt: new Date("2026-12-28T12:00:00.000Z"),
  content: "Intro.\n\n## Background\n\nText.",
};

describe("formatDocument", () => {
  it("writes the provenance as front matter above the text", () => {
    expect(formatDocument(KURSK)).toBe(`---
title: "Battle of Kursk"
url: "https://en.wikipedia.org/wiki/Battle_of_Kursk"
license: "CC BY-SA 4.0"
revision: "101"
retrievedAt: "2026-12-28T12:00:00.000Z"
---

Intro.

## Background

Text.
`);
  });
});

describe("parseDocument", () => {
  it("reads back exactly what formatDocument wrote", () => {
    const tricky = { ...KURSK, title: 'Kursk: "Citadel"', content: "Before.\n\n---\n\nAfter." };
    expect(parseDocument(tricky.id, formatDocument(tricky))).toEqual(tricky);
  });

  it("rejects a file without front matter, naming it", () => {
    expect(() => parseDocument("notes", "Just text.\n")).toThrow("notes.md has no front matter");
  });

  it("rejects front matter with a missing field", () => {
    const file = formatDocument(KURSK).replace(/^revision: .*\n/m, "");
    expect(() => parseDocument(KURSK.id, file)).toThrow("revision");
  });
});

describe("a directory of documents", () => {
  let directory: string;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "hsa-ingest-"));
  });
  afterEach(async () => {
    await rm(directory, { recursive: true });
  });

  it("has no revisions when empty", async () => {
    expect(await readRevisions(directory)).toEqual(new Map());
  });

  it("keeps the latest version of each document and leaves no temporary files", async () => {
    await writeDocument(directory, KURSK);
    await writeDocument(directory, { ...KURSK, id: "battle-of-crete", revision: "7" });
    await writeDocument(directory, { ...KURSK, revision: "102" });

    expect(await readRevisions(directory)).toEqual(
      new Map([
        ["battle-of-crete", "7"],
        ["battle-of-kursk", "102"],
      ]),
    );
    expect((await readdir(directory)).sort()).toEqual(["battle-of-crete.md", "battle-of-kursk.md"]);
  });

  it("ignores what an interrupted write left behind", async () => {
    await writeFile(join(directory, "battle-of-kursk.md.tmp"), "---\ntitle:");
    expect(await readRevisions(directory)).toEqual(new Map());
  });
});
