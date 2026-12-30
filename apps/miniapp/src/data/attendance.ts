import type { GroupListItem, LessonAttendance, LessonDto } from '@lg/contracts';
import { ApiError } from '@lg/ui-core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Marks } from '../screens/teacher/attendance-marks.js';
import { attendanceQueue, postAttendance, type QueuedMark } from './attendance-queue.js';
import { QUIET_MS, queuedMarks, roster, savedMarks, toItems } from './attendance-map.js';
import { useApi, useClock } from './deps.js';
import { clearNotSaved } from './not-saved.js';
import { marksLabel } from './queue-label.js';
import { LESSON_DAYS_KEY } from './lesson-days.js';
import { courseNames, lessonInfo } from './teacher-map.js';

/** MT-02 davomat (T-111): dars + ro'yxat + saqlangan belgilar. */
export function useLessonAttendance(lessonId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['attendance', lessonId],
    queryFn: async () => {
      const [lesson, att, groups] = await Promise.all([
        api.request<LessonDto>(`/lessons/${lessonId}`),
        api.request<LessonAttendance>(`/attendance/lessons/${lessonId}`),
        api.request<GroupListItem[]>('/groups'),
      ]);
      return {
        lesson: lessonInfo(lesson, courseNames(groups)),
        students: roster(att),
        saved: savedMarks(att),
        canEdit: att.canEdit,
        editUntil: att.editUntil ?? null,
        date: att.date,
        /** Sana qatori uchun (T-566). */
        day: {
          id: lesson.id,
          date: lesson.date,
          startTime: lesson.startTime,
          endTime: lesson.endTime,
        },
        /** T-312: tezkor test shu guruhga, dars kuniga yoziladi. */
        groupId: lesson.group.id,
      };
    },
    select: (d) => {
      const queued = attendanceQueue.queued().find((q) => q.lessonId === lessonId);
      return queued ? { ...d, saved: { ...d.saved, ...queuedMarks(queued.body.items) } } : d;
    },
  });
}

export interface MarkInput {
  marks: Marks;
  /** BR-30: o'tgan kun tuzatishi sababi (ixtiyoriy). */
  reason?: string;
}

export type SaveResult = { kind: 'saved'; quietUntil: Date } | { kind: 'queued' };

export function useMarkAttendance(lessonId: string) {
  const api = useApi();
  const clock = useClock();
  const qc = useQueryClient();
  return useMutation({
    // Oflaynda ham chaqiriladi: aks holda so'rov kutib turardi va navbatga tushmasdi (T-544).
    networkMode: 'always',
    mutationFn: async ({ marks, reason }: MarkInput): Promise<SaveResult> => {
      const item: QueuedMark = {
        lessonId,
        body: {
          clientMutationId: crypto.randomUUID(),
          items: toItems(marks),
          ...(reason ? { changeReason: reason } : {}),
        },
      };
      try {
        await postAttendance(api, item);
        attendanceQueue.remove(lessonId);
        clearNotSaved({ lessonId, kind: 'attendance' });
        return { kind: 'saved', quietUntil: new Date(clock.nowMs() + QUIET_MS) };
      } catch (e) {
        // Tarmoq xatosi (javob yo'q) — navbatga; server javobi (ApiError) — foydalanuvchiga.
        if (e instanceof ApiError) throw e;
        const label = marksLabel(qc, lessonId, marks);
        attendanceQueue.enqueue({ ...item, ...(label ? { label } : {}) });
        clearNotSaved({ lessonId, kind: 'attendance' });
        return { kind: 'queued' };
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['attendance', lessonId] });
      void qc.invalidateQueries({ queryKey: LESSON_DAYS_KEY });
      await qc.invalidateQueries({ queryKey: ['teacher', 'marks'] });
      await qc.invalidateQueries({ queryKey: ['staff'] });
    },
  });
}
