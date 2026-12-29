import type { LessonDto } from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import { CLOCK } from '../teacher-flow-helpers.test-util.js';
import { DepsProvider } from './deps.js';
import { currentLesson, familyLessons } from './family-lessons.js';
import { useStudentToday } from './student-panel.js';

const lesson = (id: string, date: string, startTime: string, status: string) =>
  ({
    id,
    date,
    startTime,
    endTime: '20:00',
    status,
    group: { id: 'g', name: 'A' },
  }) as unknown as LessonDto;

it('T-544: bekor qilingan dars «Bugungi darslar»da va «Keyingi dars»da chiqmaydi', async () => {
  const today = CLOCK.today();
  const lessons = [
    lesson('bekor', today, '09:00', 'cancelled'),
    lesson('bor', today, '14:00', 'scheduled'),
  ];
  const request = (path: string) => Promise.resolve(path.startsWith('/students/') ? lessons : []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
      <DepsProvider api={{ request } as unknown as ApiClient} clock={CLOCK}>
        {children}
      </DepsProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => useStudentToday('s1'), { wrapper });
  await waitFor(() => expect(result.current.data).toBeDefined());
  const data = result.current.data ?? { lessons: [], attendance: [] };
  const shown = familyLessons(data.lessons, data.attendance, new Date(`${today}T08:00:00+05:00`));
  expect(shown.map((l) => l.id)).toEqual(['bor']);
  expect(currentLesson(shown)?.id).toBe('bor');
});
