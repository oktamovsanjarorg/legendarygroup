ALTER TABLE "chat_messages" DROP CONSTRAINT "chat_messages_content_check";--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "file_id" uuid;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "file_name" text;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_content_check" CHECK ("chat_messages"."text" IS NOT NULL OR "chat_messages"."media_file_id" IS NOT NULL OR "chat_messages"."file_id" IS NOT NULL);