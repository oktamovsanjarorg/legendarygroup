import { TEACHER_CODE_MAX } from '@lg/contracts';

export interface CodeRow {
  studentId: string;
  code: number | null;
}

/**
 * Taklif qayerdan boshlanadi (T-554). Ustozlar kodni guruh boʻyicha yuzlikka ajratadi
 * (bir guruh 104–178, boshqasi 201–262): guruhning eng koʻp ishlatilgan yuzligidagi eng kichik
 * kod. Guruhda kod yoʻq — ustozning eng kichik kodi; ustozda umuman yoʻq — 1.
 */
function startCode(rows: readonly CodeRow[], taken: ReadonlySet<number>): number {
  const own = rows.flatMap((r) => (r.code === null ? [] : [r.code]));
  if (own.length === 0) return taken.size > 0 ? Math.min(...taken) : 1;
  const blocks = new Map<number, number[]>();
  for (const code of own) {
    const key = Math.floor(code / 100);
    blocks.set(key, [...(blocks.get(key) ?? []), code]);
  }
  const [main = own] = [...blocks.values()].sort(
    (a, b) => b.length - a.length || Math.min(...a) - Math.min(...b),
  );
  return Math.min(...main);
}

/**
 * Kodi yoʻq oʻquvchilarga taklif (T-128): ustozda band boʻlmagan kodlar, roʻyxat tartibida,
 * guruh yuzligidan boshlab; 999 dan keyin — boshidan. Boʻsh kod qolmasa — `null`.
 * `rows` — guruh oʻquvchilari (kodi borlari ham), `taken` — ustozdagi hamma band kod.
 */
export function suggestCodes(
  rows: readonly CodeRow[],
  taken: ReadonlySet<number>,
): Map<string, number | null> {
  const start = startCode(rows, taken);
  const free: number[] = [];
  const missing = rows.filter((r) => r.code === null);
  for (let i = 0; i < TEACHER_CODE_MAX && free.length < missing.length; i += 1) {
    const code = ((start - 1 + i) % TEACHER_CODE_MAX) + 1;
    if (!taken.has(code)) free.push(code);
  }
  return new Map(missing.map((r, i) => [r.studentId, free[i] ?? null]));
}
