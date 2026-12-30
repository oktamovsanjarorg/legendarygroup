import type { BulkReminderPreview, BulkReminderResponse } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, PrimaryButton, Section } from '@lg/ui-tg';
import { CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { plain } from './debtor-row.js';

const c = t.debtors;
const count = (text: string, n: number) => text.replace('{n}', String(n));

/** Yuborildi: nechtasiga ketdi, nechtasiga ketmadi va nega. */
export function RemindDoneView(p: { result: BulkReminderResponse; onClose: () => void }) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 pt-3 text-center">
      <CheckCircle2 className="size-12 text-success" aria-hidden />
      <h2 className="text-lg font-semibold text-text">{count(c.bulk.sent, p.result.sent)}</h2>
      {p.result.skipped > 0 && (
        <p className="text-[15px] text-text-muted">{count(c.bulk.skipped, p.result.skipped)}</p>
      )}
      <PrimaryButton onClick={p.onClose}>{c.bulk.done}</PrimaryButton>
    </div>
  );
}

/** «N kishiga eslatish» (T-561, BR-21): avval xabar matni va kimlarga ketishi, keyin «Yuborish». */
export function RemindAllView(p: {
  preview: BulkReminderPreview;
  sending: boolean;
  notice?: ReactNode;
  onSend: (studentIds: string[]) => void;
}) {
  const { items, remindedToday } = p.preview;
  const first = items[0];
  if (!first) return <p className="py-6 text-center text-base text-text-muted">{c.bulk.nobody}</p>;
  return (
    <>
      <h2 className="px-1 pt-1 text-xl font-bold text-text">{count(c.remindAll, items.length)}</h2>
      <Section title={c.bulk.message} footer={items.length > 1 ? c.bulk.messageNote : undefined}>
        <li className="px-3.5 py-3 text-base break-words whitespace-pre-line text-text">
          {first.text}
        </li>
      </Section>
      <Section
        title={count(c.bulk.list, items.length)}
        footer={remindedToday > 0 ? count(c.bulk.already, remindedToday) : undefined}
      >
        {items.map((x) => (
          <ListItem
            key={x.studentId}
            title={x.name}
            subtitle={x.receiptPending ? `${x.guardian} · ${c.receiptPending}` : x.guardian}
            after={
              <span className="text-base font-bold text-text tabular-nums">
                {plain(BigInt(x.debt))}
              </span>
            }
          />
        ))}
      </Section>
      {/* Uzun roʻyxatda ham tugma koʻrinib turadi */}
      <div className="sticky -bottom-4 -mx-4 flex flex-col gap-2 bg-surface px-4 pt-1 pb-4">
        <div className="empty:hidden [&>p]:mx-0 [&>p]:mt-0">{p.notice}</div>
        <PrimaryButton disabled={p.sending} onClick={() => p.onSend(items.map((x) => x.studentId))}>
          {count(c.bulk.send, items.length)}
        </PrimaryButton>
      </div>
    </>
  );
}
