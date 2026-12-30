import { z } from 'zod';

/** Billing va moliya konstantalari (T-202, FR-BIL-1/2, BR-1/2/6/20). */

export const INVOICE_STATUSES = ['open', 'paid', 'partially_paid', 'void'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_LINE_KINDS = ['tuition', 'penalty', 'credit', 'discount'] as const;
export type InvoiceLineKind = (typeof INVOICE_LINE_KINDS)[number];

export const LEDGER_ENTRY_TYPES = [
  'invoice',
  'payment',
  'discount',
  'penalty',
  'refund',
  'reversal',
  'credit',
  /** BR-39: qarzni hisobdan chiqarish (kechirish) — to'lov emas, ustoz foiziga kirmaydi. */
  'write_off',
] as const;
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number];

export const PAYMENT_METHODS = ['cash', 'card', 'bank', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_SUBMISSION_STATUSES = ['pending_review', 'confirmed', 'rejected'] as const;
export type PaymentSubmissionStatus = (typeof PAYMENT_SUBMISSION_STATUSES)[number];

/** Musbat summa, soʻm (BR-11): 0 soʻmlik toʻlov/qaytarish yoʻq. */
export const PositiveAmountSchema = z.string().regex(/^0*[1-9]\d*$/, 'AMOUNT_POSITIVE_DIGITS');

export const PeriodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'PERIOD_FORMAT_YYYY_MM');

export const InvoiceLineSchema = z.object({
  id: z.string().uuid(),
  invoiceId: z.string().uuid(),
  enrollmentId: z.string().uuid().nullable(),
  kind: z.enum(INVOICE_LINE_KINDS),
  amount: z.string(),
  description: z.string(),
  createdAt: z.string(),
  /** Shu qatorga taqsimlangan pul (BR-12); faqat hisob ichida keladi. */
  paid: z.string().optional(),
});
export type InvoiceLine = z.infer<typeof InvoiceLineSchema>;

export const InvoiceSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  studentId: z.string().uuid(),
  period: PeriodSchema,
  dueDate: z.string(),
  total: z.string(),
  status: z.enum(INVOICE_STATUSES),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const InvoiceWithLinesSchema = InvoiceSchema.extend({
  lines: z.array(InvoiceLineSchema),
});
export type InvoiceWithLines = z.infer<typeof InvoiceWithLinesSchema>;

export const LedgerEntrySchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  studentId: z.string().uuid(),
  entryType: z.enum(LEDGER_ENTRY_TYPES),
  amount: z.string(),
  refTable: z.string().nullable(),
  refId: z.string().uuid().nullable(),
  occurredAt: z.string(),
  createdAt: z.string(),
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

/**
 * T-529: «Dekabr to'langan» — hisob va taqsimotlardan (to'lov yozuvidagi muddatdan emas).
 * `partial` — shu oyga bir qismi to'langan.
 */
export const PaidMonthsSchema = z.object({
  status: z.enum(['paid', 'partial']),
  from: PeriodSchema,
  /** Oldindan to'langan oxirgi oy; bir oy bo'lsa — `from` bilan teng. */
  to: PeriodSchema,
  until: z.string().nullable(),
  billed: z.string(),
  paid: z.string(),
  /** Bosilganda ochiladigan chek (shu oyni yopgan oxirgi to'lov). */
  paymentId: z.string().nullable(),
  receiptNumber: z.string().nullable(),
});
export type PaidMonthsDto = z.infer<typeof PaidMonthsSchema>;

export const StudentLedgerSummarySchema = z.object({
  studentId: z.string().uuid(),
  balance: z.string(),
  totalDebt: z.string(),
  totalAdvance: z.string(),
  isCritical: z.boolean(),
  /** T-527: guruhga hozirgina yozilgan — birinchi oy hisobi hali yozilmoqda (balans to'liq emas). */
  billingPending: z.boolean(),
  /** T-529: joriy (yoki oldingi) oy holati; to'lov tegmagan bo'lsa — `null`. */
  paidMonths: PaidMonthsSchema.nullable(),
});
export type StudentLedgerSummary = z.infer<typeof StudentLedgerSummarySchema>;

/** T-527: ro'yxat sahifasidagi o'quvchilar balansi — bitta so'rov (har biriga alohida emas). */
export const StudentBalancesQuery = z.object({
  ids: z
    .string()
    .transform((s) => s.split(',').filter(Boolean))
    .pipe(z.array(z.uuid()).min(1).max(100)),
});
export type StudentBalancesQueryInput = z.output<typeof StudentBalancesQuery>;
export const StudentBalanceItemSchema = z.object({
  studentId: z.string(),
  /** `−Σ ledger`: manfiy — qarz, musbat — avans. */
  balance: z.string(),
});
export type StudentBalanceItem = z.infer<typeof StudentBalanceItemSchema>;

