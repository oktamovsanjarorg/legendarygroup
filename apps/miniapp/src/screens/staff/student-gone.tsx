import { formatMoney, formatYmd, miniappMessages as t } from '@lg/i18n';
import { ActionSheet, ListItem, Section, TextField } from '@lg/ui-tg';
import { LogOut } from 'lucide-react';
import { useState } from 'react';

const g = t.staffGone;

export interface StudentGoneProps {
  name: string;
  groups: readonly string[];
  /** Eng kech boshlangan aʼzolik kuni — undan oldingi sana boʻlmaydi (server ham tekshiradi). */
  from: string;
  today: string;
  /** Musbat — qarz, manfiy — oldindan toʻlagani. */
  debt: bigint;
  /** Birinchi hisob hali yozilmoqda (T-527) — qarz nomaʼlum. */
  billingPending?: boolean;
  busy: boolean;
  onLeave: (endDate: string) => void;
}

/** Tasdiqdan oldin pul holati: qarzi bor yoki oldindan toʻlagan puli qolyapti. */
function MoneyNote({ debt, pending }: { debt: bigint; pending?: boolean }) {
  const amount = (v: bigint) => formatMoney(v);
  let text: string | null = null;
  if (pending) text = g.pending;
  else if (debt > 0n) text = g.debt.replace('{amount}', amount(debt));
  else if (debt < 0n) text = g.advance.replace('{amount}', amount(-debt));
  if (!text) return null;
  const tone = debt > 0n ? 'bg-danger-bg text-danger' : 'bg-warning-bg text-warning';
  return (
    <p role="alert" className={`rounded-xl p-3 text-sm ${tone}`}>
      {text}
    </p>
  );
}

/**
 * T-530 «Ketdi»: sana → tasdiq. Hamma guruhdan chiqadi va arxivga oʻtadi (server — bitta amalda).
 * Boshqa sabab, izoh yoki bitta guruhdan chiqarish — avvalgidek guruh qatorida (MS-05a).
 */
export function StudentGone(p: StudentGoneProps) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(p.today);
  const valid = date !== '' && date >= p.from && date <= p.today;
  const show = () => {
    setDate(p.today);
    setOpen(true);
  };
  const confirm = () => {
    setOpen(false);
    p.onLeave(date);
  };
  return (
    <>
      <Section>
        <ListItem
          before={<LogOut className="size-5 text-danger" aria-hidden />}
          title={<span className="text-danger">{g.open}</span>}
          subtitle={g.hint}
          onClick={show}
          disabled={p.busy}
        />
      </Section>
      <ActionSheet
        open={open}
        title={g.title.replace('{name}', p.name)}
        cancelLabel={t.studentCard.cancel}
        onClose={() => setOpen(false)}
        actions={valid ? [{ label: g.confirm, tone: 'danger', onSelect: confirm }] : []}
      >
        <div className="flex flex-col gap-3 px-4 pb-4">
          <p className="text-sm text-text">{g.text.replace('{groups}', p.groups.join(', '))}</p>
          <MoneyNote debt={p.debt} pending={p.billingPending} />
          <TextField
            label={t.staffLeave.date}
            type="date"
            min={p.from}
            max={p.today}
            value={date}
            error={valid ? undefined : g.badDate.replace('{from}', formatYmd(p.from))}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </ActionSheet>
    </>
  );
}
