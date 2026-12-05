import type { ImportColumns, TestSection } from '@lg/contracts';

const norm = (s: string) =>
  s
    .toLocaleLowerCase('uz')
    .replace(/[ʻʼ'`’]/g, '')
    .trim();
const find = (headers: readonly string[], test: (h: string) => boolean): number | null => {
  const i = headers.findIndex((h) => test(norm(h)));
  return i < 0 ? null : i + 1;
};

/**
 * Sarlavhadan taxmin (FR-GRD-4): shablon (kod, F.I.Sh, umumiy ball, bo'limlar) yoki o'xshash
 * nomli ustunlar. Topilmasa — shablon tartibi.
 */
export function detectColumns(
  headers: readonly string[],
  sections: readonly TestSection[],
): ImportColumns {
  const code = find(headers, (h) => h.includes('kod') || h === 'id' || h.includes('raqam'));
  const name = find(headers, (h) => h.includes('f.i.sh') || h.includes('ism') || h.includes('fio'));
  const score = find(headers, (h) => h.includes('umumiy') || h.includes('jami'));
  const byName: Record<string, number> = {};
  sections.forEach((sec, i) => {
    byName[sec.name] = find(headers, (h) => h.startsWith(norm(sec.name))) ?? 4 + i;
  });
  if (code === null && name === null)
    return { code: 1, name: 2, score: score ?? 3, sections: byName };
  return { code, name, score: score ?? 3, sections: byName };
}

/**
 * Qo'llanadigan moslashtirish: tanlangan/eslab qolingan bo'lsa — u (yangi bo'limlar sarlavhadan),
 * fayldagi ustunlar sonidan oshsa — sarlavhadan taxmin.
 */
export function resolveColumns(
  headers: readonly string[],
  sections: readonly TestSection[],
  preferred: ImportColumns | null,
): ImportColumns {
  const detected = detectColumns(headers, sections);
  if (!preferred) return detected;
  const merged: ImportColumns = {
    code: preferred.code,
    name: preferred.name,
    score: preferred.score,
    sections: Object.fromEntries(
      sections.map((s) => [s.name, preferred.sections[s.name] ?? detected.sections[s.name] ?? 0]),
    ),
  };
  const used = [merged.code, merged.name, merged.score, ...Object.values(merged.sections)];
  const fits = used.every((c) => c === null || (c >= 1 && c <= Math.max(headers.length, 3)));
  return fits ? merged : detected;
}
