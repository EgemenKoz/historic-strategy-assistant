import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.ts";

const PASSWORD = "s3cret-pass";
const VALID_URL = `postgres://hsa:${PASSWORD}@127.0.0.1:5432/hsa`;

/** Message of the error parseEnv throws for this source; fails the test if it does not throw. */
function errorMessage(source: Record<string, string | undefined>): string {
  try {
    parseEnv(source);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected the environment to be rejected");
}

describe("parseEnv", () => {
  describe("accepts", () => {
    it("a postgres:// URL", () => {
      expect(parseEnv({ DATABASE_URL: VALID_URL })).toEqual({ DATABASE_URL: VALID_URL });
    });

    it("a postgresql:// URL", () => {
      const url = `postgresql://hsa:${PASSWORD}@127.0.0.1:5432/hsa`;
      expect(parseEnv({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
    });

    it("and drops variables the schema does not declare", () => {
      const env = parseEnv({ DATABASE_URL: VALID_URL, PATH: "/usr/bin", HOME: "/home/user" });
      expect(Object.keys(env)).toEqual(["DATABASE_URL"]);
    });
  });

  describe("rejects", () => {
    it("a missing DATABASE_URL and says how to fix it", () => {
      const message = errorMessage({});
      expect(message).toContain("DATABASE_URL");
      expect(message).toContain("Missing; copy .env.example to .env");
    });

    it.each([
      ["an empty string", ""],
      ["text that is not a URL", "not-a-url"],
      ["another protocol", "https://example.com/db"],
    ])("%s", (_label, value) => {
      expect(errorMessage({ DATABASE_URL: value })).toContain(
        "Must be a postgres:// or postgresql:// URL",
      );
    });

    it("without leaking the value into the error message", () => {
      // Valid URL syntax, wrong protocol: the password must not reach logs.
      const message = errorMessage({ DATABASE_URL: `mysql://hsa:${PASSWORD}@127.0.0.1:3306/hsa` });
      expect(message).not.toContain(PASSWORD);
    });
  });
});
