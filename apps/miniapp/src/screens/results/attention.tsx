import type { AttentionResponse } from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { Avatar, ListItem, PillChoice, Section } from '@lg/ui-tg';
import { useState } from 'react';
import { fill, pctText, spanLabel } from '../../data/results-format.js';
import { useDeskList } from '../../desk/pane.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import { AttentionDesk } from './attention-desk.js';
import { type FileProps, PeriodSwitch, type PeriodProps, SendFile, SpanTabs } from './kit.js';

const u = t.ui;
type Row = AttentionResponse['rows'][number];

/** «4 ta kelmadi, vazifasi yoʻq»: nega roʻyxatda ekani oddiy soʻz bilan. */
export function attentionWhy(r: Row): string {
  const s = r.summary;
  return r.reasons
    .map((reason) => {
      if (reason === 'homework') return u.whyHomework;
      if (reason === 'tests') return u.whyTests;
      return s.absent > 0 ? fill(u.whyAbsent, { n: s.absent }) : u.whyAttendance;
    })
    .join(', ');
}

/** Guruh boʻyicha saralash: «Hammasi 10 · 9-A 5». Bitta guruh boʻlsa — kerak emas. */
function useGroupFilter(rows: readonly Row[]) {
  const [picked, setPicked] = useState('');
  const groups = [...new Map(rows.map((r) => [r.groupId, r.groupName]))];
  const value = groups.some(([id]) => id === picked) ? picked : '';
  const options = [
    { value: '', label: `${u.all} ${rows.length}` },
    ...groups.map(([id, name]) => ({
      value: id,
      label: `${name} ${rows.filter((r) => r.groupId === id).length}`,
    })),
  ];
  return {
    shown: value ? rows.filter((r) => r.groupId === value) : rows,
    pills:
      groups.length > 1 ? (
        <PillChoice
          label={u.groupFilter}
          value={value}
          options={options}
          onChange={(v) => setPicked(v ?? '')}
        />
      ) : null,
  };
}

export interface AttentionViewProps {
  data: AttentionResponse;
  period: PeriodProps;
  file: FileProps;
  onStudent: (studentId: string) => void;
}

/** E'tibor talab qiladiganlar: ism, guruhi va sababi; oʻngda davomati. */
export function AttentionView(p: AttentionViewProps) {
  const { shown, pills } = useGroupFilter(p.data.rows);
  const desk = useDeskList();
  if (desk) return <AttentionDesk {...p} shown={shown} pills={pills} why={attentionWhy} />;
  return (
    <Screen
      title={t.titles.attention}
      subtitle={`${spanLabel(p.period.span, p.period)} · ${fill(u.attentionHint, { n: p.data.rows.length })}`}
      action={<PeriodSwitch {...p.period} />}
    >
      <SpanTabs span={p.period.span} onSpan={p.period.onSpan} />
      {pills}
      <Section footer={u.attentionFooter}>
        {shown.length === 0 && <EmptyRow text={u.attentionNone} />}
        {shown.map((r) => (
          <ListItem
            key={`${r.groupId}:${r.studentId}`}
            before={<Avatar name={r.fullName} />}
            title={r.fullName}
            subtitle={<span className="text-warning">{`${r.groupName} · ${attentionWhy(r)}`}</span>}
            after={
              <span className="font-bold text-text tabular-nums">
                {pctText(r.summary.attendancePct)}
              </span>
            }
            onClick={() => p.onStudent(r.studentId)}
          />
        ))}
      </Section>
      <SendFile {...p.file} />
    </Screen>
  );
}
