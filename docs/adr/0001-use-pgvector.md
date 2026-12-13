# 0001. Use pgvector instead of a separate vector database

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

The assistant answers from a corpus of public-domain military history and doctrine. Retrieval
needs three things at once:

- **Semantic search** over chunk embeddings, for questions phrased differently from the source.
- **Keyword search**, for names an embedding blurs: units, places, operations ("Operation
  Citadel", "Prokhorovka").
- **Filters and joins** on metadata, and from Phase 2 on relational data (`battles`, `factors`)
  that answers must combine with text.

The two result lists are merged with Reciprocal Rank Fusion. The corpus is expected to stay in the
range of tens to hundreds of thousands of chunks. The project is built and run by one person on free
tiers, so every extra service has a real cost in time and money.

## Decision

We will store embeddings in PostgreSQL with the pgvector extension, in the same database as the
documents, the full-text index and the relational data.

## Alternatives considered

- **Dedicated vector database (Pinecone, Qdrant, Weaviate).** Faster approximate search at large
  scale and built-in hybrid search. Lost because text, metadata and relational data would still
  live in Postgres: every chunk would be written to two stores that must be kept in sync
  (including deletes), and joins would move into application code. It also adds a service to run
  or a free tier to stay within.
- **Embedded store (Chroma, LanceDB).** Quick to prototype, but still a second store next to
  Postgres, with no clear path to a hosted deployment that also holds relational data.
- **Elasticsearch / OpenSearch.** BM25 and vector search in one engine. Lost on operating cost: heavy
  to run, no useful free managed tier, and relational data would still need Postgres.

## Consequences

Easier:

- One datastore: one connection, one backup, one migration system (Drizzle). A chunk and its
  embedding are written in one transaction, and deleting a document removes its vectors by cascade.
- Hybrid search is a single SQL query: vector distance (`<=>`) and `ts_rank` ranked in CTEs and
  fused with RRF; metadata filters are ordinary `WHERE` clauses.
- Free hosting: Neon and Supabase both offer pgvector.

Harder, accepted on purpose:

- **HNSW indexes `vector` columns of at most 2000 dimensions.** Embeddings are stored at 768
  dimensions (gemini-embedding-001 is asked for 768 instead of its default 3072). `halfvec` raises
  the limit to 4000 if ever needed.
- **Filtered vector search can return too few rows**: the index finds nearest neighbours first,
  and `WHERE` filters remove some afterwards. pgvector's iterative index scans
  (`hnsw.iterative_scan`) address this; retrieval code must enable them when it filters.
- **Tuning is ours**: index parameters (`m`, `ef_construction`) and query-time `hnsw.ef_search`,
  plus memory for index builds (`maintenance_work_mem`) after bulk ingests.

Revisit with a new ADR if the corpus grows into the millions of chunks or retrieval latency misses
its target.
