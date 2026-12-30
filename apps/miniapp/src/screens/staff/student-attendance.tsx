import { formatYmd, miniappMessages as t, monthName, capitalize } from '@lg/i18n';
import {
  HeroCard,
  ListItem,
  MarkGrid,
  type MarkKind,
  MonthSwitch,
  Section,
  ToneIcon,
} from '@lg/ui-tg';
import { Clock3, MessageSquare, Star } from 'lucide-react';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import type { AttendanceHistoryItem } from '../../data/staff-profile.js';
import { AbsenceNote } from '../common/absence-note.js';
import { EmptyRow, Screen } from './form-kit.js';

const a = t.staffStudentAttendance;
const s = t.studentForms;

const statusText = (i: AttendanceHistoryItem) =>
  i.status === 'late' && i.lateMinutes
    ? a.lateBy.replace('{n}', String(i.lateMinutes))
    : a[i.status];

export interface GradeMark {
  lessonId: string;
  kind: 'homework' | 'activity';
  value: number;
}

export interface StudentAttendanceProps {
  student: string;
  today: string;
  period: string;
  current: string;
  items: readonly AttendanceHistoryItem[];
  grades: readonly GradeMark[];
  onStep: (step: -1 | 1) => void;
}

const gradeText = (marks: readonly GradeMark[]) =>
  capitalize(
    marks
      .map((g) => `${t.student.gradeKinds[g.kind].toLocaleLowerCase('uz')} ${g.value}`)
      .join(', '),
  );

/** Tanlangan dars: holati, sababi, bahosi. */
function Picked(p: { item: AttendanceHistoryItem; today: string; grades: readonly GradeMark[] }) {
  const i = p.item;
  const marks = p.grades.filter((g) => g.lessonId === i.lessonId);
  return (
    <Section title={s.pickedDay.replace('{date}', dayText(i.date, p.today))}>
      <ListItem
        before={<ToneIcon icon={Clock3} tone={i.status === 'present' ? 'green' : 'amber'} />}
        title={statusText(i)}
        subtitle={`${i.groupName}, ${i.startTime.slice(0, 5)}`}
        meta={i.status === 'absent' && <AbsenceNote reasons={i.absenceReasons} />}
      />
      {marks.length > 0 && (
        <ListItem
          before={<ToneIcon icon={Star} tone="indigo" />}
          title={gradeText(marks)}
          subtitle={s.grades}
        />
      )}
      {i.note && (
        <ListItem before={<ToneIcon icon={MessageSquare} tone="slate" />} title={i.note} />
      )}
    </Section>
  );
}

/** Bosilmagan boʻlsa — oxirgi «hammasi joyida emas» kun, boʻlmasa oxirgisi. */
const firstPick = (items: readonly AttendanceHistoryItem[]) =>
  items.find((i) => i.status !== 'present') ?? items[0];

/** Oʻquvchi davomati — oyma-oy, belgilar bilan. */
export function StudentAttendanceView(p: StudentAttendanceProps) {
  const [picked, setPicked] = useState<string | null>(null);
  // Server yangisidan beradi — belgilar eskisidan.
  const ordered = [...p.items].reverse();
  const item = p.items.find((i) => i.id === picked) ?? firstPick(p.items);
  const came = p.items.filter((i) => i.status === 'present' || i.status === 'late').length;
  const late = p.items.filter((i) => i.status === 'late').length;
  const month = capitalize(monthName(p.period));
  return (
    <Screen
      title={a.title}
      subtitle={p.student}
      action={
        <MonthSwitch
          label={
            p.period.slice(0, 4) === p.current.slice(0, 4)
              ? month
              : `${month} ${p.period.slice(0, 4)}`
          }
          prevLabel={t.staffKit.prevMonth}
          nextLabel={t.staffKit.nextMonth}
          nextDisabled={p.period >= p.current}
          onStep={p.onStep}
        />
      }
      narrow
    >
      {p.items.length === 0 ? (
        <Section>
          <EmptyRow text={a.empty} />
        </Section>
      ) : (
        <>
          <HeroCard
            cells={[
              { key: 'came', value: `${came}/${p.items.length}`, label: s.came },
              { key: 'late', value: String(late), label: s.lateTimes },
            ]}
          />
          <div className="flex flex-col gap-3 rounded-[18px] bg-bg px-2 py-3 desk:border desk:border-border">
            <MarkGrid
              days={ordered.map((i) => ({
                id: i.id,
                day: Number(i.date.slice(8)),
                kind: i.status as MarkKind,
                date: formatYmd(i.date),
              }))}
              picked={item?.id ?? null}
              onPick={setPicked}
            />
            <p className="px-2 text-center text-sm text-text-muted">{s.legend}</p>
          </div>
          {item && <Picked item={item} today={p.today} grades={p.grades} />}
        </>
      )}
    </Screen>
  );
}

/** BR-31a: oʻquvchi kartasi — oxirgi kelmagan darslari va sababi; yoʻq boʻlsa chiqmaydi. */
export function RecentAbsences({ items }: { items: readonly AttendanceHistoryItem[] }) {
  if (items.length === 0) return null;
  return (
    <Section title={t.student.absences}>
      {items.map((i) => (
        <ListItem
          key={i.id}
          title={formatYmd(i.date)}
          subtitle={i.groupName}
          meta={<AbsenceNote reasons={i.absenceReasons} />}
        />
      ))}
    </Section>
  );
}
