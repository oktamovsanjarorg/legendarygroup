-- T-193 (BR-38): qarzni hisobdan chiqarish uchun yangi ledger turi `write_off` (expand: faqat ruxsat
-- etilgan qiymat qoʻshiladi, eski kod yozuvlari buzilmaydi).
ALTER TABLE "ledger_entries" DROP CONSTRAINT "ledger_entries_entry_type_check";--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_entry_type_check" CHECK ("ledger_entries"."entry_type" IN ('invoice', 'payment', 'discount', 'penalty', 'refund', 'reversal', 'credit', 'write_off'));