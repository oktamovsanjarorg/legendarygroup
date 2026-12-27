import type { LessonAttendance, MarkAttendanceInput } from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { lessonQueue } from './lesson-queue.js';
import type { QueueLabel } from './not-saved.js';

/**
 * Offline davomat navbati (FR-ATT-6). `clientMutationId` — server tomonda idempotent, qayta
 * yuborish ikki marta yozmaydi.
 */
export interface QueuedMark {
  lessonId: string;
  body: MarkAttendanceInput & { clientMutationId: string };
  /** Server rad etsa — kim va qaysi dars ekani koʻrsatiladi. */
  label?: QueueLabel;
}

export const attendanceQueue = lessonQueue<QueuedMark>('lg.attendance.queue');

export const postAttendance = (api: ApiClient, q: QueuedMark) =>
  api.request<LessonAttendance>(`/attendance/lessons/${q.lessonId}`, {
    method: 'POST',
    body: q.body,
  });
