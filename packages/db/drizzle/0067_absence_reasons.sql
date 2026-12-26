CREATE TABLE "absence_asks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"lesson_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"asked_at" timestamp with time zone NOT NULL,
	"reminded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "absence_reasons" (
	"id" uuid PRIMARY KEY NOT NULL,
	"ask_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"said_by" text NOT NULL,
	"kind" text NOT NULL,
	"text" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "absence_reasons_said_by_check" CHECK ("absence_reasons"."said_by" IN ('student', 'father', 'mother', 'guardian', 'other')),
	CONSTRAINT "absence_reasons_kind_check" CHECK ("absence_reasons"."kind" IN ('sick', 'family', 'other')),
	CONSTRAINT "absence_reasons_text_check" CHECK (("absence_reasons"."kind" = 'other') = ("absence_reasons"."text" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "absence_asks" ADD CONSTRAINT "absence_asks_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_asks" ADD CONSTRAINT "absence_asks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_reasons" ADD CONSTRAINT "absence_reasons_ask_id_absence_asks_id_fk" FOREIGN KEY ("ask_id") REFERENCES "public"."absence_asks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "absence_reasons" ADD CONSTRAINT "absence_reasons_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "absence_asks_lesson_student_idx" ON "absence_asks" USING btree ("lesson_id","student_id");--> statement-breakpoint
CREATE INDEX "absence_asks_student_idx" ON "absence_asks" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "absence_asks_open_idx" ON "absence_asks" USING btree ("asked_at") WHERE "absence_asks"."reminded_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "absence_reasons_ask_user_idx" ON "absence_reasons" USING btree ("ask_id","user_id");--> statement-breakpoint
CREATE INDEX "absence_reasons_user_idx" ON "absence_reasons" USING btree ("user_id");