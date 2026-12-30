# 0002. Run the retrieval eval locally, on invented scenarios

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Changes to chunking, embeddings or search need to be judged by numbers. An eval set does that: a
list of queries, each with what the search should find.

Two things have to be decided:

- **Where it runs.** The eval needs an embedding model and the ingested articles. CI has neither: it
  has no model server, and `data/raw/` is not in the repository.
- **What it asks.** Users do not look up facts. They describe an invented situation and want ideas
  from comparable battles. A query like "How many tanks did the Germans have at Kursk?" already
  names the battle, which is the part the search has to find by itself.

## Decision

We will run the eval locally, against the developer's own database and Ollama. CI does not run it.

Most queries will be invented scenarios that never name a battle. A smaller group asks for facts,
such as strengths and losses, because answers cite them. Every query lists short quotes from the
passages it should find, not only the battle, and the two groups are scored separately.

## Alternatives considered

- **Ollama in CI.** Measures the same model on every pull request. Embedding the 995 chunks takes
  about three minutes on four CPU threads, and the articles would have to be committed or
  downloaded on each run. Too much for a project with one developer, who can run it before opening
  a pull request.
- **Gemini in CI.** Fast, but it measures another model than the one used in development, and needs a
  secret and a quota.
- **Precomputed vectors in the repository.** Fast and free, but out of date after every change to
  chunking or the embedding model, which are the changes the eval exists for.
- **Only the expected battle, without quotes.** Simpler, but with 15 articles too easy: any section of
  the right article would count, whether it helps or not.

## Consequences

Easier:

- CI stays fast and needs no model, secret or article texts.
- The eval measures what `pnpm retrieve` and the app search, with no second copy of the data.

Harder, accepted on purpose:

- **Nothing stops a pull request that makes the search worse.** Changes to ingest or search must
  state the scores before and after in the pull request.
- **Scores depend on the local articles**, which change when they are ingested again. The eval must
  report a quote that is no longer in the database as an error, not as a failed search.
- **What a scenario should find is a judgement**, and several battles can be right. Each query can
  therefore accept more than one passage.

Revisit if more people contribute, or if a drop in quality reaches `main` unnoticed.
