import { miniappMessages as t, scoreText } from '@lg/i18n';
import { InlineButton, ListItem, Section, StatusChip } from '@lg/ui-tg';
import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';

/** BR-35 moslashtirish natijasi: ID/aniq ism — mos; noaniq — taklif (inson tasdiqlaydi); xato — import qilinmaydi. */
export type ImportRow =
  | { row: number; kind: 'matched'; name: string; score: number }
  | {
      row: number;
      kind: 'fuzzy';
      raw: string;
      /** Tayyor gap: kim taklif qilinyapti va nega soʻralyapti. */
      suggestion: string;
      score: number;
      decision?: 'accept' | 'reject';
    }
  | { row: number; kind: 'not_found'; raw: string; place: string; why: string }
  | { row: number; kind: 'bad_score'; raw: string; place: string; value: string };

/** Boʻlim ostidagi izohlar: arxivdagilar, boshqa guruhning fayli, sana farqi. */
export interface ImportNotes {
  errors?: string | undefined;
  matched?: string | undefined;
}

export type Decide = (row: number, decision: 'accept' | 'reject') => void;

const icon = 'size-5';
type Kind = ImportRow['kind'];
const of =
  <K extends Kind>(...kinds: K[]) =>
  (r: ImportRow): r is Extract<ImportRow, { kind: K }> =>
    (kinds as Kind[]).includes(r.kind);

/** Hal qilinmagan taklif bormi va nechta ball saqlanadi. */
export function reviewCounts(rows: readonly ImportRow[]) {
  const fuzzy = rows.filter(of('fuzzy'));
  return {
    pending: fuzzy.some((r) => !r.decision),
    count: rows.filter(of('matched')).length + fuzzy.filter((r) => r.decision === 'accept').length,
  };
}

/** Excel fayli o'qilgach (FR-GRD-4, BR-35): taklif, saqlanmaydigan va mos kelgan qatorlar. */
export function ImportReview(p: {
  rows: readonly ImportRow[];
  maxScore: number;
  notes?: ImportNotes | undefined;
  onDecide: Decide;
}) {
  const matched = p.rows.filter(of('matched'));
  return (
    <>
      <ReviewSection rows={p.rows.filter(of('fuzzy'))} onDecide={p.onDecide} />
      <ErrorsSection
        rows={p.rows.filter(of('not_found', 'bad_score'))}
        maxScore={p.maxScore}
        note={p.notes?.errors}
      />
      {matched.length > 0 && (
        <Section
          title={`${t.testImport.matched} · ${matched.length}`}
          footer={[p.notes?.matched, t.testImport.updates].filter(Boolean).join(' ')}
        >
          {matched.map((r) => (
            <ListItem
              key={r.row}
              before={<CheckCircle2 className={`${icon} text-success`} aria-hidden />}
              title={r.name}
              after={<b className="text-[17px] text-text tabular-nums">{scoreText(r.score)}</b>}
            />
          ))}
        </Section>
      )}
    </>
  );
}

function ReviewSection({
  rows,
  onDecide,
}: {
  rows: readonly Extract<ImportRow, { kind: 'fuzzy' }>[];
  onDecide: Decide;
}) {
  if (rows.length === 0) return null;
  return (
    <Section title={`${t.testImport.review} · ${rows.length}`} footer={t.testImport.reviewHint}>
      {rows.map((r) => (
        <FuzzyRow key={r.row} r={r} onDecide={onDecide} />
      ))}
    </Section>
  );
}

type Errored = Extract<ImportRow, { kind: 'not_found' | 'bad_score' }>;

function ErrorsSection(p: {
  rows: readonly Errored[];
  maxScore: number;
  note: string | undefined;
}) {
  const { rows, maxScore } = p;
  if (rows.length === 0) return null;
  const why = (r: Errored) =>
    r.kind === 'bad_score'
      ? t.testImport.badScore.replace('{value}', r.value).replace('{max}', scoreText(maxScore))
      : r.why;
  return (
    <Section title={`${t.testImport.errors} · ${rows.length}`} footer={p.note}>
      {rows.map((r) => (
        <ListItem
          key={r.row}
          before={<AlertTriangle className={`${icon} text-danger`} aria-hidden />}
          title={r.raw}
          subtitle={`${r.place} · ${why(r)}`}
        />
      ))}
    </Section>
  );
}

type Fuzzy = Extract<ImportRow, { kind: 'fuzzy' }>;

function FuzzyRow({ r, onDecide }: { r: Fuzzy; onDecide: Decide }) {
  return (
    <li className="flex flex-col gap-2 px-3.5 py-3">
      <span className="flex items-start gap-3">
        <HelpCircle className={`${icon} shrink-0 text-warning`} aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base text-text">
            «{r.raw}» · {scoreText(r.score)}
          </span>
          <span className="text-sm text-text-muted">{r.suggestion}</span>
        </span>
        {r.decision && (
          <StatusChip tone={r.decision === 'accept' ? 'success' : 'muted'}>
            {r.decision === 'accept' ? t.testImport.accept : t.testImport.reject}
          </StatusChip>
        )}
      </span>
      {!r.decision && (
        <span className="flex justify-end gap-2">
          <InlineButton onClick={() => onDecide(r.row, 'reject')}>
            {t.testImport.reject}
          </InlineButton>
          <InlineButton onClick={() => onDecide(r.row, 'accept')}>
            {t.testImport.accept}
          </InlineButton>
        </span>
      )}
    </li>
  );
}
