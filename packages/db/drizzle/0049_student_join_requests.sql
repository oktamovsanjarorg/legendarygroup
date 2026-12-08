CREATE TABLE "student_join_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"telegram_id" bigint NOT NULL,
	"telegram_username" text,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"phone_verified" boolean NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"student_id" uuid,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_join_requests_status_check" CHECK ("student_join_requests"."status" IN ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "student_join_requests" ADD CONSTRAINT "student_join_requests_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_join_requests" ADD CONSTRAINT "student_join_requests_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "student_join_requests_pending_uq" ON "student_join_requests" USING btree ("telegram_id") WHERE "student_join_requests"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "student_join_requests_status_idx" ON "student_join_requests" USING btree ("status");