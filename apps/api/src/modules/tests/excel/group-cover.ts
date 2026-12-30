export interface GroupRef {
  id: string;
  name: string;
}

export interface Covered {
  /** Testga beriladigan guruhlar: avvalgilari va qoʻshilganlari. */
  groupIds: string[];
  /** Oʻquvchi → natijasi tushadigan guruh (guruhsizlar yoʻq). */
  of: Map<string, GroupRef>;
}

/**
 * Har oʻquvchi oʻz guruhiga. Ikki guruhda oʻqiydigani uchun ortiqcha guruh qoʻshilmaydi: avval testda bor guruh,
 * keyin eng koʻp oʻquvchini qamraydigani tanlanadi.
 */
export function coverGroups(
  students: readonly { id: string; groups: readonly GroupRef[] }[],
  base: readonly string[] = [],
): Covered {
  const size = new Map<string, number>();
  for (const s of students) for (const g of s.groups) size.set(g.id, (size.get(g.id) ?? 0) + 1);
  const rank = (a: GroupRef, b: GroupRef) =>
    (size.get(b.id) ?? 0) - (size.get(a.id) ?? 0) || a.name.localeCompare(b.name);
  const chosen = [...new Set(base)];
  const of = new Map<string, GroupRef>();
  const take = () => {
    for (const s of students) {
      const own = [...s.groups].sort(rank).find((g) => chosen.includes(g.id));
      if (own && !of.has(s.id)) of.set(s.id, own);
    }
  };
  take();
  for (;;) {
    const left = students.filter((s) => !of.has(s.id));
    const waiting = new Map<string, { group: GroupRef; n: number }>();
    for (const g of left.flatMap((s) => s.groups)) {
      const at = waiting.get(g.id) ?? { group: g, n: 0 };
      waiting.set(g.id, { ...at, n: at.n + 1 });
    }
    const [next] = [...waiting.values()].sort((a, b) => b.n - a.n || rank(a.group, b.group));
    if (!next) return { groupIds: chosen, of };
    chosen.push(next.group.id);
    take();
  }
}
