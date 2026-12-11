import { createRoute } from '@tanstack/react-router';
import { results } from './role-bundles.js';
import { root } from './route-root.js';

const route = <P extends string>(path: P, component: () => React.JSX.Element) =>
  createRoute({ getParentRoute: () => root, path, component });

/**
 * «Natijalar» (T-214): Director, Admin va Ustoz; o'quvchi hisobotiga ota-ona ham (farzandi).
 * Ruxsat serverda — ekran faqat 403/404 ni ko'rsatadi (QueryView).
 */
export const resultsRoutes = [
  route('/results/overview', results('ResultsOverviewPage')),
  // Xodim menyusidagi yo'l (MS-06 bandlari `/staff/` ostida).
  route('/staff/results', results('ResultsOverviewPage')),
  route('/results/attention', results('ResultsAttentionPage')),
  route('/results/journal/$groupId', results('ResultsJournalPage')),
  route('/results/student/$studentId', results('ResultsStudentPage')),
  // AI yordamchi tugmasi (o'quvchi ekranlari `/staff/student/$id/...`).
  route('/staff/student/$id/results', results('ResultsStudentPage')),
  route('/results/test/$testId', results('ResultsTestPage')),
] as const;
