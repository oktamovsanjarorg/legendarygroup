import type { LessonDto } from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import { CLOCK } from '../teacher-flow-helpers.test-util.js';
import { DepsProvider } from './deps.js';
import { useStudentToday } from './student-panel.js';

const lesson = (id: string, date: string, startTime: string, status: string) =>
  ({ id, date, startTime, status }) as unknown as LessonDto;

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
  expect(result.current.data?.todayLessons.map((l) => l.id)).toEqual(['bor']);
  expect(result.current.data?.nextLesson?.id).toBe('bor');
});
