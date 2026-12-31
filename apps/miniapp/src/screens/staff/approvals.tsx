import { formatDate, formatMoney, formatTime, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  EmptyState,
  ListItem,
  RowField,
  Section,
  StatusChip,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CalendarDays, MessageCircle, Percent, Wallet, X } from 'lucide-react';
import { useState } from 'react';
import { ConfirmSheet } from './kit.js';
import { Screen } from './form-kit.js';

export type ApprovalType = keyof typeof t.approvals.types;

export interface ApprovalRequest {
  id: string;
  type: ApprovalType;
  requestedBy: string;
  reason: string;
  /** Ro'yxatda: «o'quvchi · guruh» va «summa · kun». */
  summary: { who: string; what: string };
  /** Payload'ning odam o'qiydigan qatorlari (masalan, "Chegirma: 25%"). */
  details: readonly { label: string; value: string }[];
  student: { id: string | null; name: string; group: string | null } | null;
  /** Chegirma soʻrovida: narxni server hisoblashi uchun. */
  discount: { enrollmentId: string; percent: number } | null;
  /** 02 §5: 48 soat, keyin avtomatik bekor. */
  expiresAt: Date;
}

const deadline = (d: Date) =>
  t.approvals.until.replace('{time}', `${formatDate(d, { withYear: false })} ${formatTime(d)}`);

/** MS-03 Tasdiqlash so'rovlari ro'yxati (faqat Director). */
export function ApprovalsView({
  items,
  onOpen,
}: {
  items: readonly ApprovalRequest[];
  onOpen: (r: ApprovalRequest) => void;
}) {
  return (
    <Screen title={t.approvals.title} narrow>
      {items.length === 0 ? (
        <EmptyState title={t.approvals.empty} />
      ) : (
        <Section>
          {items.map((r) => (
            <ListItem
              key={r.id}
              before={<Avatar name={r.student?.name ?? r.requestedBy} />}
              title={r.student?.name ?? t.approvals.types[r.type]}
              subtitle={[
                r.student ? t.approvals.types[r.type] : null,
                r.summary.what,
                t.approvals.asking.replace('{name}', r.requestedBy),
              ]
                .filter(Boolean)
                .join(' · ')}
              chevron
              onClick={() => onOpen(r)}
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}

/** Serverdagi hisob: hozirgi oylik narx va chegirmadan keyingisi (soʻm, matn). */
export interface ApprovalPrice {
  before: string;
  after: string;
}

interface DecisionProps {
  r: ApprovalRequest;
  price?: ApprovalPrice;
  busy?: boolean;
  onStudent?: (id: string) => void;
  onApprove: () => void;
  onReject: (comment: string) => void;
}

const money = (v: string) => formatMoney(BigInt(v), { withCurrency: false });

function DiscountRow({ percent, price }: { percent: number; price?: ApprovalPrice }) {
  return (
    <ListItem
      before={<ToneIcon icon={Percent} tone="amber" />}
      title={t.approvals.discountRow.replace('{percent}', String(percent))}
      subtitle={t.approvals.monthly}
      after={
        price && (
          <span className="flex flex-wrap items-baseline justify-end gap-x-2">
            <s className="text-sm text-text-muted">{money(price.before)}</s>
            <span className="font-bold text-success">{money(price.after)}</span>
          </span>
        )
      }
    />
  );
}

/** Chegirmadan boshqa soʻrovlar: summa, holat va kun — har biri oʻz qatorida. */
function DetailRows({ r }: { r: ApprovalRequest }) {
  const skip: string[] = [t.approvals.fields.student, t.approvals.fields.group];
  return r.details
    .filter((d) => !skip.includes(d.label))
    .map((d) => (
      <ListItem
        key={d.label}
        before={
          d.label === t.approvals.fields.amount ? (
            <ToneIcon icon={Wallet} tone="green" />
          ) : (
            <ToneIcon icon={CalendarDays} tone="slate" />
          )
        }
        title={d.value}
        subtitle={d.label}
      />
    ));
}

function RequestCard({ r, price, onStudent }: Pick<DecisionProps, 'r' | 'price' | 'onStudent'>) {
  const who = r.student;
  const id = who?.id;
  return (
    <Section>
      {who && (
        <ListItem
          before={<Avatar name={who.name} />}
          title={who.name}
          subtitle={who.group ?? undefined}
          chevron={Boolean(id && onStudent)}
          onClick={id && onStudent ? () => onStudent(id) : undefined}
        />
      )}
      {r.discount ? (
        <DiscountRow percent={r.discount.percent} price={price} />
      ) : (
        <DetailRows r={r} />
      )}
      <ListItem
        before={<ToneIcon icon={MessageCircle} tone="blue" />}
        title={<span className="break-words">{r.reason}</span>}
        subtitle={t.approvals.reason}
      />
    </Section>
  );
}

/** MS-03 → qaror: «Ruxsat berish» (asosiy tugma) yoki «Rad etish» (tasdiq bilan). */
export function ApprovalDecisionView(p: DecisionProps) {
  const { r } = p;
  const [comment, setComment] = useState('');
  const [rejecting, setRejecting] = useState(false);
  useMainButton({
    text: r.discount ? `${t.approvals.grant} · ${r.discount.percent}%` : t.approvals.grant,
    onClick: p.onApprove,
    loading: p.busy,
  });
  return (
    <Screen
      narrow
      title={t.approvals.titles[r.type]}
      subtitle={t.approvals.asking.replace('{name}', r.requestedBy)}
      action={<StatusChip tone="warning">{deadline(r.expiresAt)}</StatusChip>}
    >
      <RequestCard r={r} price={p.price} onStudent={p.onStudent} />
      <Section>
        <RowField
          label={t.approvals.reply}
          placeholder={t.approvals.replyOptional}
          value={comment}
          maxLength={500}
          onChange={(e) => setComment(e.target.value)}
        />
      </Section>
      <Section>
        <ListItem
          before={<ToneIcon icon={X} tone="red" />}
          title={<span className="text-danger">{t.approvals.reject}</span>}
          chevron
          disabled={p.busy}
          onClick={() => setRejecting(true)}
        />
      </Section>
      <ConfirmSheet
        open={rejecting}
        title={t.approvals.rejectTitle}
        action={t.approvals.reject}
        danger
        onClose={() => setRejecting(false)}
        onConfirm={() => p.onReject(comment.trim())}
      />
    </Screen>
  );
}
