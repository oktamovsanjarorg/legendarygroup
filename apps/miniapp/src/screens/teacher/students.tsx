import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  FilterBar,
  type IconTone,
  ListItem,
  Pills,
  SearchField,
  Section,
  Skeleton,
  ToneMark,
} from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import {
  type GroupRow,
  groupMark,
  matches,
  type TeacherStudent,
} from '../../data/teacher-students.js';
import { addDays } from '../../data/time.js';
import { dayName } from '../staff/calendar-week.js';
import { MANY_ABSENT } from '../staff/student-tags.js';

const s = t.teacherStudents;
const ALL = 'all';
const TONES: readonly IconTone[] = ['blue', 'violet', 'teal', 'amber', 'rose', 'green', 'indigo'];

const fill = (tpl: string, n: number | string) => tpl.replace('{n}', String(n));

function nextText(next: GroupRow['next'], today: string): string | null {
  if (!next) return null;
  const day =
    next.date === today
      ? s.today
      : next.date === addDays(today, 1)
        ? s.tomorrow
        : dayName(next.date);
  return `${day} ${next.time}`;
}

function GroupItem(p: { g: GroupRow; tone: IconTone; today: string; onOpen: () => void }) {
  const { g } = p;
  const first = g.role === 'assistant' ? t.teacherHome.assistant : nextText(g.next, p.today);
  return (
    <ListItem
      before={<ToneMark text={groupMark(g.short)} tone={p.tone} />}
      title={g.name}
      subtitle={[first, fill(t.groups.students, g.studentCount)].filter(Boolean).join(' · ')}
      chevron
      onClick={p.onOpen}
    />
  );
}

/** Eng kerakli maʼlumot: koʻp qoldirgani va botda yoʻqligi; ular boʻlmasa — titul kodi. */
function facts(x: TeacherStudent, searching: boolean): { text: string[]; warn: boolean } {
  const text = [x.absent > 0 && fill(s.absent, x.absent), x.noBot && s.noBot].filter(
    (v): v is string => Boolean(v),
  );
  if (x.code !== null && (searching || text.length === 0))
    text.push(s.code.replace('{code}', String(x.code)));
  return { text, warn: x.noBot || x.absent >= MANY_ABSENT };
}

function StudentItem(p: {
  x: TeacherStudent;
  groups: readonly GroupRow[];
  searching: boolean;
  selected: boolean;
  invite: ReactNode;
  onOpen: () => void;
}) {
  const { text, warn } = facts(p.x, p.searching);
  const names = p.groups.filter((g) => p.x.groupIds.includes(g.id)).map((g) => g.short);
  const line = [names.join(', '), ...text].join(' · ');
  return (
    <li
      className={`flex items-center gap-2 pr-3.5 ${p.selected ? 'bg-primary/10' : 'desk:hover:bg-surface'}`}
    >
      <button
        type="button"
        onClick={p.onOpen}
        aria-current={p.selected || undefined}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left active:bg-surface"
      >
        <Avatar name={p.x.name} />
        <span className="flex min-w-0 flex-col">
          <span className="line-clamp-2 text-base leading-snug font-semibold break-words text-text">
            {p.x.name}
          </span>
          <span className={`line-clamp-2 text-sm ${warn ? 'text-warning' : 'text-text-muted'}`}>
            {line}
          </span>
        </span>
      </button>
      {p.x.noBot && p.invite}
    </li>
  );
}

const Loading = () => (
  <li role="status" aria-label={t.states.loading} className="flex flex-col gap-2 p-3.5">
    {[1, 2, 3, 4].map((i) => (
      <Skeleton key={i} className="h-11 w-full bg-surface" />
    ))}
  </li>
);

const Note = ({ children }: { children: string }) => (
  <li className="px-3.5 py-4 text-base text-text-muted">{children}</li>
);

export interface TeacherStudentsProps {
  today: string;
  groups: readonly GroupRow[];
  /** `undefined` — yuklanmoqda (yoki `failed`). */
  students: readonly TeacherStudent[] | undefined;
  /** Roʻyxat yuklanmadi — oʻrnida qayta urinish; guruhlar ishlayveradi. */
  failed?: ReactNode;
  onGroup: (id: string) => void;
  onStudent: (id: string, groupId: string) => void;
  /** Kompyuterda oʻngda ochiq turgan oʻquvchi. */
  openId?: string | undefined;
  /** «Ulash»: ota-onaga bot havolasi. */
  invite: (s: TeacherStudent) => ReactNode;
}

/** «Hammasi 28 · 1-guruh 11 …» — bitta guruhda kerak emas. */
const GroupPills = (p: {
  groups: readonly GroupRow[];
  total: number | undefined;
  value: string;
  onChange: (v: string) => void;
}) => (
  <FilterBar label={s.filter}>
    <Pills
      label={s.filter}
      value={p.value}
      onChange={p.onChange}
      options={[
        { value: ALL, label: fill(s.all, p.total ?? '').trim() },
        ...p.groups.map((g) => ({
          value: g.id,
          label: fill(s.group, g.studentCount).replace('{group}', g.short),
        })),
      ]}
    />
  </FilterBar>
);

const GroupList = (p: {
  groups: readonly GroupRow[];
  today: string;
  shown: (id: string) => boolean;
  onGroup: (id: string) => void;
}) => (
  <Section columns>
    {p.groups.map(
      (g, i) =>
        p.shown(g.id) && (
          <GroupItem
            key={g.id}
            g={g}
            tone={TONES[i % TONES.length] ?? 'blue'}
            today={p.today}
            onOpen={() => p.onGroup(g.id)}
          />
        ),
    )}
  </Section>
);

/** MT-04 Oʻquvchilar (T-557): guruhlar tepada, hamma oʻquvchi shu sahifada. */
export function TeacherStudentsView(p: TeacherStudentsProps) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState(ALL);
  const searching = q.trim() !== '';
  const inGroup = (id: string) => group === ALL || group === id;
  const shown = p.students?.filter((x) => matches(x, q) && x.groupIds.some(inGroup));
  const total = p.students?.length;
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-3 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{s.title}</h1>
        <p className="min-h-[1.5em] text-[15px] text-text-muted">
          {total !== undefined && fill(s.count, total).replace('{g}', String(p.groups.length))}
        </p>
      </header>
      <div className="flex flex-col gap-3.5 @2xl:grid @2xl:grid-cols-[320px_1fr] @2xl:items-center">
        <SearchField value={q} placeholder={s.search} clearLabel={s.clear} onChange={setQ} />
        {p.groups.length > 1 && (
          <GroupPills groups={p.groups} total={total} value={group} onChange={setGroup} />
        )}
      </div>
      {!searching && <GroupList {...p} shown={inGroup} />}
      {p.failed ?? (
        <Section title={s.title} columns>
          {!shown && <Loading />}
          {shown?.length === 0 && <Note>{searching ? s.notFound : s.none}</Note>}
          {shown?.map((x) => (
            <StudentItem
              key={x.id}
              x={x}
              groups={p.groups}
              searching={searching}
              selected={x.id === p.openId}
              invite={p.invite(x)}
              onOpen={() => p.onStudent(x.id, group === ALL ? (x.groupIds[0] ?? '') : group)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}
