import type { GuardianCoverage } from '@lg/contracts';
import { formatDate, miniappMessages as t } from '@lg/i18n';
import { EmptyState } from '@lg/ui-tg';
import { QrCode, Send } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ConfirmSheet } from './kit.js';

const p = t.parentless;
const fill = (text: string, n: number) => text.replace('{n}', String(n));

/** Katta son va ikki qator izoh, ostida shu ishning tugmasi. */
function Job(props: { n: number; line: string; hint: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[22px] bg-bg p-4">
      <div className="mb-1 flex items-center gap-3.5">
        <b className="min-w-[62px] text-[52px] leading-none font-bold tracking-tight text-link tabular-nums">
          {props.n}
        </b>
        <p className="min-w-0 text-base leading-snug text-text">
          {props.line}
          <br />
          {props.hint}
        </p>
      </div>
      {props.children}
    </section>
  );
}

function Remind(props: { data: GuardianCoverage; busy: boolean; onRemind: () => void }) {
  const [ask, setAsk] = useState(false);
  const { count, ready, lastSentAt } = props.data.onBot;
  return (
    <Job n={count} line={p.selfOn} hint={p.selfOnHint}>
      <button
        type="button"
        disabled={ready === 0 || props.busy}
        onClick={() => setAsk(true)}
        className="flex min-h-13 items-center justify-center gap-2.5 rounded-[15px] bg-primary px-3 text-base font-semibold text-primary-text active:opacity-80 disabled:opacity-50"
      >
        <Send className="size-5 shrink-0" aria-hidden />
        {ready === 0 ? p.allSent : fill(p.remind, ready)}
      </button>
      <p className="text-center text-sm text-balance text-text-muted">
        {lastSentAt
          ? p.lastSent.replace('{date}', formatDate(new Date(lastSentAt), { withYear: false }))
          : p.remindHint}
      </p>
      <ConfirmSheet
        open={ask}
        title={fill(p.remindAsk, ready)}
        action={p.remindAction}
        onClose={() => setAsk(false)}
        onConfirm={props.onRemind}
      >
        <p className="rounded-2xl bg-bg p-4 text-center text-sm text-text-muted">
          {p.remindHint} {p.remindRule}
        </p>
      </ConfirmSheet>
    </Job>
  );
}

function Groups(props: { data: GuardianCoverage; onGroup: (groupId: string) => void }) {
  return (
    <Job n={props.data.offBot} line={p.selfOff} hint={p.selfOffHint}>
      {props.data.groups.map((g) => (
        <button
          key={g.groupId}
          type="button"
          onClick={() => props.onGroup(g.groupId)}
          className="flex min-h-13 items-center gap-3 rounded-[15px] bg-primary/12 px-4 py-2 text-left text-link active:opacity-70"
        >
          <QrCode className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 text-base font-semibold break-words">{g.name}</span>
          <span className="shrink-0 text-sm font-medium">{fill(p.group, g.offBot)}</span>
        </button>
      ))}
    </Job>
  );
}

/** F-01 «Ota-onasi botda yoʻq»: botdagi bolaga soʻrov yuborish, qolganiga guruh QR'i. */
export function ParentlessView(props: {
  data: GuardianCoverage;
  busy: boolean;
  note: string | null;
  onRemind: () => void;
  onGroup: (groupId: string) => void;
}) {
  const { data } = props;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-balance text-text">{p.title}</h1>
        {data.withoutParent > 0 && (
          <p className="mt-1 text-[15px] text-text-muted">{fill(p.summary, data.withoutParent)}</p>
        )}
      </header>
      {props.note && (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success">
          {props.note}
        </p>
      )}
      {data.withoutParent === 0 && <EmptyState title={p.empty} hint={p.emptyHint} />}
      {data.onBot.count > 0 && <Remind data={data} busy={props.busy} onRemind={props.onRemind} />}
      {data.offBot > 0 && <Groups data={data} onGroup={props.onGroup} />}
    </main>
  );
}
