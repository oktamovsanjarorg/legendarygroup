import type { MyOnlineTestItem, StudentProgressResponse } from '@lg/contracts';

/** Qogʻoz test: natijasi bor, savollari ilovada yoʻq — ochilmaydi. */
export interface PaperTest {
  testId: string;
  title: string;
  date: string;
  percent: number;
}

export type DoneTest =
  { online: MyOnlineTestItem; date: string } | { paper: PaperTest; date: string };

export interface StudentTests {
  /** Avval ishlanmaganlari, keyin eng oldin yopiladigani. */
  open: MyOnlineTestItem[];
  scheduled: MyOnlineTestItem[];
  /** Tugaganlari — yangisidan eskisiga. */
  done: DoneTest[];
}

const handedIn = (i: MyOnlineTestItem) => i.attempt !== null && i.attempt.status !== 'started';
const closing = (i: MyOnlineTestItem) => (i.closesAt ? Date.parse(i.closesAt) : Number.MAX_VALUE);

/** M-STU-06 (T-564): onlayn testlar va ustoz balli yozgan qogʻoz testlar bitta roʻyxatda. */
export function studentTests(
  online: readonly MyOnlineTestItem[],
  results: StudentProgressResponse['testResults'] = [],
): StudentTests {
  const known = new Set(online.map((i) => i.testId));
  const paper = results
    .filter((r) => !known.has(r.testId))
    .map(({ testId, title, date, percent }) => ({
      paper: { testId, title, date, percent },
      date: date.slice(0, 10),
    }));
  const closed = online
    .filter((i) => i.state === 'closed')
    .map((i) => ({ online: i, date: i.date.slice(0, 10) }));
  return {
    open: online
      .filter((i) => i.state === 'open')
      .sort((a, b) => Number(handedIn(a)) - Number(handedIn(b)) || closing(a) - closing(b)),
    scheduled: online.filter((i) => i.state === 'scheduled'),
    done: [...closed, ...paper].sort((a, b) => b.date.localeCompare(a.date)),
  };
}
