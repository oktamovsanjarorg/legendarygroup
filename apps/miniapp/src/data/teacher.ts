import type {
  GroupLeaderboardResponse,
  GroupListItem,
  GroupStudentCounts,
  LessonDto,
  RosterResult,
} from '@lg/contracts';
import type { StripDay } from '@lg/ui-tg';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { scheduleShort } from './group-list.js';
import { activeLessons, groupStudents, scheduleLessons, teacherGroups } from './teacher-map.js';
import { weekDates } from './time.js';

/** Ustoz ekranlari (T-114). Scope serverda: faqat o'z guruhlari va darslari (02 §3). */
const lessonsPath = (from: string, to: string) => `/lessons?from=${from}&to=${to}`;

export function useTeacherGroups(meId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['teacher', 'groups'],
    queryFn: async () => {
      const [groups, counts] = await Promise.all([
        api.request<GroupListItem[]>('/groups'),
        api.request<GroupStudentCounts>('/groups/student-counts'),
      ]);
      return teacherGroups(groups, counts.counts, meId);
    },
  });
}

/** Haftalik jadval: tanlangan sana haftasi bir so'rovda, kun bo'yicha ajratiladi. */
export function useTeacherWeek(selected: string) {
  const api = useApi();
  const week = weekDates(selected);
  const from = week[0] ?? selected;
  const to = week[6] ?? selected;
  return useQuery({
    queryKey: ['teacher', 'week', from],
    queryFn: async () => {
      const [lessons, groups] = await Promise.all([
        api.request<LessonDto[]>(lessonsPath(from, to)),
        api.request<GroupListItem[]>('/groups'),
      ]);
      const active = activeLessons(lessons);
      const days: StripDay[] = week.map((date) => ({
        date,
        day: Number(date.slice(8, 10)),
        busy: active.some((l) => l.date === date),
      }));
      const byDay = (date: string) =>
        scheduleLessons(
          active.filter((l) => l.date === date),
          groups,
        );
      return { days, byDay };
    },
  });
}

/** MT-05 guruh: ro'yxat (bugun yozilganlar, BR-32) + davomat foizi (reyting hisobidan). */
export function useTeacherGroup(groupId: string, meId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['teacher', 'group', groupId],
    enabled: Boolean(groupId),
    queryFn: async () => {
      const [groups, counts, roster, board] = await Promise.all([
        api.request<GroupListItem[]>('/groups'),
        api.request<GroupStudentCounts>('/groups/student-counts'),
        api.request<RosterResult>(`/groups/${groupId}/students`),
        api.request<GroupLeaderboardResponse>(`/grades/groups/${groupId}/leaderboard`),
      ]);
      const group = teacherGroups(groups, counts.counts, meId).find((g) => g.id === groupId);
      const schedule = scheduleShort(groups.find((g) => g.id === groupId)?.slots ?? [], ', ');
      return group ? { group, schedule, students: groupStudents(roster, board) } : null;
    },
  });
}
