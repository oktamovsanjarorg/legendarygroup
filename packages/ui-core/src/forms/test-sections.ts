/** T-302: test bo'limlari formasi — Mini App (MT-07a) va web (W-19) bir xil qoida bilan. */

/** `TestSectionSchema` (@lg/contracts) bilan bir xil shakl — ui-core contracts'ga bog'lanmaydi. */
export interface TestSectionValue {
  name: string;
  maxScore: number;
}

/** Formadagi bo'lim qatori (matn holida — foydalanuvchi yozayotgan paytda). */
export interface SectionDraft {
  key: number;
  name: string;
  max: string;
}

export interface SectionIssues {
  name: boolean;
  max: boolean;
}

/** `TestSectionSchema`: nom 1–50, ball musbat butun; LG'da bo'lim nomi kalit — takror bo'lmaydi. */
export function sectionIssues(rows: readonly SectionDraft[], maxTotal: number): SectionIssues[] {
  const names = rows.map((r) => r.name.trim().toLocaleLowerCase('uz'));
  return rows.map((r, i) => {
    const name = names[i] ?? '';
    const max = Number(r.max);
    return {
      name: name.length === 0 || name.length > 50 || names.indexOf(name) !== i,
      max: !/^\d+$/.test(r.max) || max < 1 || max > maxTotal,
    };
  });
}

/** Hammasi to'g'ri bo'lsa — bo'limlar, aks holda `null`. Bo'sh ro'yxat — bo'limsiz test. */
export function parseSections(
  rows: readonly SectionDraft[],
  maxTotal: number,
): TestSectionValue[] | null {
  const issues = sectionIssues(rows, maxTotal);
  if (issues.some((x) => x.name || x.max)) return null;
  return rows.map((r) => ({ name: r.name.trim(), maxScore: Number(r.max) }));
}

export const sectionsTotal = (sections: readonly TestSectionValue[]): number =>
  sections.reduce((sum, s) => sum + s.maxScore, 0);
