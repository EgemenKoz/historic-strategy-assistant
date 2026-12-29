-- Edited by hand after `drizzle-kit generate`, which added content_tsv before the heading_path
-- it is computed from, and did not recreate the index that Postgres drops with the old column.
ALTER TABLE "chunks" DROP COLUMN "content_tsv";--> statement-breakpoint
ALTER TABLE "chunks" ADD COLUMN "parent_index" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "chunks" ADD COLUMN "heading_path" text NOT NULL;--> statement-breakpoint
ALTER TABLE "chunks" ADD COLUMN "content_tsv" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', heading_path || ' ' || content)) STORED NOT NULL;--> statement-breakpoint
CREATE INDEX "chunks_content_tsv_gin_idx" ON "chunks" USING gin ("content_tsv");
