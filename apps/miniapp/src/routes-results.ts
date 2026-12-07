import { createRoute } from '@tanstack/react-router';
import {
  ResultsAttentionPage,
  ResultsJournalPage,
  ResultsOverviewPage,
  ResultsStudentPage,
  ResultsTestPage,
} from './pages/results.js';
import { root } from './route-root.js';

const route = <P extends string>(path: P, component: () => React.JSX.Element) =>
  createRoute({ getParentRoute: () => root, path, component });

/**
 * «Natijalar» (T-214): Director, Admin va Ustoz; o'quvchi hisobotiga ota-ona ham (farzandi).
 * Ruxsat serverda — ekran faqat 403/404 ni ko'rsatadi (QueryView).
 */
export const resultsRoutes = [
  route('/results/overview', ResultsOverviewPage),
  // Xodim menyusidagi yo'l (MS-06 bandlari `/staff/` ostida).
  route('/staff/results', ResultsOverviewPage),
  route('/results/attention', ResultsAttentionPage),
  route('/results/journal/$groupId', ResultsJournalPage),
  route('/results/student/$studentId', ResultsStudentPage),
  // AI yordamchi tugmasi (o'quvchi ekranlari `/staff/student/$id/...`).
  route('/staff/student/$id/results', ResultsStudentPage),
  route('/results/test/$testId', ResultsTestPage),
] as const;
