import type { MyOnlineTestItem } from '@lg/contracts';
import { expect, it } from 'vitest';
import { studentTests } from './student-tests.js';

const item = (testId: string, over: Partial<MyOnlineTestItem>) =>
  ({ testId, date: '2026-12-20', state: 'open', closesAt: null, attempt: null, ...over }) as never;
const paper = (testId: string, date: string) => ({
  testId,
  title: testId,
  date,
  score: 9,
  maxScore: 10,
  percent: 90,
});

it('T-564: ochiqlari — avval ishlanmagani va tez yopiladigani; tugagani onlayn va qogʻoz birga', () => {
  const done = { status: 'submitted', deadlineAt: null, score: null } as const;
  const tests = studentTests(
    [
      item('topshirgan', { attempt: done, closesAt: '2026-12-21T10:00:00Z' }),
      item('muddatsiz', {}),
      item('tez', { closesAt: '2026-12-22T10:00:00Z' }),
      item('keyin', { state: 'scheduled' }),
      item('yopilgan', { state: 'closed', date: '2026-12-10', attempt: done }),
    ],
    // «yopilgan» natijasi progress'da ham bor — ikki marta chiqmaydi.
    [paper('yopilgan', '2026-12-10'), paper('qogʻoz', '2026-12-15'), paper('eski', '2026-11-01')],
  );
  expect(tests.open.map((i) => i.testId)).toEqual(['tez', 'muddatsiz', 'topshirgan']);
  expect(tests.scheduled.map((i) => i.testId)).toEqual(['keyin']);
  expect(tests.done.map((x) => ('online' in x ? x.online.testId : x.paper.testId))).toEqual([
    'qogʻoz',
    'yopilgan',
    'eski',
  ]);
});
