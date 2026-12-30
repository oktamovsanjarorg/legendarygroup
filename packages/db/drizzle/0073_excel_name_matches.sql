CREATE TABLE "excel_name_matches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"name_key" text NOT NULL,
	"file_code" integer NOT NULL,
	"student_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "excel_name_matches" ADD CONSTRAINT "excel_name_matches_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "excel_name_matches" ADD CONSTRAINT "excel_name_matches_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "excel_name_matches" ADD CONSTRAINT "excel_name_matches_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "excel_name_matches_owner_file_uq" ON "excel_name_matches" USING btree ("owner_id","name_key","file_code");--> statement-breakpoint
CREATE INDEX "excel_name_matches_student_id_idx" ON "excel_name_matches" USING btree ("student_id");