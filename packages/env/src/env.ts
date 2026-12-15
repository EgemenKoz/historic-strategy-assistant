import { z } from "zod";

const MISSING = "Missing; copy .env.example to .env";

/**
 * Error map for a required variable: says how to fix a missing one, and otherwise keeps
 * Zod's default message (returning undefined). Env values are strings or undefined, so a
 * type error here always means the variable is absent.
 */
const requiredError = (issue: { input?: unknown }) =>
  issue.input === undefined ? MISSING : undefined;

/** Variables the database tools need: the migration script, drizzle-kit and the DB client. */
export const DbEnvSchema = z.object({
  DATABASE_URL: z
    .url({
      protocol: /^postgres(ql)?$/,
      // Never echo the input: a connection string contains the password.
      error: (issue) =>
        issue.input === undefined ? MISSING : "Must be a postgres:// or postgresql:// URL",
    })
    .describe("Postgres connection string, e.g. postgres://user:password@127.0.0.1:5432/db"),
});

const modelName = () => z.string({ error: requiredError }).trim().min(1, "Must not be empty");

/** Fields every provider needs. Model names differ per provider, so none has a default. */
const modelFields = {
  LLM_MODEL: modelName().describe("Chat model, e.g. qwen3:4b-thinking-2507-q4_K_M"),
  EMBEDDING_MODEL: modelName().describe("Embedding model; must return 768 dimensions"),
};

/**
 * Variables the AI layer needs. A discriminated union on LLM_PROVIDER: each branch lists
 * only what its provider uses, so the Gemini API key is required for Gemini and dropped
 * for Ollama, and TypeScript narrows the type once LLM_PROVIDER is checked.
 */
export const AiEnvSchema = z.discriminatedUnion(
  "LLM_PROVIDER",
  [
    z.object({
      LLM_PROVIDER: z.literal("ollama"),
      ...modelFields,
      OLLAMA_BASE_URL: z
        .url({ protocol: /^https?$/, error: "Must be an http:// or https:// URL" })
        .default("http://127.0.0.1:11434")
        .describe("Ollama server; the default is where a native install listens"),
    }),
    z.object({
      LLM_PROVIDER: z.literal("gemini"),
      ...modelFields,
      // Zod's default string messages never include the input, so the key cannot leak.
      GOOGLE_GENERATIVE_AI_API_KEY: z
        .string({
          error: (issue) =>
            issue.input === undefined ? "Required when LLM_PROVIDER is gemini" : undefined,
        })
        .trim()
        .min(1, "Must not be empty"),
    }),
  ],
  {
    // A union's issue carries the whole env object as input, not the field, so look the
    // discriminator up in it.
    error: (issue) =>
      (issue.input as { LLM_PROVIDER?: unknown } | undefined)?.LLM_PROVIDER === undefined
        ? MISSING
        : 'Must be "ollama" or "gemini"',
  },
);

export type DbEnv = z.infer<typeof DbEnvSchema>;
export type AiEnv = z.infer<typeof AiEnvSchema>;

/**
 * Validates environment variables against one schema, once, at startup. Each process
 * passes only the schema it needs, e.g. `parseEnv(DbEnvSchema, process.env)`, so a
 * migration never asks for AI settings. Taking the source as a parameter keeps this
 * function pure and easy to test. Unknown keys are dropped, so the result holds only the
 * variables the schema declares.
 *
 * Throws an Error listing every invalid variable; whether to exit is the caller's decision.
 */
export function parseEnv<S extends z.ZodType>(
  schema: S,
  source: Record<string, string | undefined>,
): z.infer<S> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
