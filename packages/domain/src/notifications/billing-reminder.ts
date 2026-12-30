/** BR-21: muddatdan shuncha kun oʻtsa ota-onaga avtomatik eslatma toʻxtaydi, direktor qoʻngʻiroq qiladi. */
export const CALL_AFTER_DAYS = 28;

export interface ReminderInvoice {
  /** `YYYY-MM-DD` */
  dueDate: string;
  outstanding: bigint;
}

export interface ReminderSum {
  amount: bigint;
  dueDate: string;
}

/**
 * Muddati oʻtgani va hali kelmagani alohida: oʻtgani — jami summa, eng eski muddat bilan; kelmagani —
 * faqat eng yaqin muddatdagi toʻlov(lar). Muddat kuni hali «oʻtgan» emas.
 */
export function splitReminder(
  invoices: readonly ReminderInvoice[],
  today: string,
): { overdue?: ReminderSum; next?: ReminderSum } {
  const sorted = [...invoices].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const sum = (list: readonly ReminderInvoice[]): ReminderSum | undefined =>
    list[0] && {
      amount: list.reduce((total, i) => total + i.outstanding, 0n),
      dueDate: list[0].dueDate,
    };
  const upcoming = sorted.filter((i) => i.dueDate >= today);
  const overdue = sum(sorted.filter((i) => i.dueDate < today));
  const next = sum(upcoming.filter((i) => i.dueDate === upcoming[0]?.dueDate));
  return { ...(overdue ? { overdue } : {}), ...(next ? { next } : {}) };
}

/** Matn (Sanjar, 2026-12-30). `amount` — muddatsiz qarz va eski navbatdagi xabarlar. */
export function billingReminderBody(p: Record<string, unknown>): string {
  const name = String(p.studentName ?? 'Farzandingiz').trim();
  const next = p.nextAmount ? `${String(p.nextAmount)}, ${String(p.nextDate)}gacha` : null;
  let line: string;
  if (p.overdueAmount) {
    line = `${name}ning ${String(p.overdueAmount)} toʻlovi kutilmoqda, muddati ${String(p.overdueDate)} edi.`;
    if (next) line += ` Navbatdagi toʻlov: ${next}.`;
  } else if (next) {
    line = `${name}ning navbatdagi toʻlovi: ${next}.`;
  } else {
    line = `${name}ning ${String(p.amount ?? '')} toʻlovi kutilmoqda.`;
  }
  return `Assalomu alaykum! ${line} Toʻlagan boʻlsangiz, chekni ilovadan yuboring.`;
}
