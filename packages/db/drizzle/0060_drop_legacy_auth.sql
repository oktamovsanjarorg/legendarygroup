DROP TABLE "staff_invites";--> statement-breakpoint
DROP TABLE "user_backup_codes";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "password_hash";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "totp_secret";