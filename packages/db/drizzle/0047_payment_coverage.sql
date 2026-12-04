-- T-195 (BR-40): toʻlov qaysi muddat uchun. Expand: ustunlar ixtiyoriy, eski toʻlovlarda NULL.
ALTER TABLE "payments" ADD COLUMN "covers_from" date;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "covers_until" date;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_covers_check" CHECK (("payments"."covers_from" IS NULL) = ("payments"."covers_until" IS NULL) AND ("payments"."covers_until" IS NULL OR "payments"."covers_until" >= "payments"."covers_from"));