import type { MyOnlineTestItem } from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, StatusChip } from '@lg/ui-tg';
import { ClipboardCheck, Trophy } from 'lucide-react';
import { actionOf } from '../../data/attempt-map.js';
import { deadlineOf, timeLeft } from '../../data/student-today-tests.js';

const sp = t.studentPanel;
const m = t.onlineTest;

function leftText(deadline: string | null, nowMs: number): string | null {
  const l = timeLeft(deadline, nowMs);
  if (!l) return null;
  if (l.d > 0) return sp.leftDays.replace('{n}', String(l.d));
  if (l.h > 0) return sp.leftHours.replace('{h}', String(l.h)).replace('{m}', String(l.m));
  return sp.leftMinutes.replace('{n}', String(l.m));
}

function subtitle(i: MyOnlineTestItem): string {
  const deadline = deadlineOf(i);
  const parts = [
    m.questions.replace('{n}', String(i.questionCount)),
    deadline ? m.closesAt.replace('{time}', formatDateTime(new Date(deadline))) : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** Qolgan vaqt — alohida belgi (320 px da qisqartirilmaydi). */
function Left({ text }: { text: string | null }) {
  return text ? <StatusChip tone="warning">{text}</StatusChip> : null;
}

/** M-STU-01 tepasi (T-263): ochiq testlar — muddat, qolgan vaqt, «Boshlash». */
export function OpenTestsSection(p: {
  items: readonly MyOnlineTestItem[];
  nowMs: number;
  onOpen: (i: MyOnlineTestItem) => void;
}) {
  if (p.items.length === 0) return null;
  return (
    <Section title={sp.openTests}>
      {p.items.map((i) => (
        <ListItem
          key={i.testId}
          before={<ClipboardCheck className="size-5 text-accent" aria-hidden />}
          title={i.title}
          subtitle={subtitle(i)}
          meta={<Left text={leftText(deadlineOf(i), p.nowMs)} />}
          after={
            <span className="font-semibold text-link">
              {actionOf(i) === 'continue' ? m.continue : m.start}
            </span>
          }
          chevron
          onClick={() => p.onOpen(i)}
        />
      ))}
    </Section>
  );
}

/** T-263: oxirgi natija — natija ekraniga. */
export function LastResultSection(p: {
  item: MyOnlineTestItem;
  onOpen: (i: MyOnlineTestItem) => void;
}) {
  const score = p.item.attempt?.score;
  if (!score) return null;
  return (
    <Section title={sp.lastResult}>
      <ListItem
        before={<Trophy className="size-5 text-warning" aria-hidden />}
        title={p.item.title}
        subtitle={sp.lastResultHint
          .replace('{done}', String(score.correct))
          .replace('{total}', String(p.item.questionCount))}
        after={<span className="font-semibold text-text tabular-nums">{score.percent}%</span>}
        chevron
        onClick={() => p.onOpen(p.item)}
      />
    </Section>
  );
}
