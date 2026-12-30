import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { DayStrip, type IconTone, Section, type StripDay } from '@lg/ui-tg';
import { CalendarRow, dayTitle, WeekSwitch } from './calendar-week.js';
import { Screen } from './form-kit.js';

const c = t.staffCalendar;

export interface CalendarViewProps {
  /** Hafta oraligʻi (`weekRange`). */
  range: string;
  week: readonly StripDay[];
  selected: string;
  /** Toshkent bo'yicha bugun — kun qatorida belgi, «Bugun» tugmasi. */
  today: string;
  lessons: readonly LessonDto[];
  tones: ReadonlyMap<string, IconTone>;
  /** Hozir ketayotgan darslar. */
  now: (l: LessonDto) => boolean;
  /** Kompyuterda oʻngda ochiq turgan dars. */
  openId?: string | undefined;
  onSelect: (date: string) => void;
  onWeek: (step: -1 | 1) => void;
  onOpen: (l: LessonDto) => void;
  onExtra: () => void;
}

/** MS-22 Dars jadvali (T-569): hafta → kun → dars; dars bosilsa — amallari. */
export function CalendarView(p: CalendarViewProps) {
  return (
    <Screen
      title={c.title}
      action={
        <WeekSwitch
          label={p.range}
          showToday={p.selected !== p.today}
          onToday={() => p.onSelect(p.today)}
          onWeek={p.onWeek}
        />
      }
    >
      <DayStrip days={p.week} selected={p.selected} today={p.today} onSelect={p.onSelect} />
      <Section
        title={dayTitle(p.selected, p.today, p.lessons.length)}
        action={{ label: c.addExtra, onClick: p.onExtra }}
      >
        {p.lessons.length === 0 && (
          <li className="flex flex-col gap-0.5 px-3.5 py-4">
            <span className="text-base text-text">{c.empty}</span>
            <span className="text-sm text-text-muted">{c.emptyHint}</span>
          </li>
        )}
        {p.lessons.map((l) => (
          <CalendarRow
            key={l.id}
            lesson={l}
            color={p.tones.get(l.group.id)}
            now={p.now(l)}
            selected={l.id === p.openId}
            onOpen={() => p.onOpen(l)}
          />
        ))}
      </Section>
    </Screen>
  );
}
