import type { StudentProgressResponse } from '@lg/contracts';
import type { ChildResults } from '../screens/guardian/results.js';
import { childCharts } from './child-charts.js';

/** `GET /grades/history` (ota-ona: faqat ota-onaga ko'rinadigan izohlar — server filtri). */
export interface GuardianGradesHistory {
  grades: { id: string; date: string; kind: 'homework' | 'activity'; value: number }[];
  comments: { id: string; text: string; createdAt: string; createdByName: string }[];
}

/** Reyting/oʻrin ota-onaga koʻrsatilmaydi (mijoz talabi, Q-42) — shu yerda tashlab ketiladi. */
export function childResults(input: {
  history: GuardianGradesHistory;
  progress: StudentProgressResponse | null;
}): ChildResults {
  const { history, progress } = input;
  return {
    comments: history.comments.map((c) => ({
      id: c.id,
      date: new Date(c.createdAt),
      text: c.text,
      teacher: c.createdByName,
    })),
    tests:
      progress && progress.testResults.length > 0
        ? Math.round(progress.averageTestScorePercent)
        : null,
    charts: childCharts(progress, history.grades),
    groupId: progress?.groupId,
  };
}
