CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"branch_id" uuid DEFAULT '01900000-0000-7000-8000-000000000001' NOT NULL,
	"thread_user_id" uuid NOT NULL,
	"direction" text NOT NULL,
	"author_id" uuid NOT NULL,
	"text" text,
	"media_kind" text,
	"media_file_id" text,
	"channel" text NOT NULL,
	"telegram_chat_id" bigint,
	"telegram_message_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_messages_direction_check" CHECK ("chat_messages"."direction" IN ('in', 'out')),
	CONSTRAINT "chat_messages_channel_check" CHECK ("chat_messages"."channel" IN ('bot', 'app', 'web')),
	CONSTRAINT "chat_messages_media_kind_check" CHECK ("chat_messages"."media_kind" IS NULL OR "chat_messages"."media_kind" IN ('photo', 'voice', 'video', 'document', 'audio')),
	CONSTRAINT "chat_messages_content_check" CHECK ("chat_messages"."text" IS NOT NULL OR "chat_messages"."media_file_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "chat_threads" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"branch_id" uuid DEFAULT '01900000-0000-7000-8000-000000000001' NOT NULL,
	"last_message_at" timestamp with time zone NOT NULL,
	"waiting_since" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notification_preferences" DROP CONSTRAINT "notification_preferences_type_check";--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_check";--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "telegram_message_id" bigint;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_thread_user_id_chat_threads_user_id_fk" FOREIGN KEY ("thread_user_id") REFERENCES "public"."chat_threads"("user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_threads" ADD CONSTRAINT "chat_threads_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chat_messages_thread_created_idx" ON "chat_messages" USING btree ("thread_user_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_threads_last_message_idx" ON "chat_threads" USING btree ("last_message_at");--> statement-breakpoint
CREATE INDEX "chat_threads_waiting_idx" ON "chat_threads" USING btree ("waiting_since") WHERE "chat_threads"."waiting_since" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "notifications_tg_message_idx" ON "notifications" USING btree ("recipient","telegram_message_id") WHERE "notifications"."telegram_message_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_type_check" CHECK ("notification_preferences"."type" IN ('attendance_absent', 'attendance_late', 'attendance_correction', 'billing_invoice_created', 'billing_payment_confirmed', 'billing_reminder', 'grade_recorded', 'test_results_published', 'weekly_parent_report', 'monthly_parent_report', 'announcement', 'approval_decided', 'link_approved', 'ticket_reply', 'staff_task', 'report_file', 'student_accepted', 'chat_message', 'chat_reply'));--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check" CHECK ("notifications"."type" IN ('attendance_absent', 'attendance_late', 'attendance_correction', 'billing_invoice_created', 'billing_payment_confirmed', 'billing_reminder', 'grade_recorded', 'test_results_published', 'weekly_parent_report', 'monthly_parent_report', 'announcement', 'approval_decided', 'link_approved', 'ticket_reply', 'staff_task', 'report_file', 'student_accepted', 'chat_message', 'chat_reply'));--> statement-breakpoint
-- ADR 0012: yozishma xabari oʻzgarmaydi (ledger kabi).
CREATE TRIGGER chat_messages_no_update_delete
  BEFORE UPDATE OR DELETE ON "chat_messages"
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();--> statement-breakpoint
CREATE TRIGGER chat_messages_no_truncate
  BEFORE TRUNCATE ON "chat_messages"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lg_app') THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "chat_messages" FROM lg_app, PUBLIC;
  END IF;
END $$;--> statement-breakpoint
-- Eski murojaatlar (T-138) yozishmaga koʻchiriladi (Q-137). ID'lar oʻsha — qayta ishga tushirish xavfsiz.
INSERT INTO "chat_threads" ("user_id", "branch_id", "last_message_at", "waiting_since")
SELECT t."author_id", min(t."branch_id"::text)::uuid, max(t."last_message_at"), NULL
FROM "tickets" t
GROUP BY t."author_id"
ON CONFLICT ("user_id") DO NOTHING;--> statement-breakpoint
INSERT INTO "chat_messages" ("id", "branch_id", "thread_user_id", "direction", "author_id", "text", "channel", "created_at")
SELECT m."id", t."branch_id", t."author_id",
  CASE WHEN m."author_id" = t."author_id" THEN 'in' ELSE 'out' END,
  m."author_id",
  CASE WHEN m."id" = (SELECT f."id" FROM "ticket_messages" f WHERE f."ticket_id" = t."id" ORDER BY f."created_at", f."id" LIMIT 1)
    THEN t."subject" || E'\n\n' || m."text" ELSE m."text" END,
  'app', m."created_at"
FROM "ticket_messages" m
JOIN "tickets" t ON t."id" = m."ticket_id"
ON CONFLICT ("id") DO NOTHING;--> statement-breakpoint
-- Javobsiz ochiq murojaat — «javob kutilmoqda» (oxirgi xabar egasidan boʻlsa).
UPDATE "chat_threads" ct SET "waiting_since" = w."at"
FROM (
  SELECT DISTINCT ON (t."author_id") t."author_id" AS uid, m."created_at" AS at, m."author_id" = t."author_id" AS from_owner
  FROM "tickets" t JOIN "ticket_messages" m ON m."ticket_id" = t."id"
  WHERE t."status" IN ('open', 'in_progress')
  ORDER BY t."author_id", m."created_at" DESC
) w
WHERE ct."user_id" = w.uid AND w.from_owner AND ct."waiting_since" IS NULL;
