import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, StatusChip, ToneIcon, useMainButton } from '@lg/ui-tg';
import { CalendarPlus, CalendarX, Clock, Coins, School, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { dayLabel, dayName, lessonWhere, Parts } from './calendar-week.js';
import { NARROW } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import type { LessonActionsProps } from './lesson-card.js';

const c = t.staffCalendar;

/** Darsni qaytarish va guruhga oʻtish. */
function Next(p: LessonActionsProps & { onAskRestore: () => void }) {
  return (
    <Section>
      {p.can.restore && (
        <ListItem
          before={<ToneIcon icon={Undo2} tone="blue" />}
          title={c.restore}
          subtitle={c.restoreHint}
          chevron
          disabled={p.busy}
          onClick={p.onAskRestore}
        />
      )}
      <ListItem
        before={<ToneIcon icon={School} tone="indigo" />}
        title={c.group}
        subtitle={p.lesson.group.name}
        chevron
        onClick={p.onGroup}
      />
    </Section>
  );
}

/** Bekor qilingan dars: oʻquvchiga nima boʻlishi. */
function compensationRow(l: LessonDto) {
  if (l.compensation === 'credit')
    return { icon: Coins, tone: 'green' as const, title: c.takeMoney, hint: c.nextBill };
  if (l.compensation === 'makeup')
    return { icon: CalendarPlus, tone: 'violet' as const, title: c.compensations.makeup };
  return { icon: Clock, tone: 'slate' as const, title: c.undecided, hint: c.compensationLater };
}

/** Bekor boʻlgan dars ichi: sababi, puli, qaytarish; asosiy ish — oʻrniga dars qoʻyish. */
export function CancelledLesson(p: LessonActionsProps) {
  const l = p.lesson;
  const [asking, setAsking] = useState(false);
  useMainButton({ text: c.makeup, visible: p.can.makeup, onClick: p.onMakeup });
  const comp = compensationRow(l);
  return (
    <main className={`flex flex-col gap-4 px-3.5 pt-3 pb-6 ${NARROW}`}>
      <header className="flex items-start justify-between gap-3 px-1">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold break-words text-text">{l.group.name}</h1>
          <p className="text-sm text-text-muted">
            <Parts
              items={[
                `${dayName(l.date)}, ${dayLabel(l.date)}, ${l.startTime}`,
                ...lessonWhere(l).slice(-1),
              ]}
            />
          </p>
        </div>
        <StatusChip tone="warning">{c.cancelledTag}</StatusChip>
      </header>
      <Section>
        <ListItem
          before={<ToneIcon icon={CalendarX} tone="red" />}
          title={l.cancelReason ?? c.statuses.cancelled}
          subtitle={c.reason}
        />
        <ListItem
          before={<ToneIcon icon={comp.icon} tone={comp.tone} />}
          title={comp.title}
          subtitle={comp.hint}
        />
      </Section>
      <Next {...p} onAskRestore={() => setAsking(true)} />
      <ConfirmSheet
        open={asking}
        title={c.restore}
        action={c.restore}
        onClose={() => setAsking(false)}
        onConfirm={p.onRestore}
      >
        {c.restoreAsk}
      </ConfirmSheet>
    </main>
  );
}
