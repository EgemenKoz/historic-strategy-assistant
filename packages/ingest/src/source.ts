/** One text from a source, cleaned to Markdown, with the provenance needed to cite it. */
export interface SourceDocument {
  /** Stable and filename-safe, unique within its source, e.g. "battle-of-suomussalmi". */
  id: string;
  title: string;
  /** Page a reader can open to check a citation. */
  url: string;
  /** License of the text, e.g. "CC BY-SA 4.0". */
  license: string;
  /**
   * The source's own version marker, e.g. a Wikipedia revision id. Opaque: only ever
   * compared for equality, so each source can use whatever marker it has.
   */
  revision: string;
  retrievedAt: Date;
  /** Markdown body, without front matter. */
  content: string;
}

/** Revisions already on disk, by document id. */
export type KnownRevisions = ReadonlyMap<SourceDocument["id"], SourceDocument["revision"]>;

/** Somewhere documents come from. Sources only fetch and clean; the caller writes files. */
export interface Source {
  /** Used for `--source=<name>` and as the folder under data/raw/. */
  name: string;
  /**
   * Yields only documents that are new or whose revision differs from `known`, one at a
   * time, so the caller can save each before the next request and a failure midway loses
   * nothing already fetched.
   */
  fetchChanged(known: KnownRevisions): AsyncIterable<SourceDocument>;
}
