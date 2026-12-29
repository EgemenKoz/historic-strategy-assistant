ALTER TABLE "documents" DROP CONSTRAINT "documents_content_hash_unique";--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "source" text NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "source_id" text NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "documents_source_source_id_idx" ON "documents" USING btree ("source","source_id");