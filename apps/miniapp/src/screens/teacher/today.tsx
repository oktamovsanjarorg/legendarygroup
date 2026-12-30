import { miniappMessages as t } from '@lg/i18n';
import { NowCard, type QuickAction, QuickActions } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import type { TodoItem } from '../../data/staff-todo.js';
import { studentsOf, type TeacherLesson } from '../../data/teacher-day.js';
import { dayLabel, dayName } from '../staff/calendar-week.js';
import { TodoList } from '../staff/todo-list.js';

const h = t.teacherHome;
const count = (tpl: string, n: number) => tpl.replace('{n}', String(n));

/** «Bugun 2 ta dars · 19 oʻquvchi». */
function subtitle(lessons: readonly TeacherLesson[]): string {
  if (lessons.length === 0) return h.free;
  const students = studentsOf(lessons);
  const parts = [count(h.lessons, lessons.length), students > 0 && count(h.students, students)];
  return parts.filter(Boolean).join(' · ');
}

/** Ketayotgan dars: davomat bitta bosishda. */
function Now({ l, onMark }: { l: TeacherLesson; onMark: (id: string) => void }) {
  const marked = l.state === 'marked';
  const came = t.staffAttendance.marked
    .replace('{p}', String(l.came))
    .replace('{n}', String(l.expected));
  const facts = [l.room, marked ? came : l.students && count(h.students, l.students)];
  return (
    <NowCard
      label={h.now}
      when={`${l.start}–${l.end}`}
      title={l.group}
      subtitle={facts.filter(Boolean).join(' · ')}
      action={marked ? h.openNow : h.markNow}
      onClick={() => onMark(l.id)}
    />
  );
}

export interface TeacherTodayProps {
  today: string;
  /** Bugungi darslar; `undefined` — hali kelmadi. */
  lessons: readonly TeacherLesson[] | undefined;
  /** Hafta qatori. */
  week: ReactNode;
  /** Tanlangan kun darslari. */
  list: ReactNode;
  onMark: (lessonId: string) => void;
  actions: readonly QuickAction[];
  todos: readonly TodoItem[];
  onTodo: (item: TodoItem) => void;
  /** «Oʻquvchilarim · shu oy». */
  results?: ReactNode;
}

/** MT-01 Bugun (T-557): ketayotgan dars, bugungi darslar, tezkor ishlar, eʼtibor, natijalar. */
export function TeacherTodayView(p: TeacherTodayProps) {
  const now = p.lessons?.filter((l) => l.ongoing) ?? [];
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-3 desk:@container desk:gap-5">
      <header className="px-1 desk:px-0">
        <h1 className="text-2xl font-bold text-text">
          {dayName(p.today)}, {dayLabel(p.today)}
        </h1>
        <p className="min-h-[1.5em] text-[15px] text-text-muted">
          {p.lessons && subtitle(p.lessons)}
        </p>
      </header>
      {p.week}
      <div
        className={`grid grid-cols-1 gap-5 @xl:grid-cols-2 @xl:items-start ${now.length > 0 ? '' : 'pt-1'}`}
      >
        <div className="flex min-w-0 flex-col gap-3.5 desk:gap-5">
          {now.length > 0 && (
            <div className="mb-1 flex flex-col gap-3.5 desk:mb-0">
              {now.map((l) => (
                <Now key={l.id} l={l} onMark={p.onMark} />
              ))}
            </div>
          )}
          {p.list}
          <QuickActions items={p.actions} oneRow fill />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <TodoList items={p.todos} onOpen={p.onTodo} />
          {p.results}
        </div>
      </div>
    </main>
  );
}
