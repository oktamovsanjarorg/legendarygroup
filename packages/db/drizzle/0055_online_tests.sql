CREATE TABLE "test_answer_keys" (
	"test_id" uuid NOT NULL,
	"q" integer NOT NULL,
	"expected" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_answer_keys_test_id_q_pk" PRIMARY KEY("test_id","q"),
	CONSTRAINT "test_answer_keys_q_check" CHECK ("test_answer_keys"."q" BETWEEN 1 AND 200)
);
--> statement-breakpoint
CREATE TABLE "test_attempts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" text DEFAULT 'started' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deadline_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"client_seq" integer DEFAULT 0 NOT NULL,
	"key_version" integer,
	"result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_attempts_status_check" CHECK ("test_attempts"."status" IN ('started', 'submitted', 'expired')),
	CONSTRAINT "test_attempts_client_seq_check" CHECK ("test_attempts"."client_seq" >= 0),
	CONSTRAINT "test_attempts_submitted_check" CHECK ("test_attempts"."status" = 'started' OR "test_attempts"."submitted_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "test_results" ADD COLUMN "score_milli" bigint;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "mode" text DEFAULT 'offline' NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "question_count" integer;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "scale" text DEFAULT 'percent' NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "settings" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "online_sections" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "file_id" uuid;--> statement-breakpoint
ALTER TABLE "tests" ADD COLUMN "key_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "test_answer_keys" ADD CONSTRAINT "test_answer_keys_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "test_attempts_test_student_idx" ON "test_attempts" USING btree ("test_id","student_id");--> statement-breakpoint
CREATE INDEX "test_attempts_student_idx" ON "test_attempts" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "test_attempts_open_deadline_idx" ON "test_attempts" USING btree ("deadline_at") WHERE "test_attempts"."status" = 'started';--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_score_milli_check" CHECK ("test_results"."score_milli" IS NULL OR "test_results"."score_milli" >= 0);--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_mode_check" CHECK ("tests"."mode" IN ('offline', 'online'));--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_scale_check" CHECK ("tests"."scale" IN ('percent', 'five_point', 'dtm189', 'none'));--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_question_count_check" CHECK ("tests"."question_count" IS NULL OR "tests"."question_count" BETWEEN 1 AND 200);--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_online_question_count_check" CHECK ("tests"."mode" <> 'online' OR "tests"."question_count" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "tests" ADD CONSTRAINT "tests_key_version_check" CHECK ("tests"."key_version" >= 1);