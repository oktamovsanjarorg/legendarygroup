import { miniappMessages as t, scoreText } from '@lg/i18n';
import {
  ActionSheet,
  type SheetAction,
  StatusChip,
  useClosingConfirmation,
  useMainButton,
} from '@lg/ui-tg';
import { FileSpreadsheet } from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import {
  type Decide,
  type ImportNotes,
  ImportReview,
  type ImportRow,
  reviewCounts,
} from './import-review.js';
import {
  type ScoreDraft,
  type ScoreItem,
  ScoresSection,
  type ScoreStudent,
  useScoreDraft,
} from './test-scores.js';

const s = t.testScores;
const x = t.testImport;

/** O'qilgan Excel fayli: hali saqlanmagan. */
export interface FileReview {
  fileName: string;
  /** Fayldan oʻqilgan qatorlar. */
  rowCount: number;
  rows: readonly ImportRow[];
  notes?: ImportNotes;
  onDecide: Decide;
  onSave: () => void;
}

export interface ScoreEntryProps {
  title: string;
  groupNames: readonly string[];
  maxScore: number;
  students: readonly ScoreStudent[];
  /** Serverdagi ballar: studentId → ball. */
  saved: Readonly<Record<string, number>>;
  /** Ota-onalarga yuborilgan — faqat ko'rish. */
  sent: boolean;
  online: boolean;
  busy: boolean;
  error?: string | undefined;
  review: FileReview | null;
  onSave: (items: ScoreItem[]) => void;
  onFile: (file: File) => void;
  onTemplate: () => void;
  /** «Ota-onalarga yuborasizmi?» oynasi: saqlangach o'zi ochiladi. */
  asking: boolean;
  onAsk: (open: boolean) => void;
  onSend: () => void;
}

/** Bitta asosiy tugma: faylni saqlash → ballarni saqlash → ota-onalarga yuborish. */
function useEntryButton(p: ScoreEntryProps, draft: ScoreDraft) {
  const savedCount = Object.keys(p.saved).length;
  const n = draft.items.length;
  const base = { disabled: !p.online, loading: p.busy, visible: !p.sent && !p.asking };
  const save = (count: number) => s.save.replace('{n}', String(count));
  const pick = (): Parameters<typeof useMainButton>[0] => {
    if (p.review) {
      const { pending, count } = reviewCounts(p.review.rows);
      return {
        ...base,
        text: pending ? x.resolveFirst.replace('{n}', String(pending)) : save(count),
        onClick: p.review.onSave,
        disabled: base.disabled || pending > 0 || count === 0,
      };
    }
    if (draft.invalid.size > 0)
      return { ...base, text: s.fixFirst, onClick: () => undefined, disabled: true };
    if (n > 0) return { ...base, text: save(n), onClick: () => p.onSave(draft.items) };
    return {
      ...base,
      text: s.send,
      onClick: () => p.onAsk(true),
      visible: base.visible && savedCount > 0,
    };
  };
  useMainButton(pick());
}

/** Yuborish qaytarilmaydi (BR-35: ballar qotadi) — bir marta so'raladi. */
function SendSheet(p: ScoreEntryProps) {
  const left = p.students.filter(
    (st) => !st.absent && !st.locked && p.saved[st.id] === undefined,
  ).length;
  const lines = [s.sendAsk, left > 0 && s.sendLeft.replace('{n}', String(left)), s.sendFinal];
  return (
    <ActionSheet
      open={p.asking}
      title={lines.filter(Boolean).join(' ')}
      cancelLabel={s.sendLater}
      onClose={() => p.onAsk(false)}
      actions={[{ label: s.send, onSelect: () => (p.onAsk(false), p.onSend()) }]}
    />
  );
}

/** Yashirin fayl maydoni: `open` — tanlash oynasi. */
function useFileInput(onFile: (file: File) => void) {
  const input = useRef<HTMLInputElement>(null);
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFile(file);
    e.target.value = '';
  };
  return {
    open: () => input.current?.click(),
    field: <input ref={input} type="file" accept=".xlsx" className="hidden" onChange={onChange} />,
  };
}

function ExcelButton(p: { onChoose: () => void } & Pick<ScoreEntryProps, 'onTemplate'>) {
  const [open, setOpen] = useState(false);
  const act = (run: () => void) => () => (setOpen(false), run());
  const actions: SheetAction[] = [
    { label: x.chooseFile, onSelect: act(p.onChoose) },
    { label: x.template, onSelect: act(p.onTemplate) },
  ];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-12 items-center justify-center gap-2.5 rounded-[18px] bg-bg px-3.5 py-2 text-base font-semibold text-link transition-colors active:bg-surface-alt desk:border desk:hover:border-primary/40 desk:border-border"
      >
        <FileSpreadsheet className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{x.open}</span>
      </button>
      <ActionSheet
        open={open}
        title={x.sheetTitle}
        cancelLabel={t.attendance.cancel}
        onClose={() => setOpen(false)}
        actions={actions}
      />
    </>
  );
}

/**
 * MT-08 / MS-25b (T-556): qog'oz test ballari — ism, titul kodi va katak; ko'p bo'lsa Excel fayldan. Saqlangach natija
 * ota-onalarga yuboriladi.
 */
export function ScoreEntryView(p: ScoreEntryProps) {
  const draft = useScoreDraft(p.saved, p.maxScore);
  useClosingConfirmation(draft.items.length > 0 || p.review !== null);
  useEntryButton(p, draft);
  const file = useFileInput(p.onFile);
  const facts = [p.groupNames.join(', '), s.max.replace('{n}', scoreText(p.maxScore))];
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:@container">
      {/* Kompyuterda «Excel» sarlavha yonida — butun kenglikka choʻzilmaydi. */}
      <div className="flex flex-col gap-3.5 @xl:grid @xl:grid-cols-[1fr_auto] @xl:items-center">
        <header className="px-1">
          <h1 className="text-2xl leading-tight font-bold break-words text-text">{p.title}</h1>
          <p className="text-[15px] break-words text-text-muted">
            {facts.filter(Boolean).join(' · ')}
          </p>
          {p.sent && (
            <div className="mt-1.5">
              <StatusChip tone="success">{s.sent}</StatusChip>
            </div>
          )}
        </header>
        {p.error && (
          <p
            role="alert"
            className="rounded-xl @xl:order-last @xl:col-span-full bg-danger-bg p-3 text-sm text-danger"
          >
            {p.error}
          </p>
        )}
        {!p.sent && !p.review && <ExcelButton onChoose={file.open} onTemplate={p.onTemplate} />}
        {file.field}
      </div>
      {p.review ? (
        <ImportReview
          rows={p.review.rows}
          maxScore={p.maxScore}
          file={{ name: p.review.fileName, count: p.review.rowCount, onReplace: file.open }}
          notes={p.review.notes}
          onDecide={p.review.onDecide}
        />
      ) : (
        <ScoresSection
          students={p.students}
          maxScore={p.maxScore}
          draft={draft}
          readOnly={p.sent}
          footer={p.sent ? undefined : s.hint}
        />
      )}
      <SendSheet {...p} />
    </main>
  );
}
