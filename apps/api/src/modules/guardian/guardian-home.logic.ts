import type { ChatItem, GuardianAttention, GuardianLastTest, Invoice } from '@lg/contracts';

/** «Yangi» natija / markaz javobi — shu muddat ichida boʻlsa Diqqat kartasiga chiqadi. */
export const ATTENTION_FRESH_MS = 3 * 24 * 60 * 60 * 1000;

export interface AttentionInput {
  now: Date;
  /** BR-20: ledger balansi teskari — musbat qarz. `null` — moliya koʻrinmaydi (ustoz). */
  debt: bigint | null;
  invoices: readonly Pick<Invoice, 'dueDate' | 'status'>[];
  /** Bugungi davomat qatorlari. */
  today: readonly { status: string; groupName: string }[];
  last: { test: GuardianLastTest; submittedAt: Date } | null;
  /** Ota-onaning yozishmasi (eskidan yangiga); xodim koʻrinishida — boʻsh. */
  chat: readonly Pick<ChatItem, 'kind' | 'direction' | 'createdAt' | 'text'>[];
}

const fresh = (now: Date, at: Date) =>
  now.getTime() - at.getTime() <= ATTENTION_FRESH_MS && at <= now;

/** Eng yaqin toʻlanmagan hisob muddati (muddati oʻtgani ham). */
function nearestDue(invoices: AttentionInput['invoices']): string | null {
  const due = invoices
    .filter((i) => i.status === 'open' || i.status === 'partially_paid')
    .map((i) => i.dueDate)
    .sort();
  return due[0] ?? null;
}

/** Markazning oxirgi javobi — u ota-onaning oxirgi xabaridan keyin boʻlsa va yangi boʻlsa. */
function centerReply(now: Date, chat: AttentionInput['chat']): GuardianAttention | null {
  const last = chat.filter((c) => c.kind === 'message').at(-1);
  if (!last || last.direction !== 'out') return null;
  const at = new Date(last.createdAt);
  return fresh(now, at) ? { kind: 'center_reply', at: last.createdAt, text: last.text } : null;
}

/** T-260 (§B1): «Diqqat» bandlari muhimlik tartibida — qarz, bugun kelmadi, yangi natija, markaz javobi. */
export function buildAttention(i: AttentionInput): GuardianAttention[] {
  const out: GuardianAttention[] = [];
  if (i.debt !== null && i.debt > 0n)
    out.push({ kind: 'debt', amount: i.debt.toString(), dueDate: nearestDue(i.invoices) });
  const absent = i.today.find((a) => a.status === 'absent');
  if (absent) out.push({ kind: 'absent_today', groupName: absent.groupName });
  if (i.last && fresh(i.now, i.last.submittedAt))
    out.push({
      kind: 'new_result',
      testId: i.last.test.testId,
      title: i.last.test.title,
      percent: i.last.test.percent,
    });
  const reply = centerReply(i.now, i.chat);
  if (reply) out.push(reply);
  return out;
}
