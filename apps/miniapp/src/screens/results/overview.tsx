import {
  OVERVIEW_BY,
  type AttentionResponse,
  type OverviewBy,
  type OverviewResponse,
  type OverviewRow,
} from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { BarRow, ListItem, type RingProps, RingRow, Section, Segmented, ToneIcon } from '@lg/ui-tg';
import { CircleAlert } from 'lucide-react';
import { groupTones } from '../../data/group-tones.js';
import {
  attendanceTone,
  byAttendance,
  fill,
  pctText,
  reasonsText,
  pctTone,
  testTone,
} from '../../data/results-format.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import {
  FileMenu,
  type FileProps,
  PctChip,
  PeriodControls,
  type PeriodProps,
  PeriodSwitch,
  SendFile,
  SpanTabs,
} from './kit.js';

const u = t.ui;

const kinds = (total: OverviewRow): readonly RingProps[] =>
  (
    [
      [t.kpi.attendance, total.attendancePct, attendanceTone],
      [t.kpi.homework, total.homeworkPct, pctTone],
      [u.teacherTest, total.testPct, testTone],
    ] as const
  ).map(([label, v, tone]) => ({ label, text: pctText(v), percent: v, tone: tone(v) }));

/** «2 guruh · Vazifa 77% · test 72,9%» (guruhning oʻzida — sonisiz). */
const rowHint = (r: OverviewRow, by: OverviewBy): string =>
  [
    by !== 'group' && fill(u.rowGroups, { g: r.groups }),
    fill(u.barRow, { h: pctText(r.homeworkPct), t: pctText(r.testPct) }),
  ]
    .filter(Boolean)
    .join(' · ');

export interface OverviewViewProps {
  data: OverviewResponse;
  attention: AttentionResponse | undefined;
  by: OverviewBy;
  /** Yoʻq — kesim tanlovi koʻrinmaydi (ustozda faqat oʻz guruhlari, T-219). */
  onBy?: (b: OverviewBy) => void;
  period: PeriodProps;
  file: FileProps;
  onGroup: (groupId: string) => void;
  onAttention: () => void;
}

interface BarsProps extends Pick<OverviewViewProps, 'by' | 'onGroup'> {
  rows: readonly OverviewRow[];
  /** «Eʼtibor: 3» — ustozda, har guruhda. */
  alerts: boolean;
}

/** Har guruh (ustoz, kurs) bitta chiziqda: davomati, ostida vazifa va test. */
function Bars({ rows, by, alerts, onGroup }: BarsProps) {
  const tones = groupTones(rows);
  return (
    <Section footer={rows.length > 0 && <p className="text-center">{u.barHint}</p>}>
      {rows.length === 0 && <EmptyRow text={u.empty} />}
      {byAttendance(rows).map((r) => (
        <BarRow
          key={r.id}
          title={r.name}
          value={pctText(r.attendancePct)}
          percent={r.attendancePct ?? 0}
          tone={tones.get(r.id)}
          hint={rowHint(r, by)}
          alert={
            alerts && r.attention > 0 ? fill(u.teacherAttention, { n: r.attention }) : undefined
          }
          onClick={by === 'group' ? () => onGroup(r.id) : undefined}
        />
      ))}
    </Section>
  );
}

/**
 * «Natijalar» bosh ekrani (T-214, T-569): uch halqa, eʼtibor kerak boʻlganlar va guruhlar chiziqda.
 * Ustozda ham shu, faqat oʻz guruhlari. Kompyuterda jami — chapda, guruhlar — oʻngda.
 */
export function OverviewView(p: OverviewViewProps) {
  const n = p.attention?.rows.length ?? p.data.total.attention;
  return (
    <Screen title={p.onBy ? u.title : u.teacherTitle} action={<PeriodSwitch {...p.period} />}>
      <SpanTabs span={p.period.span} onSpan={p.period.onSpan} />
      <div className="flex flex-col gap-4 desk:grid desk:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] desk:items-start">
        <div className="contents desk:flex desk:flex-col desk:gap-4">
          <RingRow items={kinds(p.data.total)} />
          <Section>
            <ListItem
              before={<ToneIcon icon={CircleAlert} tone={n > 0 ? 'red' : 'slate'} />}
              title={t.kpi.attention}
              subtitle={u.attentionRow}
              count={n}
              chevron
              onClick={p.onAttention}
            />
          </Section>
          <div className="order-last desk:order-none">
            <SendFile {...p.file} />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {p.onBy && (
            <Segmented<OverviewBy>
              label={u.byLabel}
              value={p.by}
              options={OVERVIEW_BY.map((b) => ({ value: b, label: t.byShort[b] }))}
              onChange={p.onBy}
            />
          )}
          <Bars rows={p.data.rows} by={p.by} alerts={!p.onBy} onGroup={p.onGroup} />
        </div>
      </div>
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
