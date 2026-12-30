CREATE TABLE "join_invites" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"student_id" uuid,
	"group_id" uuid,
	"token_hash" text NOT NULL,
	"created_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"disabled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "join_invites_kind_check" CHECK ("join_invites"."kind" IN ('student', 'group')),
	CONSTRAINT "join_invites_target_check" CHECK (("join_invites"."kind" = 'student') = ("join_invites"."student_id" IS NOT NULL) AND ("join_invites"."kind" = 'group') = ("join_invites"."group_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "student_join_requests" ADD COLUMN "invite_id" uuid;--> statement-breakpoint
ALTER TABLE "join_invites" ADD CONSTRAINT "join_invites_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "join_invites" ADD CONSTRAINT "join_invites_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "join_invites" ADD CONSTRAINT "join_invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "join_invites_token_hash_uq" ON "join_invites" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "join_invites_group_active_uq" ON "join_invites" USING btree ("group_id") WHERE "join_invites"."disabled_at" IS NULL;--> statement-breakpoint
CREATE INDEX "join_invites_student_id_idx" ON "join_invites" USING btree ("student_id");--> statement-breakpoint
ALTER TABLE "student_join_requests" ADD CONSTRAINT "student_join_requests_invite_id_join_invites_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."join_invites"("id") ON DELETE set null ON UPDATE no action;