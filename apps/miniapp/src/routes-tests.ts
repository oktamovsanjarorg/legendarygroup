import { createRoute } from '@tanstack/react-router';
import type { TestStep } from './pages/new-test-editor.js';
import { family, teacher } from './role-bundles.js';
import { root } from './route-root.js';
import { TestAttemptRoute, TestsRoute } from './routes-tests-role.js';

const route = <P extends string>(path: P, component: () => React.JSX.Element) =>
  createRoute({ getParentRoute: () => root, path, component });

const STEPS: readonly unknown[] = ['whom', 'students'] satisfies TestStep[];

/** «Kimga» — sahifa bosqichi (`?step=`); `?group=` — guruh ichidan ochilgan «Yangi test». */
const testSearch = (s: Record<string, unknown>): { step?: TestStep; group?: string } => ({
  ...(STEPS.includes(s['step']) ? { step: s['step'] as TestStep } : {}),
  ...(typeof s['group'] === 'string' ? { group: s['group'] } : {}),
});

/**
 * T-535: `/tests` rolga qarab — oʻquvchida ishlash roʻyxati (M-STU-06/07/08, T-275), ustoz va xodimda
 * «Testlar» boʻlimi. Ruxsat serverda.
 */
export const testRoutes = [
  route('/tests', TestsRoute),
  createRoute({
    getParentRoute: () => root,
    path: '/tests/new',
    validateSearch: testSearch,
    component: teacher('TeacherNewTestPage'),
  }),
  createRoute({
    getParentRoute: () => root,
    path: '/tests/$testId',
    validateSearch: testSearch,
    component: TestAttemptRoute,
  }),
  // T-584: Excel fayldagi natijalar — botdan (`imp_<id>`) yoki «Excel fayldan yuklash»dan
  route('/tests/import/$importId', teacher('TeacherExcelImportPage')),
  route('/tests/$testId/result', family('StudentTestResultPage')),
  route('/tests/$testId/key', teacher('TeacherOnlineKeyPage')),
  route('/tests/$testId/paper', teacher('TeacherPaperAnswersPage')),
] as const;
