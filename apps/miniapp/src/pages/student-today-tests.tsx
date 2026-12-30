import type { MyOnlineTestItem } from '@lg/contracts';
import { useNavigate } from '@tanstack/react-router';
import { actionOf } from '../data/attempt-map.js';
import { useClock } from '../data/deps.js';
import { useMyTests } from '../data/online-tests.js';
import { lastResult, openTests } from '../data/student-today-tests.js';
import { LastResultSection, OpenTestsSection } from '../screens/student/today-tests.js';

/** T-263: «Bugun» uchun testlar — xato boʻlsa jim (darslar baribir koʻrinadi; «Testlar» tabida xato bor). */
export const useTodayTests = (): readonly MyOnlineTestItem[] => useMyTests().data ?? [];

/** Ochiq test — varaqqa, natija — natija ekraniga (M-STU-06 bilan bir xil). */
export function StudentTodayTests(p: { part: 'open' | 'last'; data: readonly MyOnlineTestItem[] }) {
  const navigate = useNavigate();
  const nowMs = useClock().nowMs();
  const open = (i: MyOnlineTestItem) =>
    void navigate({
      to: actionOf(i) === 'result' ? '/tests/$testId/result' : '/tests/$testId',
      params: { testId: i.testId },
    });
  if (p.part === 'open') {
    return <OpenTestsSection items={openTests(p.data)} nowMs={nowMs} onOpen={open} />;
  }
  const last = lastResult(p.data);
  return last ? (
    <LastResultSection item={last} onOpen={open} onAll={() => void navigate({ to: '/tests' })} />
  ) : null;
}
