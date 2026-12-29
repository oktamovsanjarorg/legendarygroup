import type { GradeItemInput, LessonCommentItemInput } from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { gradeKey, type LessonComment, type LessonGrades } from './grades-map.js';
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

/** Internetsiz saqlangan (hali yuborilmagan) baho va izohlar ham koʻrinadi (FR-ATT-6). */
export function withQueued(lessonId: string, g: LessonGrades): LessonGrades {
  const q = gradesQueue.queued().find((x) => x.lessonId === lessonId);
  if (!q) return g;
  const own = q.grades.map((x) => [gradeKey(x.studentId, x.kind), x.value] as const);
  const comments: Record<string, readonly LessonComment[]> = { ...g.comments };
  (q.comments ?? []).forEach(({ studentId, text, visibility }, i) => {
    const row = { id: `navbat-${i}`, text, visibility: visibility ?? 'guardian' };
    comments[studentId] = [...(comments[studentId] ?? []), row];
  });
  return { ...g, saved: { ...g.saved, ...Object.fromEntries(own) }, comments };
}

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
