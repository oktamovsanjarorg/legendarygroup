import {
  OVERVIEW_BY,
  type AttentionResponse,
  type OverviewBy,
  type OverviewResponse,
  type OverviewRow,
} from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { ListItem, Section, Segmented } from '@lg/ui-tg';
import {
  attendanceTone,
  fill,
  pctText,
  reasonsText,
  scoreTone,
} from '../../data/results-format.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import {
  FileMenu,
  type FileProps,
  KpiGrid,
  PctChip,
  PeriodControls,
  type PeriodProps,
} from './kit.js';

const u = t.ui;

function rowSubtitle(r: OverviewRow, by: OverviewBy): string {
  const head =
    by === 'group'
      ? [r.hint ?? t.noTeacher, fill(u.rowGroup, { s: r.students, l: r.lessons })]
      : [fill(u.rowTeacher, { g: r.groups, s: r.students })];
  return [
    ...head,
    fill(u.rowStudent, {
      a: pctText(r.attendancePct),
      h: pctText(r.homeworkPct),
      t: pctText(r.testPct),
    }),
  ].join(' · ');
}

export interface OverviewViewProps {
  data: OverviewResponse;
  attention: AttentionResponse | undefined;
  by: OverviewBy;
  onBy: (b: OverviewBy) => void;
  period: PeriodProps;
  file: FileProps;
  onGroup: (groupId: string) => void;
  onAttention: () => void;
}

/** «Natijalar» bosh ekrani (T-214): jami, e'tibor kerak bo'lganlar va kesim bo'yicha qatorlar. */
export function OverviewView(p: OverviewViewProps) {
  const total = p.data.total;
  const n = p.attention?.rows.length ?? total.attention;
  return (
    <Screen title={u.title}>
      <PeriodControls {...p.period} />
      <KpiGrid
        items={[
          {
            label: t.kpi.attendance,
            value: pctText(total.attendancePct),
            tone: attendanceTone(total.attendancePct),
          },
          {
            label: t.kpi.homework,
            value: pctText(total.homeworkPct),
            tone: scoreTone(total.homeworkPct),
          },
          { label: t.kpi.tests, value: pctText(total.testPct), tone: scoreTone(total.testPct) },
          {
            label: t.kpi.attention,
            value: String(n),
            tone: n > 0 ? 'danger' : 'default',
            onClick: p.onAttention,
          },
        ]}
      />
      <Segmented<OverviewBy>
        label={u.byLabel}
        value={p.by}
        options={OVERVIEW_BY.map((b) => ({ value: b, label: t.by[b] }))}
        onChange={p.onBy}
      />
      <Section title={t.by[p.by]}>
        {p.data.rows.length === 0 && <EmptyRow text={u.empty} />}
        {p.data.rows.map((r) => (
          <ListItem
            key={r.id}
            title={r.name}
            subtitle={rowSubtitle(r, p.by)}
            after={<PctChip value={r.attendancePct} tone={attendanceTone(r.attendancePct)} />}
            chevron={p.by === 'group'}
            onClick={p.by === 'group' ? () => p.onGroup(r.id) : undefined}
          />
        ))}
      </Section>
      <FileMenu {...p.file} />
    </Screen>
  );
}

export interface AttentionViewProps {
  data: AttentionResponse;
  period: PeriodProps;
  file: FileProps;
  onStudent: (studentId: string) => void;
}

/** E'tibor talab qiladiganlar: sababi va asosiy raqamlari bilan. */
export function AttentionView(p: AttentionViewProps) {
  return (
    <Screen title={t.titles.attention} subtitle={fill(u.attentionHint, { n: p.data.rows.length })}>
      <PeriodControls {...p.period} />
      <Section footer={t.notes.attention}>
        {p.data.rows.length === 0 && <EmptyRow text={u.attentionNone} />}
        {p.data.rows.map((r) => (
          <ListItem
            key={`${r.groupId}:${r.studentId}`}
            title={r.fullName}
            subtitle={`${r.groupName} · ${reasonsText(r.reasons)}`}
            after={
              <PctChip
                value={r.summary.attendancePct}
                tone={attendanceTone(r.summary.attendancePct)}
              />
            }
            chevron
            onClick={() => p.onStudent(r.studentId)}
          />
        ))}
      </Section>
      <FileMenu {...p.file} />
    </Screen>
  );
}
