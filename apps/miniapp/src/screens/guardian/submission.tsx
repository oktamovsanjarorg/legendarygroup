import { formatDateShort, formatTime, miniappMessages as t } from '@lg/i18n';
import { ListItem, MoneyText, Section, ToneIcon, useMainButton } from '@lg/ui-tg';
import { Check, MessageCircle, X } from 'lucide-react';

/** BR-13: pending_review → confirmed | rejected (sabab bilan). */
export type SubmissionStatus =
  | { kind: 'pending_review' }
  | { kind: 'confirmed'; receiptNo: string }
  | { kind: 'rejected'; reason: string };

export interface Submission {
  childName: string;
  amount: bigint;
  sentAt: Date;
  status: SubmissionStatus;
}

const s9n = t.submission;

const Waiting = () => (
  <span
    aria-hidden
    className="block size-[38px] shrink-0 rounded-full border-2 border-dashed border-border min-[366px]:size-[42px]"
  />
);

const Done = () => <ToneIcon icon={Check} tone="green" />;

/** Uch bosqich: yuborildi → markaz tekshiradi → chek (yoki rad sababi). */
function Steps({ s, onReceipt }: { s: Submission; onReceipt: () => void }) {
  const { status } = s;
  const sent = `${formatDateShort(s.sentAt)} ${formatTime(s.sentAt)}`;
  return (
    <Section>
      <ListItem
        before={<Done />}
        title={s9n.stepSent}
        subtitle={s9n.sentOn.replace('{time}', sent)}
      />
      {status.kind === 'pending_review' && (
        <ListItem before={<Waiting />} title={s9n.stepReview} subtitle={s9n.stepReviewHint} />
      )}
      {status.kind === 'pending_review' && (
        <ListItem before={<Waiting />} title={s9n.stepDone} subtitle={s9n.stepDoneHint} />
      )}
      {status.kind === 'confirmed' && (
        <ListItem
          before={<Done />}
          title={s9n.confirmed}
          subtitle={`${s9n.receiptPdf} · ${status.receiptNo}`}
          chevron
          onClick={onReceipt}
        />
      )}
      {status.kind === 'rejected' && (
        <ListItem
          before={<ToneIcon icon={X} tone="red" />}
          title={s9n.stepRejected}
          subtitle={s9n.reason.replace('{reason}', () => status.reason)}
        />
      )}
    </Section>
  );
}

interface Props {
  s: Submission;
  onResend: () => void;
  onReceipt: () => void;
  onWrite: () => void;
}

/** MG-07 Chek holati (T-611): summa va bosqichlar; rad etilsa — «Qayta yuborish». */
export function SubmissionView({ s, onResend, onReceipt, onWrite }: Props) {
  useMainButton({
    text: s9n.resend,
    onClick: onResend,
    visible: s.status.kind === 'rejected',
  });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:max-w-2xl">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{s9n.sentTitle}</h1>
        <p className="text-[15px] text-text-muted">{s.childName}</p>
      </header>
      <MoneyText amount={s.amount} className="text-center text-3xl font-bold" />
      <Steps s={s} onReceipt={onReceipt} />
      <Section>
        <ListItem
          before={<ToneIcon icon={MessageCircle} tone="violet" />}
          title={s9n.write}
          subtitle={s9n.writeHint}
          chevron
          onClick={onWrite}
        />
      </Section>
    </main>
  );
}
