import { describe, expect, expectTypeOf, it } from "vitest";
import type { z } from "zod";
import { AiEnvSchema, DbEnvSchema, parseEnv } from "./env.ts";

type Source = Record<string, string | undefined>;

/** Message of the error parseEnv throws; fails the test if the source is accepted. */
function errorMessage(schema: z.ZodType, source: Source): string {
  try {
    parseEnv(schema, source);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected the environment to be rejected");
}

describe("DbEnvSchema", () => {
  const PASSWORD = "s3cret-pass";
  const VALID_URL = `postgres://hsa:${PASSWORD}@127.0.0.1:5432/hsa`;

  describe("accepts", () => {
    it("a postgres:// URL", () => {
      expect(parseEnv(DbEnvSchema, { DATABASE_URL: VALID_URL })).toEqual({
        DATABASE_URL: VALID_URL,
      });
    });

    it("a postgresql:// URL", () => {
      const url = `postgresql://hsa:${PASSWORD}@127.0.0.1:5432/hsa`;
      expect(parseEnv(DbEnvSchema, { DATABASE_URL: url }).DATABASE_URL).toBe(url);
    });

    it("and drops variables the schema does not declare, AI settings included", () => {
      const env = parseEnv(DbEnvSchema, {
        DATABASE_URL: VALID_URL,
        PATH: "/usr/bin",
        LLM_PROVIDER: "ollama",
      });
      expect(Object.keys(env)).toEqual(["DATABASE_URL"]);
    });
  });

  describe("rejects", () => {
    it("a missing DATABASE_URL and says how to fix it", () => {
      const message = errorMessage(DbEnvSchema, {});
      expect(message).toContain("DATABASE_URL");
      expect(message).toContain("Missing; copy .env.example to .env");
    });

    it.each([
      ["an empty string", ""],
      ["text that is not a URL", "not-a-url"],
      ["another protocol", "https://example.com/db"],
    ])("%s", (_label, value) => {
      expect(errorMessage(DbEnvSchema, { DATABASE_URL: value })).toContain(
        "Must be a postgres:// or postgresql:// URL",
      );
    });

    it("without leaking the value into the error message", () => {
      // Valid URL syntax, wrong protocol: the password must not reach logs.
      const message = errorMessage(DbEnvSchema, {
        DATABASE_URL: `mysql://hsa:${PASSWORD}@127.0.0.1:3306/hsa`,
      });
      expect(message).not.toContain(PASSWORD);
    });
  });
});

describe("AiEnvSchema", () => {
  const API_KEY = "AIza-test-key-do-not-log";
  const OLLAMA: Source = {
    LLM_PROVIDER: "ollama",
    LLM_MODEL: "qwen3:4b-thinking-2507-q4_K_M",
    EMBEDDING_MODEL: "nomic-embed-text",
  };
  const GEMINI: Source = {
    LLM_PROVIDER: "gemini",
    LLM_MODEL: "gemini-model",
    EMBEDDING_MODEL: "gemini-embedding-model",
    GOOGLE_GENERATIVE_AI_API_KEY: API_KEY,
  };

  describe("accepts", () => {
    it("Ollama, defaulting OLLAMA_BASE_URL to the native install's address", () => {
      expect(parseEnv(AiEnvSchema, OLLAMA)).toEqual({
        ...OLLAMA,
        OLLAMA_BASE_URL: "http://127.0.0.1:11434",
      });
    });

    it("Ollama on another host", () => {
      const url = "http://gpu-box:11434";
      // The result is a union, so read the URL through toMatchObject rather than narrowing.
      expect(parseEnv(AiEnvSchema, { ...OLLAMA, OLLAMA_BASE_URL: url })).toMatchObject({
        OLLAMA_BASE_URL: url,
      });
    });

    it("Gemini with an API key", () => {
      expect(parseEnv(AiEnvSchema, GEMINI)).toEqual(GEMINI);
    });

    it("Ollama and drops a Gemini API key it does not need", () => {
      const env = parseEnv(AiEnvSchema, { ...OLLAMA, GOOGLE_GENERATIVE_AI_API_KEY: API_KEY });
      expect(env).not.toHaveProperty("GOOGLE_GENERATIVE_AI_API_KEY");
    });

    it("and narrows the type by provider, so the key needs no undefined check", () => {
      const env = parseEnv(AiEnvSchema, GEMINI);
      if (env.LLM_PROVIDER === "gemini") {
        // Checked by tsc at typecheck time; a no-op when the test runs.
        expectTypeOf(env.GOOGLE_GENERATIVE_AI_API_KEY).toEqualTypeOf<string>();
      }
    });
  });

  describe("rejects", () => {
    it("a missing LLM_PROVIDER and says how to fix it", () => {
      const { LLM_PROVIDER: _, ...withoutProvider } = OLLAMA;
      const message = errorMessage(AiEnvSchema, withoutProvider);
      expect(message).toContain("LLM_PROVIDER");
      expect(message).toContain("Missing; copy .env.example to .env");
    });

    it("an unknown provider", () => {
      expect(errorMessage(AiEnvSchema, { ...OLLAMA, LLM_PROVIDER: "openai" })).toContain(
        'Must be "ollama" or "gemini"',
      );
    });

    it("Gemini without an API key", () => {
      const { GOOGLE_GENERATIVE_AI_API_KEY: _, ...withoutKey } = GEMINI;
      expect(errorMessage(AiEnvSchema, withoutKey)).toContain(
        "Required when LLM_PROVIDER is gemini",
      );
    });

    it.each(["LLM_MODEL", "EMBEDDING_MODEL"])("a missing %s", (name) => {
      const message = errorMessage(AiEnvSchema, { ...OLLAMA, [name]: undefined });
      expect(message).toContain(name);
      expect(message).toContain("Missing; copy .env.example to .env");
    });

    it.each(["LLM_MODEL", "EMBEDDING_MODEL"])("a blank %s", (name) => {
      expect(errorMessage(AiEnvSchema, { ...OLLAMA, [name]: "   " })).toContain(
        "Must not be empty",
      );
    });

    it("an OLLAMA_BASE_URL that is not http(s)", () => {
      expect(errorMessage(AiEnvSchema, { ...OLLAMA, OLLAMA_BASE_URL: "ftp://gpu-box" })).toContain(
        "Must be an http:// or https:// URL",
      );
    });

    it("without leaking the API key into the error message", () => {
      // Guards against a future error map that echoes the input.
      const message = errorMessage(AiEnvSchema, { ...GEMINI, LLM_MODEL: "" });
      expect(message).not.toContain(API_KEY);
    });
  });
});
