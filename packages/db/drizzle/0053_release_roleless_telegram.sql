-- T-237: arxivlangan / oʻchirilgan oʻquvchining akkauntidan rol olingan, lekin Telegram ulanishi
-- qolgan — bot uni «ulangan» deb bilib ishlayverardi. Ilovadagi `dropRole` bilan bir xil: rolsiz
-- akkauntning Telegram'i uziladi, sessiyalar yopiladi, tokenlar eskiradi. Audit
-- `user.telegram_released`. Idempotent: qayta ishga tushsa, qator qolmaydi.
WITH "roleless" AS (
  SELECT u."id", u."telegram_id"
  FROM "users" u
  WHERE u."telegram_id" IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM "user_roles" ur WHERE ur."user_id" = u."id")
),
"users_fixed" AS (
  UPDATE "users" u
  SET "telegram_id" = NULL,
      "telegram_username" = NULL,
      "permissions_version" = u."permissions_version" + 1
  FROM "roleless" r
  WHERE u."id" = r."id"
  RETURNING u."id"
),
"sessions_closed" AS (
  UPDATE "sessions" s
  SET "revoked_at" = now()
  FROM "roleless" r
  WHERE s."user_id" = r."id" AND s."revoked_at" IS NULL
  RETURNING s."id"
)
INSERT INTO "audit_logs" ("id", "action", "entity", "entity_id", "before", "after", "at")
SELECT uuidv7(), 'user.telegram_released', 'user', r."id"::text,
       jsonb_build_object('telegramLinked', true),
       jsonb_build_object('reason', 'no_roles', 'migration', '0053'),
       now()
FROM "roleless" r;
