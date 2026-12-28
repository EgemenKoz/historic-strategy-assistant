import { describe, expect, it, vi } from "vitest";
import type { KnownRevisions, SourceDocument } from "../source.ts";
import type { WikipediaClient } from "./client.ts";
import { createWikipediaSource } from "./source.ts";

const ARTICLES = [
  { id: "kursk", title: "Battle of Kursk" },
  { id: "crete", title: "Battle of Crete" },
];

/** A client on which every article is at revision 2. */
function fakeClient() {
  return {
    latestRevisions: vi.fn<WikipediaClient["latestRevisions"]>(
      async (titles) => new Map(titles.map((title) => [title, "2"])),
    ),
    fetchPage: vi.fn<WikipediaClient["fetchPage"]>(async (title) => ({
      title,
      url: `https://example.org/${encodeURIComponent(title)}`,
      revision: "2",
      extract: "Intro.\n\n\n== Battle ==\nText.\n\n\n== References ==\nA book.",
    })),
  };
}

/** Every document the source yields for the given revisions on disk. */
async function fetchAll(client: WikipediaClient, known: KnownRevisions) {
  const documents: SourceDocument[] = [];
  for await (const document of createWikipediaSource(client, ARTICLES).fetchChanged(known)) {
    documents.push(document);
  }
  return documents;
}

describe("createWikipediaSource", () => {
  it("returns cleaned articles with their provenance", async () => {
    const documents = await fetchAll(fakeClient(), new Map());

    expect(documents.map(({ id }) => id)).toEqual(["kursk", "crete"]);
    expect(documents[0]).toEqual({
      id: "kursk",
      title: "Battle of Kursk",
      url: "https://example.org/Battle%20of%20Kursk",
      license: "CC BY-SA 4.0",
      revision: "2",
      retrievedAt: expect.any(Date),
      content: "Intro.\n\n## Battle\n\nText.",
    });
  });

  it("downloads only articles whose revision changed", async () => {
    const client = fakeClient();
    const known = new Map([
      ["kursk", "2"],
      ["crete", "1"],
    ]);
    const documents = await fetchAll(client, known);

    expect(documents.map(({ id }) => id)).toEqual(["crete"]);
    expect(client.fetchPage.mock.calls).toEqual([["Battle of Crete"]]);
  });

  it("hands over each article before downloading the next", async () => {
    const client = fakeClient();
    for await (const { id } of createWikipediaSource(client, ARTICLES).fetchChanged(new Map())) {
      expect(id).toBe("kursk");
      break;
    }
    expect(client.fetchPage).toHaveBeenCalledOnce();
  });
});