export const InvoiceListQuery = z.object({
  period: PeriodSchema.optional(),
  studentId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(),
  status: z.enum(INVOICE_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});
export type InvoiceListQueryInput = z.infer<typeof InvoiceListQuery>;

export const LedgerListQuery = z.object({
  entryType: z.enum(LEDGER_ENTRY_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});
export type LedgerListQueryInput = z.infer<typeof LedgerListQuery>;

export const GenerateInvoicesRequest = z.object({
  period: PeriodSchema,
  dueDate: z.iso.date().optional(),
});
export type GenerateInvoicesInput = z.infer<typeof GenerateInvoicesRequest>;

/**
 * BR-40 (T-529): qaysi muddat uchun ekani so'ralmaydi — server hisobdan oladi (pul qaysi oyni
 * yopsa, chekda shu). Eski ilova yuborgan `coversFrom`/`coversUntil` e'tiborga olinmaydi.
 */
export const CreatePaymentRequest = z.object({
  studentId: z.string().uuid(),
  amount: PositiveAmountSchema,
  method: z.enum(PAYMENT_METHODS),
  paidAt: z.iso.datetime({ offset: true }).optional(),
  notes: z.string().max(500).optional(),
  submissionId: z.string().uuid().optional(),
});
export type CreatePaymentInput = z.infer<typeof CreatePaymentRequest>;

export const PaymentAllocationSchema = z.object({
  invoiceLineId: z.string().uuid(),
  amount: z.string(),
});
export type PaymentAllocation = z.infer<typeof PaymentAllocationSchema>;

export const PaymentDetailSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  studentId: z.string().uuid(),
  amount: z.string(),
  method: z.enum(PAYMENT_METHODS),
  paidAt: z.string(),
  receivedBy: z.string().uuid().nullable(),
  receiptNumber: z.string().nullable(),
  allocations: z.array(PaymentAllocationSchema),
  advance: z.string(),
  /** T-195 (BR-40): qaysi muddat uchun; eski to'lovlarda `null`. */
  coversFrom: z.string().nullable(),
  coversUntil: z.string().nullable(),
  createdAt: z.string(),
  /** Faqat kiritish javobida: chek botda nechta ota-onaga ketdi (0 — hech kimga). */
  guardiansNotified: z.number().int().min(0).optional(),
  /** Ulangan ota-ona yoʻq edi — chek oʻquvchining oʻziga ketdi. */
  studentNotified: z.boolean().optional(),
  /** Faqat roʻyxatda: cheki bekor qilingan (BR-16) — pul hisoblanmaydi. */
  cancelled: z.boolean().optional(),
});
export type PaymentDetail = z.infer<typeof PaymentDetailSchema>;

export const PublicReceiptSchema = z.object({
  number: z.string(),
  amount: z.string(),
  paidAt: z.string(),
  method: z.enum(PAYMENT_METHODS),
  isCancelled: z.boolean(),
  cancelReason: z.string().nullable(),
  /** T-529: pul yopgan va oldindan to'langan oylar (`YYYY-MM`); bo'sh — bekor qilingan. */
  periods: z.array(PeriodSchema),
});
export type PublicReceipt = z.infer<typeof PublicReceiptSchema>;

export const PaymentListQuery = z.object({
  studentId: z.string().uuid().optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});
export type PaymentListQueryInput = z.infer<typeof PaymentListQuery>;

export const SetEnrollmentDiscountRequest = z.object({
  percent: z.number().int().min(0).max(100),
  reason: z.string().trim().min(3).max(500),
});
export type SetEnrollmentDiscountInput = z.infer<typeof SetEnrollmentDiscountRequest>;

export const WaivePenaltyRequest = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type WaivePenaltyInput = z.infer<typeof WaivePenaltyRequest>;

export const ReversePaymentRequest = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type ReversePaymentInput = z.infer<typeof ReversePaymentRequest>;

export const RefundPaymentRequest = z.object({
  studentId: z.string().uuid(),
  amount: PositiveAmountSchema,
  method: z.enum(PAYMENT_METHODS),
  reason: z.string().trim().min(3).max(500),
});
export type RefundPaymentInput = z.infer<typeof RefundPaymentRequest>;

export const CloseCashRequest = z.object({
  date: z.iso.date('INVALID_DATE'),
  countedCash: z.string().regex(/^\d{1,12}$/, 'COUNTED_CASH_MUST_BE_DIGITS'),
  note: z.string().trim().max(500).optional(),
});
export type CloseCashInput = z.infer<typeof CloseCashRequest>;

export const CashClosingSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  date: z.string(),
  expectedCash: z.string(),
  countedCash: z.string(),
  diff: z.string(),
  closedBy: z.string().uuid(),
  closedByName: z.string().optional(),
  note: z.string().nullable(),
  createdAt: z.string(),
});
export type CashClosing = z.infer<typeof CashClosingSchema>;

