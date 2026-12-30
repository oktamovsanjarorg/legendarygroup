CREATE TABLE "archived_records" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"summary" jsonb NOT NULL,
	"payload" jsonb NOT NULL,
	"archived_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"restored_at" timestamp with time zone,
	"restored_by" uuid,
	CONSTRAINT "archived_records_kind_check" CHECK ("archived_records"."kind" IN ('expense', 'contract', 'oral_check', 'payment_card', 'enrollment'))
);
--> statement-breakpoint
ALTER TABLE "archived_records" ADD CONSTRAINT "archived_records_archived_by_users_id_fk" FOREIGN KEY ("archived_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archived_records" ADD CONSTRAINT "archived_records_restored_by_users_id_fk" FOREIGN KEY ("restored_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "archived_records_kind_idx" ON "archived_records" USING btree ("kind","created_at");--> statement-breakpoint
CREATE INDEX "archived_records_archived_by_idx" ON "archived_records" USING btree ("archived_by");--> statement-breakpoint
CREATE INDEX "archived_records_restored_by_idx" ON "archived_records" USING btree ("restored_by");--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON "archived_records" FROM lg_app, PUBLIC;
