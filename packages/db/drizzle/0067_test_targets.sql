CREATE TABLE "test_targets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"group_id" uuid,
	"student_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "test_targets_one_check" CHECK (num_nonnulls("test_targets"."group_id", "test_targets"."student_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "tests" ALTER COLUMN "group_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "test_targets" ADD CONSTRAINT "test_targets_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_targets" ADD CONSTRAINT "test_targets_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_targets" ADD CONSTRAINT "test_targets_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "test_targets_test_group_idx" ON "test_targets" USING btree ("test_id","group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "test_targets_test_student_idx" ON "test_targets" USING btree ("test_id","student_id");--> statement-breakpoint
CREATE INDEX "test_targets_group_idx" ON "test_targets" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "test_targets_student_idx" ON "test_targets" USING btree ("student_id");--> statement-breakpoint
-- T-535 (expand): mavjud testlar — har `tests.group_id` uchun bitta qator.
INSERT INTO "test_targets" ("id", "test_id", "group_id")
SELECT uuidv7(), t."id", t."group_id" FROM "tests" t WHERE t."group_id" IS NOT NULL
ON CONFLICT DO NOTHING;--> statement-breakpoint
-- Oldingi reliz kodi (deploy paytida yoki orqaga qaytarilganda) testni faqat `group_id` bilan yozadi:
-- yangi kod uni ham koʻrsin. `group_id` olib tashlanganda (contract) trigger ham olinadi.
CREATE FUNCTION tests_mirror_group_target() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "test_targets" ("id", "test_id", "group_id")
  VALUES (uuidv7(), NEW."id", NEW."group_id")
  ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;--> statement-breakpoint
CREATE TRIGGER tests_mirror_group_target
  AFTER INSERT ON "tests"
  FOR EACH ROW WHEN (NEW."group_id" IS NOT NULL) EXECUTE FUNCTION tests_mirror_group_target();
