import type { GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { lessonQueue } from './lesson-queue.js';
import type { QueueLabel } from './not-saved.js';

/**
 * Offline baholar (11-ux §7): baho upsert — qayta yuborish xavfsiz (dars×o'quvchi×tur bitta);
 * izoh — server aynan shu izohni ikkinchi marta yozmaydi.
 */
export interface QueuedGrades {
  lessonId: string;
  grades: GradeItemInput[];
  /** Eski navbat yozuvlarida yo'q. */
  comments?: LessonCommentItemInput[];
  /** Server rad etsa — kim va qaysi dars ekani koʻrsatiladi. */
  label?: QueueLabel;
}

export const gradesQueue = lessonQueue<QueuedGrades>('lg.grades.queue');

export const postGrades = (api: ApiClient, q: QueuedGrades) =>
  api.request(`/grades/lessons/${q.lessonId}`, {
    method: 'POST',
    body: { grades: q.grades, comments: q.comments ?? [] },
  });

/** Shu darsning navbatdagi baholari bilan birlashtiriladi (oxirgi qiymat ustun). */
export function mergedWithQueue(next: Required<Omit<QueuedGrades, 'label'>>) {
  const prev = gradesQueue.queued().find((q) => q.lessonId === next.lessonId);
  const merged = new Map(
    [...(prev?.grades ?? []), ...next.grades].map((g) => [`${g.studentId}:${g.kind}`, g]),
  );
  return {
    lessonId: next.lessonId,
    grades: [...merged.values()],
    comments: [...(prev?.comments ?? []), ...next.comments],
  };
}
