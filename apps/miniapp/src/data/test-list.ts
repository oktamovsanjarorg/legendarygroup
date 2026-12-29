import type { TeacherTestItem } from '@lg/contracts';
import { barTone, type IconTone } from '@lg/ui-tg';

export interface TestSections {
  running: TeacherTestItem[];
  scheduled: TeacherTestItem[];
  /** Qogʻoz test: birorta ham ball yozilmagan. */
  noScores: TeacherTestItem[];
  /** Yuborilmagan onlayn test yoki balli yozilib, natijasi hali yuborilmagan qogʻoz test. */
  unsent: TeacherTestItem[];
  finished: TeacherTestItem[];
}

const closing = (x: TeacherTestItem) => (x.closesAt ? Date.parse(x.closesAt) : Infinity);
const soonest = (a: TeacherTestItem, b: TeacherTestItem) =>
  closing(a) === closing(b) ? 0 : closing(a) - closing(b);

const isUnscored = (x: TeacherTestItem) => x.mode === 'offline' && x.submitted === 0;

/** «Testlar» boʻlimlari; ochiq testlardan eng oldin tugaydigani birinchi. */
export function testSections(tests: readonly TeacherTestItem[]): TestSections {
  const by = (state: TeacherTestItem['state']) => tests.filter((x) => x.state === state);
  const drafts = by('draft');
  return {
    running: by('open').sort(soonest),
    scheduled: by('scheduled'),
    noScores: drafts.filter(isUnscored),
    unsent: drafts.filter((x) => !isUnscored(x)),
    finished: by('closed'),
  };
}

export type TestGroup = TeacherTestItem['groups'][number];

/** Roʻyxatdagi testlar berilgan guruhlar, nomi boʻyicha. */
export function groupsOf(tests: readonly TeacherTestItem[]): TestGroup[] {
  const all = new Map(tests.flatMap((x) => x.groups).map((g) => [g.id, g]));
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name, 'uz'));
}

/** Har guruh testi oʻz rangida; guruhsiz (tanlangan oʻquvchilarga) — kulrang. */
export function testTones(tests: readonly TeacherTestItem[]): (x: TeacherTestItem) => IconTone {
  const order = groupsOf(tests).map((g) => g.id);
  return (x) => {
    const first = x.groups[0];
    return first ? barTone(order.indexOf(first.id)) : 'slate';
  };
}
