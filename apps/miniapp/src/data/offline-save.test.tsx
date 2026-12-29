import { ApiError, type ApiClient } from '@lg/ui-core';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOCK } from '../teacher-flow-helpers.test-util.js';
import { useMarkAttendance } from './attendance.js';
import { attendanceQueue, type QueuedMark } from './attendance-queue.js';
import { DepsProvider } from './deps.js';
import { useSaveGrades } from './grades.js';
import { gradesQueue } from './grades-queue.js';
import { flushQueue } from './queue-flush.js';

/** T-544 (FR-ATT-6): internetsiz saqlash yoʻqolmaydi, eski navbat yangisini bosib ketmaydi. */
const request = vi.fn();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <DepsProvider api={{ request } as unknown as ApiClient} clock={CLOCK}>
      {children}
    </DepsProvider>
  </QueryClientProvider>
);
const old: QueuedMark = {
  lessonId: 'L1',
  body: { clientMutationId: 'eski', items: [{ studentId: 's1', status: 'present' }] },
};
const grade = (studentId: string, value: number) => ({
  studentId,
  kind: 'homework' as const,
  value,
});

beforeEach(() => {
  localStorage.clear();
  request.mockReset();
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
});

describe('davomat', () => {
  it('telefon oflayn — darhol navbatga tushadi', async () => {
    onlineManager.setOnline(false);
    request.mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = renderHook(() => useMarkAttendance('L1'), { wrapper });
    act(() => result.current.mutate({ marks: { s1: { kind: 'absent' } } }));
    await waitFor(() => expect(attendanceQueue.queued()).toHaveLength(1));
    expect(result.current.data).toEqual({ kind: 'queued' });
  });

  it('onlayn saqlangach shu darsning eski navbati yuborilmaydi; boshqasiniki qoladi', async () => {
    attendanceQueue.enqueue(old);
    attendanceQueue.enqueue({ ...old, lessonId: 'L2' });
    request.mockResolvedValue({});
    const { result } = renderHook(() => useMarkAttendance('L1'), { wrapper });
    act(() => result.current.mutate({ marks: { s1: { kind: 'absent' } } }));
    await waitFor(() => expect(result.current.data?.kind).toBe('saved'));
    expect(attendanceQueue.queued().map((q) => q.lessonId)).toEqual(['L2']);
  });

  it('navbat yuborilayotganda onlayn saqlangan dars — oʻtkazib yuboriladi', async () => {
    attendanceQueue.enqueue(old);
    attendanceQueue.enqueue({ ...old, lessonId: 'L2' });
    const sent: string[] = [];
    await flushQueue(attendanceQueue, 'attendance', async (q) => {
      sent.push(q.lessonId);
      attendanceQueue.remove('L2');
    });
    expect(sent).toEqual(['L1']);
    expect(attendanceQueue.queued()).toEqual([]);
  });
});

describe('baholar', () => {
  it('telefon oflayn — darhol navbatga tushadi', async () => {
    onlineManager.setOnline(false);
    request.mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = renderHook(() => useSaveGrades('L1'), { wrapper });
    act(() => result.current.mutate({ grades: [grade('s1', 5)], comments: [] }));
    await waitFor(() => expect(gradesQueue.queued()).toHaveLength(1));
  });

  it('onlayn saqlashda navbatdagi boshqa oʻquvchi bahosi ham ketadi; server rad etsa — qoladi', async () => {
    gradesQueue.enqueue({ lessonId: 'L1', grades: [grade('s1', 3), grade('s2', 4)] });
    const { result } = renderHook(() => useSaveGrades('L1'), { wrapper });
    request.mockRejectedValueOnce(new ApiError(409, 'LESSON_CANCELLED', 'x'));
    act(() => result.current.mutate({ grades: [grade('s1', 5)], comments: [] }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(gradesQueue.queued()).toHaveLength(1);
    request.mockResolvedValue({});
    act(() => result.current.mutate({ grades: [grade('s1', 5)], comments: [] }));
    await waitFor(() => expect(result.current.data).toBe('saved'));
    expect(request).toHaveBeenLastCalledWith(
      '/grades/lessons/L1',
      expect.objectContaining({
        body: { grades: [grade('s1', 5), grade('s2', 4)], comments: [] },
      }),
    );
    expect(gradesQueue.queued()).toEqual([]);
  });
});
