import type { GroupLessonDay, GroupLessonDays } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { attendanceQueue } from './attendance-queue.js';
import { useApi } from './deps.js';

export const LESSON_DAYS_KEY = ['attendance', 'days'] as const;

/** Guruhning tanlasa boʻladigan darslari: bugungacha, bekor qilinmagan (T-566). */
export interface LessonDays {
  groupName: string;
  /** Eski → yangi. */
  lessons: readonly GroupLessonDay[];
}

/** Telefonda yuborilishini kutayotgan davomat ham olingan hisoblanadi (FR-ATT-6). */
export function selectableDays(d: GroupLessonDays, queued: ReadonlySet<string>): LessonDays {
  return {
    groupName: d.groupName,
    lessons: d.lessons
      .filter((l) => l.state !== 'cancelled')
      .map((l) => (queued.has(l.id) ? { ...l, state: 'marked' as const } : l)),
  };
}

export function useLessonDays(groupId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: [...LESSON_DAYS_KEY, groupId],
    enabled: groupId !== undefined,
    queryFn: () => api.request<GroupLessonDays>(`/attendance/groups/${groupId}/days`),
    select: (d) => selectableDays(d, new Set(attendanceQueue.queued().map((q) => q.lessonId))),
  });
}
