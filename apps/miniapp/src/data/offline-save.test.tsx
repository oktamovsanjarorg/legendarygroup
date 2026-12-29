import { ApiError, type ApiClient } from '@lg/ui-core';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOCK } from '../teacher-flow-helpers.test-util.js';
import { useMarkAttendance } from './attendance.js';
import { attendanceQueue, type QueuedMark } from './attendance-queue.js';
import { DepsProvider } from './deps.js';
import { useSaveGrades } from './grades.js';
import { queuedMarks, toItems } from './attendance-map.js';
import { gradesQueue, withQueued } from './grades-queue.js';
import { QueryView } from './query-view.js';
import { flushQueue } from './queue-flush.js';

vi.mock('@tanstack/react-router', () => ({ useNavigate: vi.fn() }));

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

describe('navbatdagisi ekranda koʻrinadi (T-556)', () => {
  it('davomat: kechikkan daqiqasi bilan', () => {
    const marks = { s1: { kind: 'late', minutes: 20 }, s2: { kind: 'absent' } } as const;
    expect(queuedMarks(toItems(marks))).toEqual(marks);
  });

  it('baho va izoh saqlangandek; boshqa darsniki aralashmaydi', () => {
    const g = {
      scale: '0_5',
      kinds: ['homework'],
      saved: { 's1:homework': 2 },
      date: 'd',
    } as const;
    const comments = [{ studentId: 's1', text: 'Barakalla', visibility: 'guardian' as const }];
    gradesQueue.enqueue({ lessonId: 'L1', grades: [grade('s1', 5)], comments });
    expect(withQueued('L1', g)).toMatchObject({
      saved: { 's1:homework': 5 },
      comments: { s1: [{ text: 'Barakalla' }] },
    });
    expect(withQueued('L2', g)).toBe(g);
  });

  it('aloqa uzilib yangilanmay qolsa — maʼlumot turadi; server rad etsa — xato', () => {
    const show = (error: Error) => {
      const query = { data: 'dars', error, isError: true, isPending: false, refetch: vi.fn() };
      cleanup();
      render(<QueryView query={query as never}>{(d: string) => <p>{d}</p>}</QueryView>);
    };
    vi.mocked(useNavigate).mockReturnValue(vi.fn());
    show(new TypeError('Failed to fetch'));
    expect(screen.queryByText('dars')).toBeTruthy();
    show(new ApiError(500, 'INTERNAL', 'x'));
    expect(screen.queryByText('dars')).toBeNull();
  });
});
