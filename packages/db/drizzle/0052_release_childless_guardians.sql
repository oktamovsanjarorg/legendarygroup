-- T-236: farzandi yoʻq ota-ona yozuvi bazada qolgan (masalan, uzilgan) — raqamini ulashgan odam
-- ota-ona boʻlib ulanib, «Farzandingiz hali bogʻlanmagan» paneliga tushib qolgan (0051 dan keyin,
-- tuzatish chiqquncha). 0051 qoidasi bilan bir xil: rol olinadi, yozuv ajratiladi, boshqa roli
-- boʻlmasa Telegram uziladi va sessiyalar yopiladi; audit `guardian.orphan_released`. Idempotent.
WITH "orphan" AS (
  SELECT g."id" AS "guardian_id",
         g."user_id",
         EXISTS (
           SELECT 1 FROM "user_roles" ur
           JOIN "roles" r ON r."id" = ur."role_id"
           WHERE ur."user_id" = g."user_id" AND r."code" <> 'guardian'
         ) AS "has_other_role"
  FROM "guardians" g
  WHERE g."user_id" IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM "student_guardians" sg WHERE sg."guardian_id" = g."id")
),
"roles_dropped" AS (
  DELETE FROM "user_roles" ur
  USING "orphan" o, "roles" r
  WHERE ur."user_id" = o."user_id" AND ur."role_id" = r."id" AND r."code" = 'guardian'
  RETURNING ur."user_id"
),
"detached" AS (
  UPDATE "guardians" g
  SET "user_id" = NULL, "updated_at" = now()
  FROM "orphan" o
  WHERE g."id" = o."guardian_id"
  RETURNING g."id"
),
"users_fixed" AS (
  UPDATE "users" u
  SET "permissions_version" = u."permissions_version" + 1,
      "telegram_id" = CASE WHEN o."has_other_role" THEN u."telegram_id" END,
      "telegram_username" = CASE WHEN o."has_other_role" THEN u."telegram_username" END
  FROM "orphan" o
  WHERE u."id" = o."user_id"
  RETURNING u."id"
),
"sessions_closed" AS (
  UPDATE "sessions" s
  SET "revoked_at" = now()
  FROM "orphan" o
  WHERE s."user_id" = o."user_id" AND NOT o."has_other_role" AND s."revoked_at" IS NULL
  RETURNING s."id"
)
INSERT INTO "audit_logs" ("id", "action", "entity", "entity_id", "before", "after", "at")
SELECT uuidv7(), 'guardian.orphan_released', 'guardian', o."guardian_id"::text,
       jsonb_build_object('userId', o."user_id"),
       jsonb_build_object('telegramUnlinked', NOT o."has_other_role", 'migration', '0052'),
       now()
FROM "orphan" o;
