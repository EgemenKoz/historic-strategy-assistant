import { describe, expect, it, vi } from "vitest";
import type { KnownRevisions, SourceDocument } from "../source.ts";
import type { WikipediaClient } from "./client.ts";
import { createWikipediaSource } from "./source.ts";

const ARTICLES = [
  { id: "kursk", title: "Battle of Kursk" },
  { id: "crete", title: "Battle of Crete" },
];

const INFOBOX = `<table class="infobox"><tbody>
  <tr><th colspan="2">Belligerents</th></tr><tr><td>Germany</td><td>Soviet Union</td></tr>
  <tr><th colspan="2">Strength</th></tr><tr><td>780,900 men</td><td></td></tr>
</tbody></table>`;

/** The headings of the fake article below, with a table in the first section. */
const TABLE = '<table class="wikitable"><tr><th>Killed</th></tr><tr><td>426</td></tr></table>';
const BATTLE = `<div class="mw-heading"><h2>Battle</h2></div>${TABLE}`;
const REFERENCES = '<div class="mw-heading"><h2>References</h2></div>';

/** A client on which every article is at revision 2 and has no infobox. */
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
    fetchHtml: vi.fn<WikipediaClient["fetchHtml"]>(async () => ""),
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

  it("adds the infobox figures of the same revision after the introduction", async () => {
    const client = fakeClient();
    client.fetchHtml.mockResolvedValue(INFOBOX);
    const documents = await fetchAll(client, new Map([["crete", "2"]]));

    expect(client.fetchHtml.mock.calls).toEqual([["2"]]);
    expect(documents[0]?.content).toBe(
      [
        "Intro.",
        "## Strength and casualties",
        "### Strength: Germany",
        "- 780,900 men",
        "## Battle",
        "Text.",
      ].join("\n\n"),
    );
  });

  it("adds the figures at the end of an article without headings", async () => {
    const client = fakeClient();
    client.fetchPage.mockResolvedValue({
      title: "Battle of Kursk",
      url: "https://example.org/kursk",
      revision: "2",
      extract: "Intro.",
    });
    client.fetchHtml.mockResolvedValue(INFOBOX);
    const documents = await fetchAll(client, new Map([["crete", "2"]]));

    expect(documents[0]?.content).toMatch(/^Intro\.\n\n## Strength and casualties\n/);
  });

  it("adds tables to the section they are in", async () => {
    const client = fakeClient();
    client.fetchHtml.mockResolvedValue(BATTLE + REFERENCES);
    const [document] = await fetchAll(client, new Map([["crete", "2"]]));

    expect(document?.content).toBe("Intro.\n\n## Battle\n\nText.\n\n| Killed |\n| --- |\n| 426 |");
  });

  it("stops, naming the article, when text and HTML have different headings", async () => {
    const client = fakeClient();
    client.fetchHtml.mockResolvedValue(BATTLE);

    await expect(fetchAll(client, new Map())).rejects.toThrow(
      "Battle of Kursk: the text has 2 headings but the HTML 1",
    );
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
