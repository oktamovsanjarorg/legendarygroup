CREATE TABLE "child_notification_preferences" (
	"user_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"type" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "child_notification_preferences_user_id_student_id_type_pk" PRIMARY KEY("user_id","student_id","type"),
	CONSTRAINT "child_notification_preferences_type_check" CHECK ("child_notification_preferences"."type" IN ('attendance_absent', 'attendance_late', 'attendance_correction', 'billing_invoice_created', 'billing_payment_confirmed', 'billing_reminder', 'grade_recorded', 'test_results_published', 'weekly_parent_report', 'monthly_parent_report', 'announcement', 'approval_decided', 'link_approved', 'ticket_reply', 'staff_task', 'report_file', 'student_accepted', 'chat_message', 'chat_reply', 'online_test_opened', 'online_test_reminder', 'test_result_changed'))
);
--> statement-breakpoint
CREATE TABLE "notification_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"weekly_report_day" smallint DEFAULT 7 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_settings_weekly_report_day_check" CHECK ("notification_settings"."weekly_report_day" BETWEEN 1 AND 7)
);
--> statement-breakpoint
ALTER TABLE "child_notification_preferences" ADD CONSTRAINT "child_notification_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "child_notification_preferences" ADD CONSTRAINT "child_notification_preferences_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;