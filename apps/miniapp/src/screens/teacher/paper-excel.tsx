import type { PaperImportPreview, PaperImportRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { InlineButton, ListItem, Section, StatusChip, useMainButton } from '@lg/ui-tg';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, HelpCircle } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import {
  hasPendingSuggestions,
  type PaperDecisions,
  paperBatchRows,
  paperReasonText,
} from '../../data/teacher-paper.js';

const m = t.onlineTeacher;
const ti = t.testImport;
const icon = 'size-5 shrink-0';

/** T-279: «Excel orqali» — shablonni botga olish va toʻldirilgan faylni tanlash. */
export function PaperExcelSection(p: {
  onSendTemplate: () => void;
  onFileSelect: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) p.onFileSelect(file);
    e.target.value = '';
  };
  return (
    <Section title={m.paperExcel} footer={m.paperExcelHint}>
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        className="hidden"
        data-testid="paper-file"
        onChange={onChange}
      />
      <ListItem
        before={<Download className="size-5" aria-hidden />}
        title={<span className="text-link">{ti.template}</span>}
        onClick={p.onSendTemplate}
      />
      <ListItem
        before={<FileSpreadsheet className="size-5" aria-hidden />}
        title={<span className="text-link">{ti.chooseFile}</span>}
        onClick={() => input.current?.click()}
      />
    </Section>
  );
}

interface ReviewProps {
  fileName: string;
  preview: PaperImportPreview;
  decisions: PaperDecisions;
  saving?: boolean;
  onDecide: (row: number, decision: 'accept' | 'reject') => void;
  onSave: () => void;
  onCancel: () => void;
}

/** Oldindan koʻrish: mos qatorlar, tasdiq kerak boʻlgan takliflar (BR-35), saqlanmaydiganlar. */
export function PaperExcelReview(p: ReviewProps) {
  const count = paperBatchRows(p.preview, p.decisions).length;
  const pending = hasPendingSuggestions(p.preview, p.decisions);
  useMainButton({
    text: pending ? ti.resolveFirst : m.paperSaveAll.replace('{n}', String(count)),
    onClick: p.onSave,
    disabled: pending || count === 0,
    loading: p.saving,
  });
  const suggested = p.preview.rows.filter((r) => r.matchType === 'suggested');
  const matched = p.preview.rows.filter((r) => r.matchType !== 'suggested');
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-6">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{m.paperReviewTitle}</h1>
        <p className="text-sm text-text-muted">
          {p.fileName} · {m.paperReviewRows.replace('{n}', String(count))}
        </p>
      </header>
      {suggested.length > 0 && (
        <Section title={`${ti.review} · ${suggested.length}`} footer={ti.reviewHint}>
          {suggested.map((r) => (
            <SuggestedRow
              key={r.rowNumber}
              r={r}
              decision={p.decisions.get(r.rowNumber)}
              onDecide={p.onDecide}
            />
          ))}
        </Section>
      )}
      <UnmatchedSection rows={p.preview.unmatched} />
      {matched.length > 0 && (
        <Section title={`${ti.matched} · ${matched.length}`} footer={m.paperReviewHint}>
          {matched.map((r) => (
            <ListItem
              key={r.rowNumber}
              before={<CheckCircle2 className={`${icon} text-success`} aria-hidden />}
              title={r.studentName}
              subtitle={<span className="font-mono break-all">{r.answers}</span>}
            />
          ))}
        </Section>
      )}
      <Section>
        <ListItem title={<span className="text-link">{m.paperCancel}</span>} onClick={p.onCancel} />
      </Section>
    </main>
  );
}

function SuggestedRow(p: {
  r: PaperImportRow;
  decision: 'accept' | 'reject' | undefined;
  onDecide: ReviewProps['onDecide'];
}) {
  const { r, decision } = p;
  return (
    <li className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-0">
      <span className="flex items-start gap-3">
        <HelpCircle className={`${icon} text-warning`} aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base text-text">
            {ti.suggestion.replace('{name}', r.studentName)}
          </span>
          <span className="text-sm text-text-muted">
            {ti.row.replace('{n}', String(r.rowNumber))} ·{' '}
            <span className="font-mono break-all">{r.answers}</span>
          </span>
        </span>
        {decision && (
          <StatusChip tone={decision === 'accept' ? 'success' : 'muted'}>
            {decision === 'accept' ? ti.accept : ti.reject}
          </StatusChip>
        )}
      </span>
      {!decision && (
        <span className="flex justify-end gap-2">
          <InlineButton onClick={() => p.onDecide(r.rowNumber, 'reject')}>{ti.reject}</InlineButton>
          <InlineButton onClick={() => p.onDecide(r.rowNumber, 'accept')}>{ti.accept}</InlineButton>
        </span>
      )}
    </li>
  );
}

function UnmatchedSection({ rows }: { rows: PaperImportPreview['unmatched'] }) {
  if (rows.length === 0) return null;
  return (
    <Section title={`${m.paperSkipped} · ${rows.length}`}>
      {rows.map((r) => (
        <ListItem
          key={r.rowNumber}
          before={<AlertTriangle className={`${icon} text-danger`} aria-hidden />}
          title={r.rawIdentifier || ti.row.replace('{n}', String(r.rowNumber))}
          subtitle={`${ti.row.replace('{n}', String(r.rowNumber))} · ${paperReasonText(r.reason)}`}
        />
      ))}
    </Section>
  );
}

/** Saqlangandan keyin: nechta saqlandi va saqlanmaganlar sababi bilan. */
export function PaperBatchSummary(p: {
  saved: number;
  failed: readonly { name: string; reason: string }[];
}) {
  return (
    <>
      <p role="status" className="mx-2 rounded-xl bg-success-bg p-3 text-sm text-success">
        {m.paperSavedN.replace('{n}', String(p.saved))}
      </p>
      {p.failed.length > 0 && (
        <Section title={`${m.paperFailed} · ${p.failed.length}`}>
          {p.failed.map((f) => (
            <ListItem
              key={f.name}
              before={<AlertTriangle className={`${icon} text-danger`} aria-hidden />}
              title={f.name}
              subtitle={f.reason}
            />
          ))}
        </Section>
      )}
    </>
  );
}
