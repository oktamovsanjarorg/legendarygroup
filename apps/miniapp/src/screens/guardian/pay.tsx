import { miniappMessages as t } from '@lg/i18n';
import {
  BottomSheet,
  ChildSwitcher,
  type ChildTab,
  CopyField,
  FIELD_BOX,
  type FilePickState,
  ListItem,
  MoneyAmount,
  PrimaryButton,
  Section,
  SectionTitle,
  ToneIcon,
  useClosingConfirmation,
  useHaptic,
  useMainButton,
} from '@lg/ui-tg';
import { ImageIcon, Pencil } from 'lucide-react';
import { useState } from 'react';
import { type Owed, owedMonths } from '../../data/child-home.js';
import { DeskColumns } from '../common/desk-columns.js';

const m = t.pay;

export interface PayForm {
  childId: string;
  amount: bigint;
  comment: string;
}

interface Props {
  childTabs: readonly ChildTab[];
  childId: string;
  onChild: (id: string) => void;
  /** Tanlangan farzandniki; yuklanguncha 0. */
  debt: bigint;
  /** Qaysi oylar uchun (sarlavha ostida). */
  owed?: Owed | null | undefined;
  card: { number: string; holder: string };
  file: FilePickState;
  sending?: boolean;
  /** Yuborilmadi: tugma tepasida aytiladi. */
  error?: string | null | undefined;
  onPickFile: () => void;
  onSubmit: (form: PayForm) => void;
}

/** «8600123456789012» → «8600 1234 5678 9012»; boshqacha yozilgan boʻlsa — oʻzicha. */
const cardText = (raw: string): string => {
  const digits = raw.replace(/\s/g, '');
  return /^\d{16}$/.test(digits) ? digits.replace(/(\d{4})(?=\d)/g, '$1 ') : raw;
};

/** Chek qatori: tanlanmagan (majburiy) → yuklanmoqda → tanlandi yoki xato. */
function receiptText(file: FilePickState) {
  switch (file.kind) {
    case 'empty':
      return { title: m.pick, subtitle: <span className="text-warning">{m.required}</span> };
    case 'uploading':
      return {
        title: file.name,
        subtitle: m.uploading.replace('{p}', String(file.percent)),
        bar: { percent: file.percent, tone: 'violet' as const },
      };
    case 'ready':
      return { title: m.picked, subtitle: file.name };
    case 'error':
      return {
        title: m.pickAgain,
        subtitle: <span className="text-danger">{file.message}</span>,
      };
  }
}

function CommentSheet(p: { text: string; onText: (v: string) => void; onClose: () => void }) {
  return (
    <BottomSheet label={m.comment} onClose={p.onClose}>
      <h2 className="text-lg font-semibold text-text">{m.comment}</h2>
      <textarea
        aria-label={m.comment}
        placeholder={m.commentPlaceholder}
        value={p.text}
        rows={3}
        maxLength={500}
        autoFocus
        onChange={(e) => p.onText(e.target.value)}
        className={`min-h-[96px] w-full shrink-0 resize-none px-3.5 py-3 ${FIELD_BOX}`}
      />
      <div className="shrink-0">
        <PrimaryButton onClick={p.onClose}>{m.commentDone}</PrimaryButton>
      </div>
    </BottomSheet>
  );
}

/** «2. Chekni yuboring»: chek (majburiy) va izoh (shart emas). */
function ReceiptSection(p: {
  file: FilePickState;
  comment: string;
  onPick: () => void;
  onComment: () => void;
}) {
  return (
    <Section title={m.receipt} footer={m.after}>
      <ListItem
        before={<ToneIcon icon={ImageIcon} tone="violet" />}
        {...receiptText(p.file)}
        chevron
        onClick={p.onPick}
        disabled={p.file.kind === 'uploading'}
      />
      <ListItem
        before={<ToneIcon icon={Pencil} tone="slate" />}
        title={m.comment}
        subtitle={p.comment.trim() || m.optional}
        chevron
        onClick={p.onComment}
      />
    </Section>
  );
}

function CardSection({ card }: { card: Props['card'] }) {
  const h = useHaptic();
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{m.card}</SectionTitle>
      <CopyField
        strong
        value={cardText(card.number)}
        caption={card.holder}
        copyLabel={m.copy}
        copiedLabel={m.copied}
        onCopied={() => h.success()}
      />
    </section>
  );
}

/** Tugma tepasida: nega oʻchiqligi yoki nega yuborilmagani. */
function SendNote({ error, hint }: { error: string | null | undefined; hint: string | null }) {
  if (error)
    return (
      <p role="alert" className="rounded-xl bg-danger-bg p-3 text-[15px] text-danger">
        {error}
      </p>
    );
  return hint && <p className="text-center text-[15px] text-text-muted">{hint}</p>;
}

/**
 * MG-06 «Toʻlash» (FR-PAY-3, T-564): summa (qarz bilan toʻldirilgan) → 1. karta → 2. chek va izoh →
 * «Yuborish» (asosiy tugma). Chek majburiy: tanlanmaguncha tugma oʻchiq. Bot orqali yuborilgan chek
 * ham shu ekranga keladi (11-ux §1 — bitta oqim).
 */
export function PayView(p: Props) {
  const { childId } = p;
  // Foydalanuvchi yozmaguncha — qarz (u keyin yuklanadi va farzand almashsa oʻzgaradi, T-544).
  const [typed, setTyped] = useState<{ childId: string; amount: bigint | null } | null>(null);
  const amount = typed?.childId === childId ? typed.amount : p.debt > 0n ? p.debt : null;
  const [comment, setComment] = useState('');
  const [writing, setWriting] = useState(false);
  const hasFile = p.file.kind === 'ready';
  useClosingConfirmation(p.file.kind !== 'empty' || comment.length > 0);
  useMainButton({
    text: p.sending ? m.sending : m.send,
    onClick: () => amount !== null && p.onSubmit({ childId, amount, comment: comment.trim() }),
    disabled: !hasFile || amount === null,
    loading: p.sending,
  });
  const name = p.childTabs.find((c) => c.id === childId)?.name;
  return (
    <main className="flex flex-col gap-5 px-3.5 pt-3 pb-8 desk:@container">
      <ChildSwitcher items={p.childTabs} selected={childId} onSelect={p.onChild} label={m.child} />
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{m.title}</h1>
        <p className="text-[15px] break-words text-text-muted">
          {[name, p.owed && owedMonths(p.owed)].filter(Boolean).join(' · ')}
        </p>
      </header>
      <DeskColumns
        left={
          <>
            <MoneyAmount
              label={m.amount}
              value={amount}
              onChange={(value) => setTyped({ childId, amount: value })}
              hint={amount === null ? m.noAmount : m.otherAmount}
            />
            <CardSection card={p.card} />
          </>
        }
        right={
          <>
            <ReceiptSection
              file={p.file}
              comment={comment}
              onPick={p.onPickFile}
              onComment={() => setWriting(true)}
            />
            <SendNote error={p.error} hint={hasFile ? null : m.waitReceipt} />
          </>
        }
      />
      {writing && (
        <CommentSheet text={comment} onText={setComment} onClose={() => setWriting(false)} />
      )}
    </main>
  );
}
