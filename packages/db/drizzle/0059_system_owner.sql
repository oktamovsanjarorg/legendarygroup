-- 02 §2: tizim egasi. Director ko'radigan hamma narsani ko'radi, lekin "bitta Director" (buyurtmachi)
-- hisobiga kirmaydi: transfer, director:create va oxirgi Director himoyasi uni hisoblamaydi.
ALTER TABLE "users" ADD COLUMN "is_owner" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Tizim egasi (Sanjar, prod foydalanuvchisi). Boshqa muhitlarda bu id yo'q — hech narsa o'zgarmaydi.
-- Admin roli o'z joyida qoladi; buyurtmachi Director'iga tegilmaydi. pv+1 — eski tokenlar yangilanadi.
UPDATE "users" SET "is_owner" = true, "permissions_version" = "permissions_version" + 1
WHERE "id" = '01a1d9aa-0d7e-764d-b34e-fa7b1dde0033';
--> statement-breakpoint
INSERT INTO "user_roles" ("user_id", "role_id")
SELECT u."id", r."id" FROM "users" u CROSS JOIN "roles" r
WHERE u."is_owner" AND r."code" = 'director'
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "audit_logs" ("id", "action", "entity", "entity_id", "after")
SELECT uuidv7(), 'user.owner_granted', 'user', u."id"::text, '{"role":"director","isOwner":true,"via":"migration-0059"}'::jsonb
FROM "users" u WHERE u."is_owner";
