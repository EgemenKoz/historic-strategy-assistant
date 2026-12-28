import { type CheerioAPI, load } from "cheerio";

/** Reference marks, footnotes, "citation needed" tags, inline CSS and location maps. */
const NOISE = "sup.reference, sup.citation, sup.noprint, style, .locmap, .switcher-container";

/** Parses an article's HTML and removes what is not part of its content. */
export function loadArticle(html: string): CheerioAPI {
  const $ = load(html);
  $(NOISE).remove();
  return $;
}
