import type { GuardianAttention, GuardianLastTest } from '@lg/contracts';
import { formatDateShort, formatMoney, miniappMessages as t } from '@lg/i18n';
import { ArrowDown, ArrowUp, ChevronRight, CircleAlert } from 'lucide-react';

const a = t.attention;
const s = t.simpleHome;

export interface AttentionActions {
  onPay: () => void;
  onAbsence: () => void;
  onResult: (testId: string) => void;
  onChat: () => void;
}

function line(item: GuardianAttention): { title: string; hint?: string } {
  switch (item.kind) {
    case 'debt':
      return {
        title: a.debt.replace('{amount}', formatMoney(BigInt(item.amount))),
        hint: item.dueDate
          ? a.dueBy.replace('{date}', formatDateShort(new Date(`${item.dueDate}T00:00:00+05:00`)))
          : undefined,
      };
    case 'absent_today':
      return { title: a.absentToday, hint: item.groupName };
    case 'new_result':
      return { title: a.newResult.replace('{title}', item.title), hint: `${item.percent}%` };
    case 'center_reply':
      return { title: a.centerReply, hint: item.text ?? undefined };
  }
}

function target(item: GuardianAttention, p: AttentionActions): () => void {
  switch (item.kind) {
    case 'debt':
      return p.onPay;
    case 'absent_today':
      return p.onAbsence;
    case 'new_result':
      return () => p.onResult(item.testId);
    case 'center_reply':
      return p.onChat;
  }
}

/** MG-01 «Diqqat» kartasi (§B1): faqat band boʻlsa; har biri bosilganda oʻz ekraniga. */
export function AttentionCard({
  items,
  ...p
}: { items: readonly GuardianAttention[] } & AttentionActions) {
  if (items.length === 0) return null;
  return (
    <section aria-label={a.title} className="rounded-2xl border-2 border-warning bg-warning-bg p-3">
      <h2 className="flex items-center gap-2 px-1 pb-1 text-base font-bold uppercase text-warning">
        <CircleAlert className="size-5" aria-hidden />
        {a.title}
      </h2>
      {items.map((item) => {
        const l = line(item);
        return (
          <button
            key={item.kind}
            type="button"
            onClick={target(item, p)}
            className="flex w-full items-center gap-2 border-t border-warning/30 px-1 py-2.5 text-left first-of-type:border-0"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-lg font-semibold text-text">{l.title}</span>
              {l.hint && <span className="truncate text-sm text-text-muted">{l.hint}</span>}
            </span>
            <ChevronRight className="size-5 shrink-0 text-text-muted" aria-hidden />
          </button>
        );
      })}
    </section>
  );
}

/** Oxirgi onlayn test: foiz va guruh oʻrtachasiga nisbatan ↑↓ (oʻrin yoʻq — Q-42). */
export function LastTestCard({ test, onOpen }: { test: GuardianLastTest; onOpen: () => void }) {
  const avg = test.groupAverage;
  const up = avg !== null && test.percent >= avg;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex items-center gap-3 rounded-2xl bg-bg p-4 text-left"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold uppercase text-text-muted">{s.lastTest}</span>
        <span className="truncate text-lg text-text">{test.title}</span>
        {avg !== null && (
          <span
            className={`flex items-center gap-1 text-sm ${up ? 'text-success' : 'text-danger'}`}
          >
            <Icon className="size-4" aria-hidden />
            {up ? s.aboveAverage : s.belowAverage} · {s.groupAverage.replace('{n}', String(avg))}
          </span>
        )}
      </span>
      <span className="text-3xl font-bold tabular-nums text-text">{test.percent}%</span>
    </button>
  );
}
