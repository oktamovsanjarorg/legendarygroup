import { formatMoney, formatTime, miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  ImageViewer,
  ListItem,
  readMoney,
  RowField,
  RowValue,
  Section,
  ToneIcon,
  useHaptic,
  useMainButton,
  useWide,
} from '@lg/ui-tg';
import { AlertTriangle, Lock, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Pair } from './form-kit.js';
import { RejectSheet } from './reject-sheet.js';

const r = t.review;

export interface QueueItem {
  id: string;
  studentId?: string | undefined;
  imageUrl: string;
  studentName: string;
  groupName: string;
  guardianName: string;
  amount: bigint;
  comment?: string;
  sentAt: Date;
  /** BR-15: o'xshash chek (ogohlantirish, bloklamaydi). */
  duplicateOf?: { sentAt: Date; amount: bigint };
  /** canReviewSubmission: boshqa Admin ochib turibdi (yumshoq lock 5 daq). */
  lockedBy?: string;
}

function Note({ tone, icon, children }: { tone: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className={`flex gap-2 rounded-xl p-3 text-sm ${tone}`}>
      {icon}
      <span>{children}</span>
    </div>
  );
}

/** Sarlavha, kim yuborgani, navbatdagi oʻrni, lock va dublikat ogohlantirishlari. */
function ReviewHeader({
  item,
  position,
  total,
}: {
  item: QueueItem;
  position: number;
  total: number;
}) {
  return (
    <>
      <header className="flex items-start justify-between gap-3 px-1">
        <span className="flex min-w-0 flex-col">
          <h1 className="text-2xl font-bold text-text">{r.cheque}</h1>
          <p className="text-sm text-text-muted">
            {[
              item.studentName,
              item.groupName,
              r.sentBy
                .replace('{name}', item.guardianName)
                .replace('{time}', formatTime(item.sentAt)),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </span>
        <span className="shrink-0 rounded-[10px] bg-bg px-2.5 py-1 text-sm font-semibold tabular-nums text-text-muted">
          {r.position.replace('{i}', String(position)).replace('{n}', String(total))}
        </span>
      </header>
      {item.lockedBy && (
        <Note
          tone="bg-surface-alt text-text-muted"
          icon={<Lock className="size-5 shrink-0" aria-hidden />}
        >
          {r.locked.replace('{name}', item.lockedBy)}
        </Note>
      )}
      {item.duplicateOf && (
        <Note
          tone="bg-warning-bg text-warning"
          icon={<AlertTriangle className="size-5 shrink-0" aria-hidden />}
        >
          {r.duplicate
            .replace('{time}', formatTime(item.duplicateOf.sentAt))
            .replace('{amount}', formatMoney(item.duplicateOf.amount))}
        </Note>
      )}
    </>
  );
}

interface Props {
  item: QueueItem | null;
  position: number;
  total: number;
  busy?: boolean;
  onApprove: (id: string, amount: bigint) => void;
  onReject: (id: string, reason: string) => void;
  /** «Shundan keyin» qatori: shu summani server qanday taqsimlashi. */
  after?: (studentId: string, amount: bigint) => ReactNode;
}

function Amount(p: {
  item: QueueItem;
  value: bigint | null;
  onChange: (v: bigint | null) => void;
  after: Props['after'];
}) {
  return (
    <Section>
      <RowField
        label={r.amount}
        inputMode="numeric"
        autoComplete="off"
        value={p.value === null ? '' : formatMoney(p.value, { withCurrency: false })}
        onChange={(e) => p.onChange(readMoney(e.target.value))}
      />
      {p.value !== null && p.item.studentId && p.after?.(p.item.studentId, p.value)}
    </Section>
  );
}

function Cheque({ item }: { item: QueueItem }) {
  return (
    <>
      <ImageViewer
        src={item.imageUrl}
        alt={item.studentName}
        hint={r.zoomHint}
        errorLabel={r.imageError}
      />
      {item.comment && (
        <Section>
          <li>
            <RowValue label={r.comment} value={item.comment} />
          </li>
        </Section>
      )}
    </>
  );
}

function RejectRow(p: { disabled: boolean; onClick: () => void }) {
  return (
    <>
      <Section>
        <ListItem
          before={<ToneIcon icon={X} tone="red" />}
          title={<span className="text-danger">{r.reject}</span>}
          subtitle={r.rejectPick}
          chevron
          disabled={p.disabled}
          onClick={p.onClick}
        />
      </Section>
      <p className="px-3 text-[15px] text-text-muted">{r.bankReminder}</p>
    </>
  );
}

/**
 * MS-02 Chek navbati (FR-PAY-4, BR-13/14/15): ≤ 3 teginish — bildirishnoma → ochish →
 * **Tasdiqlash**. Summa chekdagi haqiqiy summaga tahrirlanadi (audit). Rad etish — sabab bilan.
 */
function ReviewScreen({ item, position, total, busy, onApprove, onReject, after }: Props) {
  const [amount, setAmount] = useState<bigint | null>(item?.amount ?? null);
  const [rejecting, setRejecting] = useState(false);
  const h = useHaptic();
  const wide = useWide();
  const locked = Boolean(item?.lockedBy);
  useMainButton({
    text: amount === null ? r.approve : r.approveSum.replace('{sum}', formatMoney(amount)),
    onClick: () => item && amount !== null && onApprove(item.id, amount),
    disabled: amount === null || locked,
    loading: busy,
    visible: item !== null,
  });
  if (!item)
    return (
      <>
        {wide && <h1 className="px-4.5 pt-3 text-2xl font-bold text-text">{r.title}</h1>}
        <EmptyState title={r.empty} hint={r.emptyHint} />
      </>
    );
  const reject = (reason: string) => {
    setRejecting(false);
    h.warning();
    onReject(item.id, reason);
  };
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <ReviewHeader item={item} position={position} total={total} />
      <Pair
        tight
        left={<Cheque item={item} />}
        right={
          <>
            <Amount item={item} value={amount} onChange={setAmount} after={after} />
            <RejectRow disabled={locked || busy === true} onClick={() => setRejecting(true)} />
          </>
        }
      />
      {rejecting && <RejectSheet onClose={() => setRejecting(false)} onReject={reject} />}
    </main>
  );
}

/**
 * Har chek uchun holat (summa tahriri, sabab) yangidan: navbat keyingisiga o'tganda oldingi
 * chekning summasi qolib ketmasin — `key` bilan qayta yaratiladi.
 */
export function ReviewView(props: Props) {
  return <ReviewScreen key={props.item?.id ?? 'empty'} {...props} />;
}
