import { formatTime, miniappMessages as t } from '@lg/i18n';
import { DayStrip, LessonRow, ListItem, NowTag, Section, type StripDay } from '@lg/ui-tg';
import { dayLabel, dayName, weekRange, WeekSwitch } from '../staff/calendar-week.js';
import type { LessonInfo } from './lesson-header.js';

export interface ScheduleLesson extends LessonInfo {
  /** O'rinbosar bo'lsa — kimning o'rniga. */
  substituteFor?: string;
}

interface Props {
  week: readonly StripDay[];
  today: string;
  /** Hozirgi lahza (ms) — «Hozir» belgisi uchun. */
  now: number;
  selected: string;
  lessons: readonly ScheduleLesson[];
  onSelect: (date: string) => void;
  onWeek: (step: -1 | 1) => void;
  onToday: () => void;
  onOpen: (lesson: ScheduleLesson) => void;
}

/** «Matematika · 1-xona · Oʻrinbosar»; boʻsh boʻlak nuqtasiz tushib qoladi. */
const place = (l: ScheduleLesson): string =>
  [
    l.courseName,
    l.room,
    l.substituteFor
      ? t.schedule.substituteFor.replace('{name}', l.substituteFor)
      : l.substitute && t.teacherHome.substitute,
  ]
    .filter(Boolean)
    .join(' · ');

function Row({
  l,
  now,
  onOpen,
}: {
  l: ScheduleLesson;
  now: number;
  onOpen: (lesson: ScheduleLesson) => void;
}) {
  const current = l.startsAt.getTime() <= now && now < l.endsAt.getTime();
  return (
    <LessonRow
      start={formatTime(l.startsAt)}
      end={formatTime(l.endsAt)}
      title={l.groupName}
      subtitle={place(l)}
      tone={current ? 'now' : 'idle'}
      after={current ? <NowTag>{t.familyLessons.nowTag}</NowTag> : null}
      onClick={() => onOpen(l)}
    />
  );
}

/** MT-09 Jadval (T-613): hafta, darsli kunlar va tanlangan kun darslari; dars → MT-02. */
export function ScheduleView(p: Props) {
  const first = p.week[0]?.date ?? p.selected;
  const last = p.week.at(-1)?.date ?? p.selected;
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h1 className="px-1 text-2xl font-bold text-text">{t.schedule.title}</h1>
        <WeekSwitch
          label={weekRange(first, last)}
          showToday={!p.week.some((d) => d.date === p.today)}
          onToday={p.onToday}
          onWeek={p.onWeek}
        />
      </header>
      <DayStrip days={p.week} selected={p.selected} today={p.today} onSelect={p.onSelect} />
      <Section
        title={
          p.selected === p.today
            ? t.familyLessons.todayTitle
            : `${dayName(p.selected)}, ${dayLabel(p.selected)}`
        }
      >
        {p.lessons.length === 0 ? (
          <ListItem
            title={<span className="font-normal text-text-muted">{t.schedule.empty}</span>}
          />
        ) : (
          p.lessons.map((l) => <Row key={l.id} l={l} now={p.now} onOpen={p.onOpen} />)
        )}
      </Section>
    </main>
  );
}
