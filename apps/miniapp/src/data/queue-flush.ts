import { type ApiClient, ApiError, errorText } from '@lg/ui-core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';
import { attendanceQueue, postAttendance } from './attendance-queue.js';
import { useApi } from './deps.js';
import { gradesQueue, postGrades } from './grades-queue.js';
import type { LessonQueue } from './lesson-queue.js';
import { addNotSaved, type NotSaved, type QueueLabel } from './not-saved.js';

/**
 * Vaqtincha: javob yoʻq, server xatosi (5xx), limit yoki sessiya tugagan — navbatda qoladi.
 * Qolgani — server aniq rad etdi: qayta yuborish foydasiz, foydalanuvchiga koʻrsatiladi.
 */
export const isTemporary = (e: unknown): boolean =>
  !(e instanceof ApiError) || e.status >= 500 || [401, 408, 429].includes(e.status);

export async function flushQueue<T extends { lessonId: string; label?: QueueLabel }>(
  queue: LessonQueue<T>,
  kind: NotSaved['kind'],
  post: (item: T) => Promise<unknown>,
): Promise<void> {
  await queue.flush(async (q) => {
    try {
      await post(q);
      return 'sent';
    } catch (e) {
      if (isTemporary(e)) return 'retry';
      addNotSaved({
        lessonId: q.lessonId,
        kind,
        ...(q.label ? { label: q.label } : {}),
        reason: errorText(e),
      });
      return 'sent';
    }
  });
}

const flushAll = async (api: ApiClient) => {
  await flushQueue(attendanceQueue, 'attendance', (q) => postAttendance(api, q));
  await flushQueue(gradesQueue, 'grades', (q) => postGrades(api, q));
};

const STAFF: ReadonlySet<string> = new Set(['teacher', 'admin', 'director']);

/**
 * Aloqa tiklanganda (va ilova ochilganda) offline navbatni yuboradi (FR-ATT-6). Faqat xodim
 * rolida: ota-ona yoki oʻquvchi roli (koʻrish rejimi ham) yuborsa, server rad etardi.
 */
export function useLessonQueueFlush(): void {
  const api = useApi();
  const online = useOnline();
  const qc = useQueryClient();
  const staff = STAFF.has(useMe().activeRole);
  useEffect(() => {
    if (!online || !staff) return;
    const waiting = attendanceQueue.queued().length + gradesQueue.queued().length > 0;
    if (!waiting) return;
    void flushAll(api).then(() =>
      Promise.all(
        [['teacher'], ['attendance'], ['grades'], ['staff']].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
    );
  }, [api, online, qc, staff]);
}
