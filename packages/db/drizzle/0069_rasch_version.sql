ALTER TABLE "test_attempts" ADD COLUMN "rasch_score" numeric(3, 1);--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "rasch_version" smallint DEFAULT 2 NOT NULL;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_rasch_score_check" CHECK ("test_attempts"."rasch_score" BETWEEN 0 AND 75);--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_rasch_version_check" CHECK ("tests"."rasch_version" IN (1, 2));