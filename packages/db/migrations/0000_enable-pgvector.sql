-- Custom SQL migration: drizzle-kit does not manage extensions, so the `vector` type used by
-- the next migration has to be enabled here first. IF NOT EXISTS keeps it safe on databases
-- where a host already enabled it (some managed Postgres services do).
CREATE EXTENSION IF NOT EXISTS vector;
