# Historic Strategy Assistant

> A historical strategy simulator for World War II scenarios, built as an agentic RAG system.
> **Status:** early development (Phase 0: project skeleton).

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
- **Measured quality:** retrieval accuracy and answer faithfulness are evaluated with a test set
  that runs in CI on every pull request.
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

## Roadmap

| Version | Phase            | Goal                                                       |
| ------- | ---------------- | ---------------------------------------------------------- |
| —       | 0. Skeleton      | Monorepo, CI, local Postgres                               |
| v0.1.0  | 1. MVP           | Ingest, hybrid search, cited answers, eval set green in CI |
| v0.2.0  | 2. Factors & map | Battle dataset tools, MCP server, map-based scenario input |
| v0.3.0  | 3. Multi-agent   | Intelligence, logistics and commander agents               |
| v1.0.0  | 4. Polish        | Live demo, eval dashboard, write-up                        |

## License

[MIT](LICENSE)
