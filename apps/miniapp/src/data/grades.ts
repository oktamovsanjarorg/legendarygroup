import type { GradeItemInput, LessonCommentItemInput, LessonGradesResponse } from '@lg/contracts';
import { ApiError } from '@lg/ui-core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { lessonGrades } from './grades-map.js';
import { gradesQueue, mergedWithQueue, postGrades, withQueued } from './grades-queue.js';
import { clearNotSaved } from './not-saved.js';
import { gradesLabel } from './queue-label.js';

export interface GradesSave {
  grades: GradeItemInput[];
  comments: LessonCommentItemInput[];
}

/** FR-GRD-1: dars baholari, shkala va guruhda yoqilgan turlar. */
export function useLessonGrades(lessonId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['grades', lessonId],
    queryFn: async () =>
      lessonGrades(await api.request<LessonGradesResponse>(`/grades/lessons/${lessonId}`)),
    select: (g) => withQueued(lessonId, g),
  });
}

export function useSaveGrades(lessonId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    // Oflaynda ham chaqiriladi: aks holda so'rov kutib turardi va navbatga tushmasdi (T-544).
    networkMode: 'always',
    mutationFn: async ({ grades, comments }: GradesSave): Promise<'saved' | 'queued'> => {
      const ref = { lessonId, kind: 'grades' } as const;
      const item = mergedWithQueue({ lessonId, grades, comments });
      try {
        await postGrades(api, item);
        gradesQueue.remove(lessonId);
        clearNotSaved(ref);
        return 'saved';
      } catch (e) {
        if (e instanceof ApiError) throw e;
        const label = gradesLabel(qc, lessonId, item);
        gradesQueue.enqueue({ ...item, ...(label ? { label } : {}) });
        clearNotSaved(ref);
        return 'queued';
      }
    },
    onSuccess: (r) => {
      if (r === 'saved') void qc.invalidateQueries({ queryKey: ['grades', lessonId] });
      void qc.invalidateQueries({ queryKey: ['teacher', 'student'] });
    },
  });
}
