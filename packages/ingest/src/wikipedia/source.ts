import type { Source } from "../source.ts";
import type { WikipediaArticle } from "./articles.ts";
import { cleanExtract, countHeadings } from "./clean.ts";
import type { WikipediaClient, WikipediaPage } from "./client.ts";
import { infoboxFigures } from "./infobox.ts";
import { articleTables } from "./tables.ts";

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
        const html = await client.fetchHtml(page.revision);
        yield {
          id,
          title: page.title,
          url: page.url,
          license: LICENSE,
          // From the page itself: it may have been edited since latestRevisions was asked.
          revision: page.revision,
          retrievedAt: new Date(),
          content: toContent(page, html),
        };
      }
    },
  };
}

/** Combines the article's prose with the figures and tables that only its HTML has. */
function toContent({ title, extract }: WikipediaPage, html: string): string {
  const { tables, headingCount } = articleTables(html);
  // Tables are placed by counting headings, so a difference would put them, unnoticed, under
  // the wrong one. Better no document than casualty figures for another battle.
  if (tables.size > 0 && countHeadings(extract) !== headingCount) {
    throw new Error(
      `${title}: the text has ${countHeadings(extract)} headings but the HTML ${headingCount}, so its tables cannot be placed`,
    );
  }
  return insertAfterIntro(cleanExtract(extract, tables), infoboxFigures(html));
}

/** Puts a section before the article's first heading, or at the end if it has no headings. */
function insertAfterIntro(markdown: string, section: string): string {
  const firstHeading = markdown.search(/^## /m);
  const introEnd = firstHeading === -1 ? markdown.length : firstHeading;
  return [markdown.slice(0, introEnd), section, markdown.slice(introEnd)]
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .join("\n\n");
}
