# Historic Strategy Assistant

[![CI](https://github.com/EgemenKoz/historic-strategy-assistant/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/EgemenKoz/historic-strategy-assistant/actions/workflows/ci.yml)

> A historical strategy simulator for World War II scenarios, built as an agentic RAG system.
> **Status:** early development (Phase 1: MVP).

You describe a 1939–1945 scenario (terrain, own forces, enemy, weather, objective). The assistant
finds comparable historical battles and doctrine passages, weighs quantitative combat factors, and
writes a reasoned assessment where **every claim cites its source**. For example: _"This situation
resembles the layered defense at Kursk (1943)…"_

## Scope and intent

This is an **educational and historical** project. Scenarios are deliberately limited to the
1939–1945 period, and all analysis is grounded in historical sources. It is not a tool for real
military planning.

## What makes it more than "chat with a PDF"

- **Agentic RAG:** the model doesn't just retrieve text. It calls tools (hybrid search, combat-factor
  queries, deterministic force-ratio calculations) and reasons over the results.
- **Two knowledge layers:** a text layer (history and doctrine) plus a numeric layer (a historical
  battle dataset and combat multipliers).
- **Measured quality:** retrieval accuracy and answer faithfulness are evaluated with a set of
  invented scenarios, so a change to the search is judged by its scores.
- **Reusable tools via MCP:** the agent's tools are also exposed as a Model Context Protocol server,
  so any MCP client can use them.

## Planned stack

| Layer                 | Choice                                                             |
| --------------------- | ------------------------------------------------------------------ |
| Monorepo              | pnpm workspaces + Turborepo                                        |
| Language & validation | TypeScript (strict) + Zod                                          |
| Web                   | Next.js (App Router), Tailwind, shadcn/ui                          |
| LLM                   | Provider-agnostic via Vercel AI SDK: Gemini (demo), Ollama (local) |
| Data                  | PostgreSQL + pgvector, Drizzle ORM                                 |
| Retrieval             | Vector + full-text search, Reciprocal Rank Fusion, local reranker  |
| Observability & evals | Langfuse, promptfoo                                                |
| Quality               | Vitest, Playwright, Biome, GitHub Actions                          |

## Data sources

Only public-domain or openly licensed material is included as full text: U.S. Army Center of
Military History publications, Combat Studies Institute reports, historical U.S. field manuals,
Wikipedia/Wikidata (CC BY-SA / CC0), and public-domain classics from Project Gutenberg and the
Internet Archive. Copyrighted books are cited, never ingested.

## Local setup

Prerequisites: Node.js 26 (see `.nvmrc`), pnpm 12 (`npm install -g pnpm@12`), Docker with
Compose v2, and [Ollama](https://ollama.com/download) 0.40 or later, installed natively so it can
use the GPU.

```bash
pnpm install
cp .env.example .env            # local-only defaults; edit if you like
docker compose up -d --wait     # Postgres 18 + pgvector, waits until healthy
pnpm db:migrate                 # create the tables
ollama pull qwen3:4b-thinking-2507-q4_K_M   # chat model, 2.5 GB
ollama pull nomic-embed-text                # embedding model, 768 dimensions
pnpm --filter @hsa/ai smoke     # check both models end to end
pnpm ingest --source=wikipedia  # download, embed and store the articles
```

The database listens on `127.0.0.1:5432` only. Each process validates only the variables it uses
with `parseEnv` from `@hsa/env`, which fails fast with a message naming every missing or invalid
variable.

The default models fit a 6 GB GPU. The chat model always reasons before it answers, which makes
answers slower (about 15 s on an RTX 2060) but keeps the reasoning apart from the answer. To use
Gemini instead, set the variables in the Gemini block of `.env.example`.

The reranker runs on the CPU. The first search downloads it to `data/models/` (571 MB), and it adds
about 11 seconds to every search on an 8-core laptop. `pnpm retrieve` and `pnpm eval:retrieval` take
`--no-rerank` to search without it.

Day-to-day commands:

| Command                          | What it does                                                    |
| -------------------------------- | --------------------------------------------------------------- |
| `pnpm dev`                       | Start the web app on http://localhost:3000                      |
| `pnpm lint`                      | Biome lint and format check                                     |
| `pnpm typecheck`                 | TypeScript in every package                                     |
| `pnpm test`                      | Vitest in every package; needs the database running             |
| `pnpm ingest --source=wikipedia` | Bring `data/raw/` and the database up to date with the articles |
| `pnpm retrieve "<question>"`     | Print the passages the search finds for a question              |
| `pnpm eval:retrieval`            | Score the search on invented scenarios; needs Ollama            |
| `docker compose down`            | Stop the database (data is kept in a volume)                    |
| `docker compose down -v`         | Stop the database and delete its data                           |

## Roadmap

| Version | Phase            | Goal                                                       |
| ------- | ---------------- | ---------------------------------------------------------- |
| —       | 0. Skeleton      | Monorepo, CI, local Postgres                               |
| v0.1.0  | 1. MVP           | Ingest, hybrid search, cited answers, passing eval set     |
| v0.2.0  | 2. Factors & map | Battle dataset tools, MCP server, map-based scenario input |
| v0.3.0  | 3. Multi-agent   | Intelligence, logistics and commander agents               |
| v1.0.0  | 4. Polish        | Live demo, eval dashboard, write-up                        |

## License

[MIT](LICENSE)
