import { z } from "zod";

export const EnvSchema = z.object({
  DATABASE_URL: z
    .url({
      protocol: /^postgres(ql)?$/,
      // Never echo the input: a connection string contains the password.
      error: (issue) =>
        issue.input === undefined
          ? "Missing; copy .env.example to .env"
          : "Must be a postgres:// or postgresql:// URL",
    })
    .describe("Postgres connection string, e.g. postgres://user:password@127.0.0.1:5432/db"),
});

export type Env = z.infer<typeof EnvSchema>;

/**
 * Validates environment variables once, at startup. Pass `process.env`; taking it as a
 * parameter keeps this function pure and easy to test. Unknown keys are dropped, so the
 * result holds only the variables the app declared.
 *
 * Throws an Error listing every invalid variable; whether to exit is the caller's decision.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
