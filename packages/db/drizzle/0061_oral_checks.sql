CREATE TABLE "oral_check_marks" (
	"check_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"passed" boolean NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oral_check_marks_check_id_student_id_pk" PRIMARY KEY("check_id","student_id"),
	CONSTRAINT "oral_check_marks_note_check" CHECK ("oral_check_marks"."note" IS NULL OR char_length("oral_check_marks"."note") <= 300)
);
--> statement-breakpoint
CREATE TABLE "oral_checks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"branch_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"topic" text NOT NULL,
	"date" date NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oral_checks_topic_check" CHECK (char_length("oral_checks"."topic") BETWEEN 1 AND 200)
);
--> statement-breakpoint
ALTER TABLE "oral_check_marks" ADD CONSTRAINT "oral_check_marks_check_id_oral_checks_id_fk" FOREIGN KEY ("check_id") REFERENCES "public"."oral_checks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oral_check_marks" ADD CONSTRAINT "oral_check_marks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oral_checks" ADD CONSTRAINT "oral_checks_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oral_checks" ADD CONSTRAINT "oral_checks_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oral_checks" ADD CONSTRAINT "oral_checks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "oral_check_marks_student_idx" ON "oral_check_marks" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "oral_checks_group_date_idx" ON "oral_checks" USING btree ("group_id","date");