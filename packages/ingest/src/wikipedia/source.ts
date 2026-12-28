import type { Source } from "../source.ts";
import type { WikipediaArticle } from "./articles.ts";
import { cleanExtract } from "./clean.ts";
import type { WikipediaClient } from "./client.ts";

/** English Wikipedia's text license; the same for every article. */
const LICENSE = "CC BY-SA 4.0";

/** Fetches the listed articles that are new or were edited since the last run. */
export function createWikipediaSource(
  client: WikipediaClient,
  articles: readonly WikipediaArticle[],
): Source {
  return {
    name: "wikipedia",
    async *fetchChanged(known) {
      // One cheap request decides which articles need a download at all.
      const latest = await client.latestRevisions(articles.map(({ title }) => title));

      for (const { id, title } of articles) {
        const knownRevision = known.get(id);
        if (knownRevision !== undefined && knownRevision === latest.get(title)) {
          continue;
        }
        const page = await client.fetchPage(title);
        yield {
          id,
          title: page.title,
          url: page.url,
          license: LICENSE,
          // From the page itself: it may have been edited since latestRevisions was asked.
          revision: page.revision,
          retrievedAt: new Date(),
          content: cleanExtract(page.extract),
        };
      }
    },
  };
}
