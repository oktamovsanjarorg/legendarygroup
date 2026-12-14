import { createRoute } from '@tanstack/react-router';
import { family } from './role-bundles.js';
import { root } from './route-root.js';

const route = <P extends string>(path: P, component: () => React.JSX.Element) =>
  createRoute({ getParentRoute: () => root, path, component });

/** T-275 o'quvchining onlayn testlari (M-STU-06/07/08). Ruxsat serverda. */
export const studentTestRoutes = [
  route('/tests', family('StudentOnlineTestsPage')),
  route('/tests/$testId', family('StudentAttemptPage')),
  route('/tests/$testId/result', family('StudentTestResultPage')),
] as const;