export const CashClosingListQuery = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  /** Oldingi sahifadagi oxirgi sana (shu kundan eskilar qaytadi). */
  cursor: z.iso.date().optional(),
});
export type CashClosingListQueryInput = z.infer<typeof CashClosingListQuery>;

export const DEBTOR_BUCKETS = ['all', 'd0_7', 'd8_30', 'd30'] as const;
export type DebtorBucket = (typeof DEBTOR_BUCKETS)[number];

export const DebtorItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  code: z.string(),
  group: z.string(),
  debt: z.string(),
  overdueDays: z.number().int().min(0),
  lastPayment: z.string().nullable(),
  reminders: z.number().int().min(0),
  critical: z.boolean(),
  /** Qo'ng'iroq uchun asosiy ota-ona. */
  guardian: z.object({ name: z.string(), phone: z.string() }).nullable(),
  /** Eslatma yetib boradigan ota-ona bor: ulangan, «Xabar oladi», botni bloklamagan (Q-100). */
  canRemind: z.boolean(),
  /** Bugun qo'lda eslatma yuborilgan (kuniga bitta). */
  remindedToday: z.boolean(),
  /** Arxivdagi o'quvchi — qarz qoladi (T-165), avtomatik eslatma yo'q. */
  archived: z.boolean(),
  /** Cheki tekshiruvda: avtomatik eslatma kutadi, qoʻlda yuborish mumkin. */
  receiptPending: z.boolean(),
});
export type DebtorItem = z.infer<typeof DebtorItemSchema>;

export const DebtorListQuery = z.object({
  bucket: z.enum(DEBTOR_BUCKETS).optional().default('all'),
  groupId: z.string().uuid().optional(),
  // `z.coerce.boolean()` emas: u "false" satrini ham rost deb o'qiydi
  criticalOnly: z.stringbool().optional(),
  /** Faqat eslatma yetib bormaydiganlar — ularga qo'ng'iroq qilinadi (T-530). */
  unreachable: z.stringbool().optional(),
  search: z.string().trim().max(100).optional(),
  /** Kompyuter jadvalidagi tartib; yoʻq — eng koʻp kechikkan birinchi. */
  sort: z.enum(['overdue', 'debt', 'name', 'group']).optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});
export type DebtorListQueryInput = z.infer<typeof DebtorListQuery>;

export const DebtorListResponseSchema = z.object({
  items: z.array(DebtorItemSchema),
  totalDebt: z.string(),
  /** Filtrdagi qarzdorlar soni (barcha sahifalar). */
  count: z.number().int(),
  /** Shu filtrda eslatma yetib bormaydiganlar soni (`unreachable` tanlovidan qat'i nazar). */
  unreachableCount: z.number().int(),
  /** Har muddatda nechta qarzdor (`bucket` tanlovidan qat'i nazar, qolgan filtrlar bilan). */
  bucketCounts: z.record(z.enum(DEBTOR_BUCKETS), z.number().int()),
  nextCursor: z.string().nullable(),
});
export type DebtorListResponse = z.infer<typeof DebtorListResponseSchema>;

/** «N kishiga eslatish» (T-561, BR-21): kimga va qanday matn — yuborishdan oldin ko'riladi. */
export const BulkReminderPreviewSchema = z.object({
  items: z.array(
    z.object({
      studentId: z.string().uuid(),
      name: z.string(),
      guardian: z.string(),
      debt: z.string(),
      receiptPending: z.boolean(),
      /** Ota-onaga boradigan matnning o'zi. */
      text: z.string(),
    }),
  ),
  /** Ota-onasi bugun eslatma olgan (avtomatik ham) — ro'yxatda yo'q, xabar ketmaydi. */
  remindedToday: z.number().int().min(0),
});
export type BulkReminderPreview = z.infer<typeof BulkReminderPreviewSchema>;

export const BulkReminderRequest = z.object({
  studentIds: z.array(z.string().uuid()).min(1).max(500),
});
export type BulkReminderInput = z.infer<typeof BulkReminderRequest>;

export const BulkReminderResponseSchema = z.object({
  sent: z.number().int().min(0),
  /** Ko'rilgandan keyin to'lagan, eslatma olgan yoki yuborib bo'lmagan. */
  skipped: z.number().int().min(0),
});
export type BulkReminderResponse = z.infer<typeof BulkReminderResponseSchema>;

export const SendReminderResponseSchema = z.object({
  success: z.boolean(),
  reminderCount: z.number().int(),
  sentAt: z.string(),
});
export type SendReminderResponse = z.infer<typeof SendReminderResponseSchema>;

export const ReceiptVerifyResponseSchema = z.object({
  kind: z.enum(['valid', 'reversed']),
  number: z.string(),
  date: z.string(),
  amount: z.string(),
  center: z.string(),
});
export type ReceiptVerifyResponse = z.infer<typeof ReceiptVerifyResponseSchema>;
