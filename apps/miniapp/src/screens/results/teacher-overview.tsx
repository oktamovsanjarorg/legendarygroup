import type { AttentionResponse, OverviewResponse, OverviewRow } from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { KpiTile, Section, StatusChip } from '@lg/ui-tg';
import { ChevronRight } from 'lucide-react';
import {
  attendanceTone,
  fill,
  pctText,
  pctTone,
  testTone,
  type Tone,
} from '../../data/results-format.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import { FileMenu, type FileProps, PeriodControls, type PeriodProps } from './kit.js';

const u = t.ui;

const TONE_TEXT: Record<Tone, string> = {
  default: 'text-text',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

/** Bitta raqam: nomi ustida, foizi rangli (rang yagona belgi emas — qiymat matnda). */
function Num({ label, value, tone }: { label: string; value: number | null; tone: Tone }) {
  return (
    <span className="flex flex-col">
      <span className="text-xs text-text-muted">{label}</span>
      <span className={`text-base font-semibold tabular-nums ${TONE_TEXT[tone]}`}>
        {pctText(value)}
      </span>
    </span>
  );
}

/** Guruh qatori: 3 raqam (davomat, vazifa, test) va «Eʼtibor kerak» soni. */
function GroupRow({ r, onOpen }: { r: OverviewRow; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface active:bg-surface"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate font-medium text-text">{r.name}</span>
            {r.attention > 0 && (
              <StatusChip tone="danger">{fill(u.teacherAttention, { n: r.attention })}</StatusChip>
            )}
          </span>
          <span className="grid grid-cols-3 gap-2">
            <Num
              label={t.kpi.attendance}
              value={r.attendancePct}
              tone={attendanceTone(r.attendancePct)}
            />
            <Num label={u.teacherHomework} value={r.homeworkPct} tone={pctTone(r.homeworkPct)} />
            <Num label={u.teacherTest} value={r.testPct} tone={testTone(r.testPct)} />
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-text-muted" aria-hidden />
      </button>
    </li>
  );
}

export interface TeacherOverviewProps {
  data: OverviewResponse;
  attention: AttentionResponse | undefined;
  period: PeriodProps;
  file: FileProps;
  onGroup: (groupId: string) => void;
  onAttention: () => void;
}

/**
 * T-219: ustozda «Natijalar» — faqat oʻz guruhlari (server `groupScope`), har birida 3 raqam va
 * «Eʼtibor kerak» soni. Kesim tanlovi (guruh/ustoz/kurs) yoʻq.
 */
export function TeacherOverviewView(p: TeacherOverviewProps) {
  const n = p.attention?.rows.length ?? p.data.total.attention;
  return (
    <Screen title={u.teacherTitle}>
      <PeriodControls {...p.period} />
      <KpiTile
        label={t.kpi.attention}
        value={String(n)}
        tone={n > 0 ? 'danger' : 'default'}
        onClick={p.onAttention}
      />
      <Section title={u.teacherGroups}>
        {p.data.rows.length === 0 && <EmptyRow text={u.empty} />}
        {p.data.rows.map((r) => (
          <GroupRow key={r.id} r={r} onOpen={() => p.onGroup(r.id)} />
        ))}
      </Section>
      <FileMenu {...p.file} />
    </Screen>
  );
}
