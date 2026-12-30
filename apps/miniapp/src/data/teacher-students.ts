import type { LessonDto, TeacherCodesResult } from '@lg/contracts';
import { compareUz, normalizeUz, tidyLabel } from '@lg/i18n';
import { useQueries, useQuery } from '@tanstack/react-query';
import type { TeacherGroup } from '../screens/teacher/groups.js';
import { useMe } from '../session/session.js';
import { useApi, useClock } from './deps.js';
import { absences, allStudents, shortNames } from './student-pages.js';
import { teacherCodesQuery } from './teacher-codes.js';
import { useTeacherGroups } from './teacher.js';
import { activeLessons } from './teacher-map.js';
import { addDays } from './time.js';

/** Guruh qatori: qisqa nomi va yaqin darsi bilan. */
export interface GroupRow extends TeacherGroup {
  /** «9-A»; ikki guruhda bir xil chiqsa — toʻliq nomi. */
  short: string;
  /** Bugundan boshlab yaqin dars; yetti kunda dars boʻlmasa — `null`. */
  next: { date: string; time: string } | null;
}

export interface TeacherStudent {
  id: string;
  name: string;
  /** Faqat shu ustozning guruhlari. */
  groupIds: string[];
  /** Shu oyda sababsiz kelmagan darslari. */
  absent: number;
  /** Oʻzi ham, ota-onasi ham botda emas. */
  noBot: boolean;
  /** Ustoz bergan titul kodi. */
  code: number | null;
}

export function groupRows(
  groups: readonly TeacherGroup[],
  lessons: readonly LessonDto[],
): GroupRow[] {
  const rows = [...groups]
    .map((g) => ({ ...g, name: tidyLabel(g.name) }))
    .sort((a, b) => compareUz(a.name, b.name));
  const shorts = shortNames(rows.map((g) => g.name));
  const soon = activeLessons(lessons);
  return rows.map((g, i) => {
    const next = soon.find((l) => l.group.id === g.id);
    return {
      ...g,
      short: shorts[i] ?? g.name,
      next: next ? { date: next.date, time: next.startTime } : null,
    };
  });
}

/** Guruh belgisi doira ichida: «9-A» → «9A», «1-guruh» → «1», «Ingliz tili» → «IT». */
export function groupMark(short: string): string {
  const core = short.replace(/-?guruh$/iu, '').replace(/[^\p{L}\d\s]/gu, '');
  const words = core.split(/\s+/).filter(Boolean);
  const text = /\d/.test(core) ? words.join('') : words.map((w) => w.charAt(0)).join('');
  return text.slice(0, 2).toUpperCase();
}

/** Qidiruv: ism yoki titul kodi («105», «007»). */
export function matches(s: TeacherStudent, q: string): boolean {
  const text = normalizeUz(q.trim());
  if (!text) return true;
  if (/^\d+$/.test(text)) return s.code !== null && s.code === Number(text);
  return normalizeUz(s.name).includes(text);
}

function useCodes(groupIds: readonly string[], enabled: boolean): Map<string, number> {
  const api = useApi();
  const lists = useQueries({
    queries: groupIds.map((id) => ({ ...teacherCodesQuery(api, id), enabled })),
  });
  return new Map(
    lists.flatMap((q: { data?: TeacherCodesResult | undefined }) =>
      (q.data?.items ?? []).flatMap((i) => (i.code === null ? [] : [[i.studentId, i.code]])),
    ) as [string, number][],
  );
}

/** MT-04 (T-557): guruhlar va hamma oʻquvchi bitta sahifada. */
export function useTeacherStudents() {
  const api = useApi();
  const me = useMe();
  const today = useClock().today();
  const groups = useTeacherGroups(me.id);
  const own = (groups.data ?? []).map((g) => g.id);
  const lessons = useQuery({
    queryKey: ['teacher', 'soon', today],
    queryFn: () => api.request<LessonDto[]>(`/lessons?from=${today}&to=${addDays(today, 6)}`),
  });
  const students = useQuery({
    queryKey: ['teacher', 'students', today],
    queryFn: async () => {
      const rows = await allStudents(api, { sort: 'name', status: 'active' });
      const absent = await absences(
        api,
        rows.map((s) => s.id),
      );
      return rows.map((s) => ({
        id: s.id,
        name: s.fullName,
        groupIds: s.groups.map((g) => g.id),
        absent: absent.get(s.id) ?? 0,
        noBot: s.telegram === false && s.guardianTelegram === false,
      }));
    },
  });
  const codes = useCodes(own, me.permissions.includes('test.manage'));
  return {
    groups,
    rows: groupRows(groups.data ?? [], lessons.data ?? []),
    students,
    list: students.data?.flatMap((s): TeacherStudent[] => {
      const groupIds = s.groupIds.filter((id) => own.includes(id));
      return groupIds.length > 0 ? [{ ...s, groupIds, code: codes.get(s.id) ?? null }] : [];
    }),
  };
}
