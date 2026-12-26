import type { RawGroupData } from '@lg/domain';

export interface IndividualTest {
  id: string;
  title: string;
  date: string;
  maxScore: number;
  score: number | null;
}

type RawTests = RawGroupData['tests'];

/**
 * T-535: oʻquvchi hisobotida har test bir marta. Bir nechta guruhiga berilgan test — natijasi bor (boʻlmasa birinchi)
 * guruhida; alohida berilgani — test kuni aʼzo boʻlgan (boʻlmasa birinchi) guruhida, faqat oʻz natijasi bilan.
 */
export function ownTests(
  raws: readonly RawGroupData[],
  individual: readonly IndividualTest[],
  studentId: string,
): RawGroupData[] {
  const owner = new Map<string, number>();
  const hasScore = (tests: RawTests[number]) =>
    tests.results.some((r) => r.studentId === studentId);
  raws.forEach((r, i) =>
    r.tests.filter(hasScore).forEach((t) => owner.has(t.id) || owner.set(t.id, i)),
  );
  raws.forEach((r, i) => r.tests.forEach((t) => owner.has(t.id) || owner.set(t.id, i)));
  const extra = individual
    .filter((t) => !owner.has(t.id))
    .map((t) => ({ test: t, at: Math.max(0, groupOn(raws, studentId, t.date)) }));
  return raws.map((r, i) => ({
    ...r,
    tests: [
      ...r.tests.filter((t) => owner.get(t.id) === i),
      ...extra.filter((e) => e.at === i).map((e) => rawOf(e.test, studentId)),
    ].sort((a, b) => a.date.localeCompare(b.date)),
  }));
}

const groupOn = (raws: readonly RawGroupData[], studentId: string, date: string): number =>
  raws.findIndex((r) =>
    r.enrollments.some(
      (e) => e.studentId === studentId && e.start <= date && (e.end === null || e.end >= date),
    ),
  );

const rawOf = ({ score, ...t }: IndividualTest, studentId: string): RawTests[number] => ({
  ...t,
  results: score === null ? [] : [{ studentId, score }],
});
