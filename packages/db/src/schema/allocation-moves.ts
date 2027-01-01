import { sql } from 'drizzle-orm';
import { bigint, check, index, pgTable, uuid } from 'drizzle-orm/pg-core';
import { payments } from './billing.js';
import { createdAt } from './common.js';

/**
 * BR-24 (T-636): taqsimotning har o'zgarishi (+ qo'yildi, − bo'shadi) o'z kuni bilan — ustoz foizi
 * shundan hisoblanadi, bir pul ikki oyda sanalmaydi. Faqat `payment_allocations` trigger'i yozadi;
 * UPDATE/DELETE yo'q. Qator va guruhda FK yo'q: bo'shagan qator o'chishi mumkin, tarix qoladi.
 */
export const paymentAllocationMoves = pgTable(
  'payment_allocation_moves',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    paymentId: uuid('payment_id')
      .notNull()
      .references(() => payments.id, { onDelete: 'restrict' }),
    invoiceLineId: uuid('invoice_line_id').notNull(),
    groupId: uuid('group_id'),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('payment_allocation_moves_payment_id_idx').on(t.paymentId),
    index('payment_allocation_moves_created_at_idx').on(t.createdAt),
    check('payment_allocation_moves_amount_check', sql`${t.amount} <> 0`),
  ],
);
