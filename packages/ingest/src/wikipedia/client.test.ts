import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWikipediaClient } from "./client.ts";

const KURSK = { title: "Battle of Kursk", lastrevid: 101 };
const KURSK_PAGE = {
  ...KURSK,
  canonicalurl: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
  extract: "The Battle of Kursk was fought in 1943.",
};

const ok = (query: object) => Response.json({ query });
const busy = (headers: Record<string, string> = {}) =>
  new Response("You are making too many requests to the API.", { status: 429, headers });

/** A client whose requests get the given responses in order, and the time of each request. */
function setup(...responses: Response[]) {
  const sentAt: number[] = [];
  const fetch = vi.fn<typeof globalThis.fetch>(async () => {
    sentAt.push(Date.now());
    const response = responses.shift();
    if (!response) {
      throw new Error("unexpected request");
    }
    return response;
  });
  return { client: createWikipediaClient(fetch), fetch, sentAt };
}

/** Runs a call to its end, skipping the pauses; returns its error instead of throwing. */
async function settle<T>(call: Promise<T>): Promise<T | Error> {
  const settled = call.catch((error: Error) => error);
  await vi.runAllTimersAsync();
  return settled;
}

describe("createWikipediaClient", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks for all revisions in one request that names the project", async () => {
    const { client, fetch } = setup(
      ok({ pages: [{ title: "Battle of Crete", lastrevid: 202 }, KURSK] }),
    );

    expect(await settle(client.latestRevisions(["Battle of Kursk", "Battle of Crete"]))).toEqual(
      new Map([
        ["Battle of Kursk", "101"],
        ["Battle of Crete", "202"],
      ]),
    );
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(new URL(String(url)).searchParams.get("titles")).toBe("Battle of Kursk|Battle of Crete");
    expect(new Headers(init?.headers).get("user-agent")).toContain("historic-strategy-assistant");
  });

  it("keeps the requested title as the key when the page was renamed", async () => {
    const { client } = setup(
      ok({
        normalized: [{ from: "kursk battle", to: "Kursk battle" }],
        redirects: [{ from: "Kursk battle", to: "Battle of Kursk" }],
        pages: [KURSK],
      }),
    );
    expect(await settle(client.latestRevisions(["kursk battle"]))).toEqual(
      new Map([["kursk battle", "101"]]),
    );
  });

  it("names the title that does not exist", async () => {
    const { client } = setup(ok({ pages: [{ title: "Battle of Nowhere", missing: true }] }));
    expect(await settle(client.latestRevisions(["Battle of Nowhere"]))).toEqual(
      new Error('Wikipedia has no page titled "Battle of Nowhere"'),
    );
  });

  it("returns a page's text with its address and revision", async () => {
    const { client } = setup(ok({ pages: [KURSK_PAGE] }));
    expect(await settle(client.fetchPage("Battle of Kursk"))).toEqual({
      title: "Battle of Kursk",
      url: "https://en.wikipedia.org/wiki/Battle_of_Kursk",
      revision: "101",
      extract: "The Battle of Kursk was fought in 1943.",
    });
  });

  it("returns the HTML of exactly the revision asked for", async () => {
    const { client, fetch } = setup(Response.json({ parse: { text: "<p>Kursk</p>" } }));
    expect(await settle(client.fetchHtml("101"))).toBe("<p>Kursk</p>");
    const params = new URL(String(fetch.mock.calls[0]?.[0])).searchParams;
    expect(params.get("action")).toBe("parse");
    expect(params.get("oldid")).toBe("101");
  });

  it("rejects a response without the expected fields", async () => {
    const { client } = setup(Response.json({ parse: {} }));
    expect(await settle(client.fetchHtml("101"))).toBeInstanceOf(Error);
  });

  it("pauses between requests", async () => {
    const { client, sentAt } = setup(ok({ pages: [KURSK] }), ok({ pages: [KURSK_PAGE] }));
    await settle(client.latestRevisions(["Battle of Kursk"]));
    await settle(client.fetchPage("Battle of Kursk"));
    expect(sentAt).toEqual([0, 6_000]);
  });

  it("waits as long as Retry-After says, then tries again", async () => {
    const { client, sentAt } = setup(busy({ "retry-after": "45" }), ok({ pages: [KURSK_PAGE] }));
    expect(await settle(client.fetchPage("Battle of Kursk"))).toMatchObject({ revision: "101" });
    expect(sentAt).toEqual([0, 45_000]);
  });

  it("retries when the servers lag, which the API reports with HTTP 200", async () => {
    const lagged = Response.json({ error: { code: "maxlag", info: "Waiting for a server" } });
    const { client, sentAt } = setup(lagged, ok({ pages: [KURSK_PAGE] }));
    expect(await settle(client.fetchPage("Battle of Kursk"))).toMatchObject({ revision: "101" });
    expect(sentAt).toEqual([0, 30_000]);
  });

  it("gives up after three attempts", async () => {
    const { client, fetch } = setup(busy(), busy(), busy());
    expect(await settle(client.fetchPage("Battle of Kursk"))).toEqual(
      new Error("Wikipedia is still busy after 3 attempts; try again later"),
    );
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("gives up at once when told to wait for very long", async () => {
    const { client, fetch } = setup(busy({ "retry-after": "3600" }));
    expect(await settle(client.fetchPage("Battle of Kursk"))).toEqual(
      new Error("Wikipedia asked to wait 3600 s; try again later"),
    );
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("does not retry an error that waiting cannot fix", async () => {
    const { client, fetch } = setup(
      Response.json({ error: { code: "badvalue", info: "Unrecognized value" } }),
    );
    expect(await settle(client.fetchPage("Battle of Kursk"))).toEqual(
      new Error("Wikipedia API error badvalue: Unrecognized value"),
    );
    expect(fetch).toHaveBeenCalledOnce();
  });
});
