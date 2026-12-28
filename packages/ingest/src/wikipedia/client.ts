import { z } from "zod";

const API_URL = "https://en.wikipedia.org/w/api.php";
/** Wikimedia asks automated clients to say what they are and where to find out more. */
const USER_AGENT =
  "historic-strategy-assistant/0.1 (+https://github.com/EgemenKoz/historic-strategy-assistant)";

/** Pause between requests. At 1 s Wikipedia answered 429 after about ten; 6 s was accepted. */
const REQUEST_INTERVAL_MS = 6_000;
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
/** Wait before a retry when the response does not say how long. */
const DEFAULT_RETRY_MS = 30_000;
/** Give up rather than wait longer than this: the next run continues where this one stopped. */
const MAX_RETRY_MS = 120_000;

const RenameSchema = z.object({ from: z.string(), to: z.string() });

/** The fields this client reads; Zod drops the rest. */
const PageSchema = z.object({
  title: z.string(),
  // Absent when the page does not exist.
  lastrevid: z.number().optional(),
  // Present only when asked for.
  canonicalurl: z.string().optional(),
  extract: z.string().optional(),
});
type Page = z.infer<typeof PageSchema>;

const QuerySchema = z.object({
  query: z.object({
    normalized: z.array(RenameSchema).default([]),
    redirects: z.array(RenameSchema).default([]),
    pages: z.array(PageSchema),
  }),
});
type QueryResult = z.infer<typeof QuerySchema>["query"];

const ParseSchema = z.object({ parse: z.object({ text: z.string() }) });

/** MediaWiki reports its own errors with HTTP 200, so any response may have this shape. */
const ErrorSchema = z.object({ error: z.object({ code: z.string(), info: z.string() }) });

export interface WikipediaPage {
  title: string;
  url: string;
  revision: string;
  /** Plain text with wiki headings, as cleanExtract expects it. */
  extract: string;
}

export interface WikipediaClient {
  /** Current revision of each title, in one request (the API allows up to 50 titles). */
  latestRevisions(titles: readonly string[]): Promise<Map<string, string>>;
  fetchPage(title: string): Promise<WikipediaPage>;
  /**
   * The article as rendered HTML, for the infobox and tables that extracts leave out. Takes
   * a revision, not a title, so the figures always match the text they are added to.
   */
  fetchHtml(revision: string): Promise<string>;
}

/**
 * A MediaWiki API client that keeps to Wikimedia's etiquette: it names itself, sends one
 * request at a time with a pause in between, and waits as long as it is told to when the
 * servers are busy. Call it sequentially; `fetch` is a parameter so tests need no network.
 */
export function createWikipediaClient(
  fetch: typeof globalThis.fetch = globalThis.fetch,
): WikipediaClient {
  let nextRequestAt = 0;

  /** Sends one request. Returns undefined, after scheduling the wait, if it should be retried. */
  async function attempt<S extends z.ZodType>(
    url: URL,
    schema: S,
  ): Promise<z.infer<S> | undefined> {
    await sleep(nextRequestAt - Date.now());
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    nextRequestAt = Date.now() + REQUEST_INTERVAL_MS;

    // Check the status before parsing: a 429 has a plain-text body, not JSON.
    if (response.status === 429 || response.status === 503) {
      nextRequestAt = Date.now() + retryDelay(response);
      return undefined;
    }
    if (!response.ok) {
      throw new Error(`Wikipedia answered HTTP ${response.status}`);
    }
    const body: unknown = await response.json();
    const failure = ErrorSchema.safeParse(body);
    if (!failure.success) {
      return schema.parse(body);
    }
    const { code, info } = failure.data.error;
    if (code === "maxlag") {
      nextRequestAt = Date.now() + retryDelay(response);
      return undefined;
    }
    throw new Error(`Wikipedia API error ${code}: ${info}`);
  }

  /** Sends a request, again if the servers are busy, and validates the response. */
  async function request<S extends z.ZodType>(
    schema: S,
    params: Record<string, string>,
  ): Promise<z.infer<S>> {
    const url = new URL(API_URL);
    url.search = new URLSearchParams({
      format: "json",
      formatversion: "2",
      // Asks the servers to refuse the request when they are behind; it is not urgent.
      maxlag: "5",
      ...params,
    }).toString();

    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      const body = await attempt(url, schema);
      if (body !== undefined) {
        return body;
      }
    }
    throw new Error(`Wikipedia is still busy after ${MAX_ATTEMPTS} attempts; try again later`);
  }

  /** Returns the page for each requested title, following renames. */
  async function query(
    titles: readonly string[],
    params: Record<string, string>,
  ): Promise<Map<string, Page>> {
    const body = await request(QuerySchema, {
      action: "query",
      redirects: "1",
      titles: titles.join("|"),
      ...params,
    });
    return matchPages(titles, body.query);
  }

  return {
    async latestRevisions(titles) {
      const pages = await query(titles, { prop: "info" });
      return new Map([...pages].map(([title, page]) => [title, String(page.lastrevid)]));
    },

    async fetchPage(title) {
      const pages = await query([title], {
        prop: "extracts|info",
        inprop: "url",
        explaintext: "1",
        exsectionformat: "wiki",
      });
      const page = pages.get(title);
      if (!page?.canonicalurl || !page.extract) {
        throw new Error(`Wikipedia returned no text for "${title}"`);
      }
      return {
        title: page.title,
        url: page.canonicalurl,
        revision: String(page.lastrevid),
        extract: page.extract,
      };
    },

    async fetchHtml(revision) {
      const body = await request(ParseSchema, {
        action: "parse",
        oldid: revision,
        prop: "text",
        disableeditsection: "1",
        disablelimitreport: "1",
      });
      return body.parse.text;
    },
  };
}

/**
 * Pairs requested titles with pages. The API returns pages in its own order and under their
 * current titles, and lists separately how it got from one to the other.
 */
function matchPages(titles: readonly string[], result: QueryResult): Map<string, Page> {
  const normalized = new Map(result.normalized.map(({ from, to }) => [from, to]));
  const redirects = new Map(result.redirects.map(({ from, to }) => [from, to]));
  const pages = new Map(result.pages.map((page) => [page.title, page]));

  return new Map(
    titles.map((title) => {
      const normalTitle = normalized.get(title) ?? title;
      const page = pages.get(redirects.get(normalTitle) ?? normalTitle);
      if (page?.lastrevid === undefined) {
        throw new Error(`Wikipedia has no page titled "${title}"`);
      }
      return [title, page];
    }),
  );
}

/** Milliseconds to wait before retrying, from the Retry-After header when it has seconds. */
function retryDelay(response: Response): number {
  const seconds = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
  const delay = Number.isNaN(seconds) ? DEFAULT_RETRY_MS : seconds * 1000;
  if (delay > MAX_RETRY_MS) {
    throw new Error(`Wikipedia asked to wait ${seconds} s; try again later`);
  }
  return Math.max(delay, REQUEST_INTERVAL_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}
