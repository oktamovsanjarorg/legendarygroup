CREATE TABLE "payment_allocation_moves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" uuid NOT NULL,
	"invoice_line_id" uuid NOT NULL,
	"group_id" uuid,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_allocation_moves_amount_check" CHECK ("payment_allocation_moves"."amount" <> 0)
);
--> statement-breakpoint
ALTER TABLE "payment_allocation_moves" ADD CONSTRAINT "payment_allocation_moves_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payment_allocation_moves_payment_id_idx" ON "payment_allocation_moves" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "payment_allocation_moves_created_at_idx" ON "payment_allocation_moves" USING btree ("created_at");--> statement-breakpoint
-- Ilova taqsimotni joyida oʻzgartiradi (UPDATE/DELETE) — kuni yoʻqolmasin deb har farq shu yerda yoziladi.
CREATE OR REPLACE FUNCTION log_allocation_move() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  cur payment_allocations%ROWTYPE;
  delta bigint;
  at timestamptz := now();
BEGIN
  IF TG_OP = 'INSERT' THEN
    cur := NEW; delta := NEW.amount; at := NEW.created_at;
  ELSIF TG_OP = 'UPDATE' THEN
    cur := NEW; delta := NEW.amount - OLD.amount;
  ELSE
    cur := OLD; delta := -OLD.amount;
  END IF;
  IF delta <> 0 THEN
    INSERT INTO payment_allocation_moves (payment_id, invoice_line_id, group_id, amount, created_at)
    SELECT cur.payment_id, cur.invoice_line_id,
      (SELECT e.group_id FROM invoice_lines il JOIN enrollments e ON e.id = il.enrollment_id
       WHERE il.id = cur.invoice_line_id),
      delta, at;
  END IF;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE TRIGGER payment_allocations_log_move
  AFTER INSERT OR UPDATE OR DELETE ON "payment_allocations"
  FOR EACH ROW EXECUTE FUNCTION log_allocation_move();--> statement-breakpoint
-- Trigger qulfidan keyin: shu orada yozilgan taqsimot na tushib qoladi, na ikki marta tushadi.
INSERT INTO "payment_allocation_moves" ("payment_id", "invoice_line_id", "group_id", "amount", "created_at")
SELECT pa.payment_id, pa.invoice_line_id, e.group_id, pa.amount, pa.created_at
FROM "payment_allocations" pa
JOIN "invoice_lines" il ON il.id = pa.invoice_line_id
LEFT JOIN "enrollments" e ON e.id = il.enrollment_id;--> statement-breakpoint
CREATE TRIGGER payment_allocation_moves_no_update_delete
  BEFORE UPDATE OR DELETE ON "payment_allocation_moves"
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();--> statement-breakpoint
CREATE TRIGGER payment_allocation_moves_no_truncate
  BEFORE TRUNCATE ON "payment_allocation_moves"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();--> statement-breakpoint
GRANT SELECT, INSERT ON "payment_allocation_moves" TO lg_app;--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON "payment_allocation_moves" FROM lg_app, PUBLIC;
