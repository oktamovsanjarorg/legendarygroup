import { miniappMessages as t } from '@lg/i18n';
import { ListItem, MarkDot, markLabel, Section, ToneIcon } from '@lg/ui-tg';
import { FileText, MessageCircle, QrCode } from 'lucide-react';
import { pctText } from '../../data/results-format.js';
import type { StudentProfile, StudentStats } from './student.js';

const s = t.student;

/** Toʻrt katak; reyting boʻlmasa — uchta. */
export function Stats({ stats }: { stats: StudentStats }) {
  const items = [
    {
      label: stats.marked
        ? s.statAttendance
            .replace('{came}', String(stats.came))
            .replace('{all}', String(stats.marked))
        : s.attendance,
      value: pctText(stats.attendancePct),
    },
    { label: s.statHomework, value: pctText(stats.homeworkPct) },
    { label: s.statTests, value: pctText(stats.testPct) },
    ...(stats.rank
      ? [
          {
            label: s.rankHint.replace('{n}', String(stats.rank.of)),
            value: s.rank.replace('{n}', String(stats.rank.place)),
          },
        ]
      : []),
  ];
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map((i) => (
        <div key={i.label} className="flex min-w-0 flex-col-reverse rounded-[18px] bg-bg px-4 py-3">
          <dt className="text-sm text-text-muted">{i.label}</dt>
          <dd className="text-2xl font-bold text-text tabular-nums">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Shu oydagi darslar: har biri bitta dumaloq belgi, ostida sanasi. */
export function Dots({ month }: { month: StudentProfile['month'] }) {
  const days = Object.entries(month.marks)
    .map(([day, kind]) => ({ day: Number(day), kind }))
    .sort((a, b) => a.day - b.day);
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="flex justify-between gap-3 px-1 text-[15px] font-semibold text-text-muted">
        <span>{s.attendance}</span>
        <span className="text-sm font-normal">{month.title}</span>
      </h2>
      {days.length === 0 ? (
        <p className="rounded-[18px] bg-bg px-4 py-3.5 text-text-muted">{s.noLessons}</p>
      ) : (
        <ul className="grid grid-cols-6 gap-y-3 rounded-[18px] bg-bg px-2 py-3.5">
          {days.map((d) => (
            <li
              key={d.day}
              aria-label={`${d.day}: ${markLabel(d.kind)}`}
              className="flex flex-col items-center gap-1 text-sm text-text-muted tabular-nums"
            >
              <MarkDot kind={d.kind} />
              <span>{d.day}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface ActionsProps {
  canComment: boolean;
  onAddComment: () => void;
  onInvite?: () => void;
  onReport?: () => void;
}

export function Actions(p: ActionsProps) {
  if (!p.canComment && !p.onInvite && !p.onReport) return null;
  return (
    <Section>
      {p.canComment && (
        <ListItem
          before={<ToneIcon icon={MessageCircle} tone="violet" />}
          title={s.addComment}
          subtitle={s.commentHint}
          chevron
          onClick={p.onAddComment}
        />
      )}
      {p.onInvite && (
        <ListItem
          before={<ToneIcon icon={QrCode} tone="blue" />}
          title={s.connectParent}
          subtitle={t.invites.rowHint}
          chevron
          onClick={p.onInvite}
        />
      )}
      {p.onReport && (
        <ListItem
          before={<ToneIcon icon={FileText} tone="teal" />}
          title={s.reportRow}
          subtitle={s.reportHint}
          chevron
          onClick={p.onReport}
        />
      )}
    </Section>
  );
}
