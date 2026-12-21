import type { GroupListItem } from '@lg/contracts';
import { compareUz, normalizeUz, tidyLabel } from '@lg/i18n';
import type { StudentFilters } from './staff-students.js';

type GroupLike = Pick<GroupListItem, 'id' | 'name' | 'subject'> & { course?: { id: string } };

const subjectOf = (g: GroupLike) => tidyLabel(g.subject ?? '');

/** T-524: guruhlardagi «Fan» yorliqlari — toza, takrorsiz (oʻ/o' va harf kattaligi farqsiz), A–Z. */
export function subjectOptions(groups: readonly GroupLike[]): string[] {
  const seen = new Map<string, string>();
  for (const g of groups) {
    const s = subjectOf(g);
    if (s && !seen.has(normalizeUz(s))) seen.set(normalizeUz(s), s);
  }
  return [...seen.values()].sort(compareUz);
}

/**
 * T-524: amaldagi guruhlar — toza nom («Kimyo (2-guruh)»), fan → raqam tartibida (1, 2, … 10).
 * Fan yoki kurs tanlangan boʻlsa — faqat shu fandagilar.
 */
export function groupOptions(
  groups: readonly GroupLike[],
  f: Pick<StudentFilters, 'subject' | 'courseId'>,
): { id: string; name: string }[] {
  const subject = f.subject && normalizeUz(f.subject);
  return groups
    .filter((g) => !subject || normalizeUz(subjectOf(g)) === subject)
    .filter((g) => !f.courseId || g.course?.id === f.courseId)
    .map((g) => ({ id: g.id, name: tidyLabel(g.name) }))
    .sort((a, b) => compareUz(a.name, b.name));
}
