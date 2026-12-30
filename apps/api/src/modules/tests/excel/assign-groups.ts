import type { ImportPreviewResponse } from '@lg/contracts';
import { type Covered, coverGroups, type GroupRef } from './group-cover.js';

export interface Audience {
  /** Oʻquvchi → guruhlari (test kuni yoki bugun). */
  groupsOf: ReadonlyMap<string, readonly GroupRef[]>;
  /** Testda bor (yoki tanlangan) guruhlar. */
  base: readonly string[];
  /** Test hozir ham shu oʻquvchiga berilganmi. */
  inTest: (studentId: string) => boolean;
}

export interface Assigned {
  preview: ImportPreviewResponse;
  groupIds: string[];
  /** `count` — aniq qatorlar soni; koʻpidan boshlab. */
  groups: { id: string; name: string; count: number }[];
}

export const cover = (ids: readonly string[], a: Pick<Audience, 'groupsOf' | 'base'>): Covered =>
  coverGroups(
    ids.map((id) => ({ id, groups: a.groupsOf.get(id) ?? [] })),
    a.base,
  );

/**
 * Har qatorga natija tushadigan guruh yoziladi. Testga guruh qoʻshadigani faqat aniq qatorlar; taklif va tanlov
 * qatorlari saqlanganda tasdiqlangani boʻyicha qoʻshadi.
 */
export function assignGroups(p: ImportPreviewResponse, a: Audience): Assigned {
  const sure = cover(
    p.matched.map((m) => m.studentId),
    a,
  );
  const label = (id: string) => {
    const group = cover([id], { groupsOf: a.groupsOf, base: sure.groupIds }).of.get(id);
    return {
      ...(group ? { groupName: group.name } : {}),
      ...(a.inTest(id) ? {} : { addToTest: true }),
    };
  };
  const preview: ImportPreviewResponse = {
    ...p,
    matched: p.matched.map((m) => ({ ...m, ...label(m.studentId) })),
    suggested: p.suggested.map((s) => ({ ...s, ...label(s.suggestedStudentId) })),
    unmatched: p.unmatched.map((u) =>
      u.candidates
        ? { ...u, candidates: u.candidates.map((c) => ({ ...c, ...label(c.studentId) })) }
        : u,
    ),
  };
  return { preview, groupIds: sure.groupIds, groups: countGroups(p, a, sure) };
}

function countGroups(p: ImportPreviewResponse, a: Audience, sure: Covered): Assigned['groups'] {
  const names = new Map([...a.groupsOf.values()].flat().map((g) => [g.id, g.name]));
  const count = new Map<string, number>(sure.groupIds.map((id) => [id, 0]));
  for (const m of p.matched) {
    const group = sure.of.get(m.studentId);
    if (group) count.set(group.id, (count.get(group.id) ?? 0) + 1);
  }
  return [...count]
    .map(([id, n]) => ({ id, name: names.get(id) ?? '', count: n }))
    .sort((x, y) => y.count - x.count || x.name.localeCompare(y.name));
}
