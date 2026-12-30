import type { StudentJoinRequestItem } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { Avatar } from '@lg/ui-tg';
import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Joined } from '../../data/parent-connect.js';
import { strongOf } from './join-requests.js';

const c = t.parentConnect;

const STATUS = {
  justNow: c.justNow,
  waiting: c.waiting,
  done: c.done,
  parentOnly: c.parentOnly,
} as const;

function Row(props: { name: string; status: ReactNode; end: ReactNode }) {
  return (
    <li className="flex min-h-15 flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2 first:border-t-0">
      <Avatar name={props.name} />
      <div className="min-w-0 flex-1 basis-36">
        <p className="text-base font-semibold break-words text-text">{props.name}</p>
        <p className="text-sm break-words text-text-muted">{props.status}</p>
      </div>
      {props.end}
    </li>
  );
}

/** Kirganlar (eng yangisi tepada) va roʻyxatda topilmaganlar. */
function People(props: {
  joined: readonly Joined[];
  unknown: readonly StudentJoinRequestItem[];
  busy: boolean;
  onAdd: (r: StudentJoinRequestItem) => void;
  onWho: (r: StudentJoinRequestItem) => void;
}) {
  if (props.joined.length + props.unknown.length === 0) return null;
  return (
    <ul aria-label={c.list} className="w-full max-w-sm rounded-[20px] bg-bg px-3.5 text-left">
      {props.unknown.map((r) => {
        const who = strongOf(r).length > 0;
        return (
          <Row
            key={r.id}
            name={r.fullName}
            status={
              <>
                {c.unknown}
                <span className="block whitespace-nowrap">{formatPhone(r.phone)}</span>
              </>
            }
            end={
              <button
                type="button"
                disabled={props.busy}
                onClick={() => (who ? props.onWho(r) : props.onAdd(r))}
                className="ml-auto min-h-11 shrink-0 rounded-[14px] bg-primary/12 px-3 text-sm font-semibold text-link active:opacity-70 disabled:opacity-50"
              >
                {who ? c.who : c.add}
              </button>
            }
          />
        );
      })}
      {props.joined.map((s) => (
        <Row
          key={s.studentId}
          name={s.fullName}
          status={STATUS[s.state]}
          end={
            <Check className="ml-auto size-5 shrink-0 text-success" strokeWidth={3} aria-hidden />
          }
        />
      ))}
    </ul>
  );
}

/**
 * Butun ekranli koʻk oyna: guruhning umumiy QR'i va kirganlar. Ikkala mavzuda bir xil koʻk.
 * «Orqaga» — Telegram tugmasi; kompyuterda yopish tugmasi ham bor.
 */
export function ParentConnectView(
  props: Parameters<typeof People>[0] & {
    name: string;
    total: number;
    /** QR yoki uning oʻrnidagi holat (yuklanmoqda, xato, oʻchirilgan). */
    qr: ReactNode;
    error: string | null;
    onClose: () => void;
  },
) {
  const count = props.total
    ? c.count.replace('{total}', String(props.total)).replace('{n}', String(props.joined.length))
    : c.allOn;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={props.name}
      className="fixed inset-0 z-30 overflow-y-auto bg-[#2563eb] text-white"
      style={{ paddingTop: 'var(--lg-safe-top, 0px)' }}
    >
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 px-3.5 pt-3 pb-6 text-center">
        <header className="flex w-full items-center gap-3 px-1">
          <h1 className="min-w-0 flex-1 text-left text-base font-bold break-words">{props.name}</h1>
          <p className="shrink-0 text-base" aria-live="polite">
            {count}
          </p>
          <button
            type="button"
            onClick={props.onClose}
            aria-label={c.close}
            className="hidden size-10 shrink-0 place-items-center rounded-full bg-white/15 desk:grid"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>
        {props.error && (
          <p role="alert" className="w-full rounded-xl bg-danger-bg p-3 text-sm text-danger">
            {props.error}
          </p>
        )}
        {props.qr}
        <p className="text-base text-balance">{c.scan}</p>
        <People
          joined={props.joined}
          unknown={props.unknown}
          busy={props.busy}
          onAdd={props.onAdd}
          onWho={props.onWho}
        />
      </div>
    </div>,
    document.body,
  );
}
