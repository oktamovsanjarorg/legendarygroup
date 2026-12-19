ALTER TABLE "groups" ADD COLUMN "place" text;--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "subject" text;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_place_check" CHECK (char_length("groups"."place") BETWEEN 2 AND 60);--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_subject_check" CHECK (char_length("groups"."subject") BETWEEN 2 AND 60);