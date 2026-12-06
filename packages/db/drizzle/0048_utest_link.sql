ALTER TABLE "tests" ADD COLUMN "source" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "external_code" text;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "external_link" text;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "external_synced_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "tests_group_external_code_idx" ON "tests" USING btree ("group_id","external_code") WHERE "tests"."external_code" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "tests_utest_sync_idx" ON "tests" USING btree ("created_at") WHERE "tests"."source" = 'utest' AND "tests"."status" = 'draft';--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_source_check" CHECK ("tests"."source" IN ('manual', 'utest'));