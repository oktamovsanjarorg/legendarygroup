import type { ExcelImportKind, ExcelImportNote } from '@lg/contracts';
import { latinText, nameKey } from '@lg/domain';
import type { DirectoryStudent } from '../import-students.repository.js';
import { parseExamDate } from '../score-file/index.js';
import type { ScoreFile } from '../score-file/index.js';

export interface GroupVote {
  id: string;
  name: string;
  count: number;
}

export type CodedStudent = DirectoryStudent & { codes: number[] };

/** Fayldagi har bir oʻquvchi oʻz guruhiga «ovoz» beradi: ism boʻyicha, ism yozilmagan boʻlsa — kod boʻyicha. */
export function voteGroups(
  rows: readonly { name: string; code: number | null }[],
  students: readonly CodedStudent[],
): GroupVote[] {
  const byName = new Map<string, CodedStudent[]>();
  const byCode = new Map<number, CodedStudent[]>();
  for (const s of students) {
    const { name } = nameKey(s.fullName);
    byName.set(name, [...(byName.get(name) ?? []), s]);
    for (const c of s.codes) byCode.set(c, [...(byCode.get(c) ?? []), s]);
  }
  const votes = new Map<string, GroupVote>();
  for (const r of rows) {
    const found = r.name ? byName.get(nameKey(r.name).name) : byCode.get(r.code ?? -1);
    const groups = new Map((found ?? []).flatMap((s) => s.groups.map((g) => [g.id, g.name])));
    for (const [id, name] of groups) {
      const vote = votes.get(id) ?? { id, name, count: 0 };
      vote.count++;
      votes.set(id, vote);
    }
  }
  return [...votes.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Koʻpchilik bitta guruhda boʻlsa — oʻsha; taxminan teng boʻlinsa — boʻsh (xodimdan soʻraladi). */
export function majority(votes: readonly GroupVote[]): string[] {
  const [top, second] = votes;
  if (!top) return [];
  return !second || second.count * 2 < top.count ? [top.id] : [];
}

const DATE_WORD = /\d{1,2}[\s\-–.]*[a-zа-яʻʼ'‘’`]{3,}|\d{1,2}[./-]\d{1,2}[./-]\d{4}/giu;

/** Nom ichidagi sana: «Kimyo 21-dekabr»; kelajakdagi kun — oʻtgan yilniki (natija oldindan boʻlmaydi). */
export function dateIn(text: string, today: string): string | null {
  for (const [part] of text.matchAll(DATE_WORD)) {
    const found = parseExamDate(part, today);
    if (!found) continue;
    if (found <= today) return found;
    const last = `${Number(found.slice(0, 4)) - 1}${found.slice(4)}`;
    return /\d{4}/.test(part) ? null : last;
  }
  return null;
}

const TITLE_MAX = 120;

/** «Reports», «Book1», «natija (2)» — test nomi emas. */
const DULL = /^(reports?|book|kitob|natija\w*|export|document|jadval|list|varaq|sheet)( ?\d+)*$/;

/** Test nomi va sanasi: «Exam» ustuni → fayl nomi → sarlavha → «Test». */
export function nameOf(
  file: Pick<ScoreFile, 'exam' | 'heading'>,
  fileName: string,
  today: string,
): { title: string; date: string } {
  const base = fileName
    .replace(/\.[a-z]{3,4}$/i, '')
    .replace(/[_\s]+/g, ' ')
    .replace(/\s*\(\d+\)$/, '')
    .trim();
  const options = [file.exam, base, file.heading].flatMap((t) => (t?.trim() ? [t.trim()] : []));
  const title = options.find((t) => /\p{L}{2}/u.test(t) && !DULL.test(latinText(t)));
  const date = options.map((t) => dateIn(t, today)).find((d) => d !== null);
  return { title: (title ?? 'Test').slice(0, TITLE_MAX), date: date ?? today };
}

const COMMON_MAX = [100, 189] as const;

/** Eng yuqori ball: savollardan → sarlavhadan → taxmin (100 yoki 189, undan oshsa — fayldagi eng kattasi). */
export function maxScoreFor(file: ScoreFile, chosen?: number): { value: number; guessed: boolean } {
  if (file.questions)
    return { value: file.questions.points.reduce((a, p) => a + p, 0) / 1000, guessed: false };
  if (chosen) return { value: chosen, guessed: false };
  if (file.maxScore) return { value: file.maxScore, guessed: false };
  const top = Math.max(0, ...file.rows.map((r) => r.score.num ?? 0));
  return { value: COMMON_MAX.find((m) => top <= m) ?? Math.ceil(top), guessed: true };
}

export const kindOfFile = (file: ScoreFile): ExcelImportKind => file.questions?.kind ?? 'scores';

export function notesOf(
  file: ScoreFile,
  o: { guessed: boolean; updates: boolean; adds: boolean },
): ExcelImportNote[] {
  const unknown = file.questions?.variants === 'unknown';
  return [
    ...(unknown ? (['VARIANTS_UNKNOWN'] as const) : []),
    ...(file.variantKeyMissing ? (['VARIANT_KEYS'] as const) : []),
    ...(file.totalMismatch > 0 ? (['TOTAL_MISMATCH'] as const) : []),
    ...(o.guessed ? (['MAX_GUESSED'] as const) : []),
    ...(o.updates ? (['UPDATES_TEST'] as const) : []),
    ...(o.adds ? (['ADDS_TO_TEST'] as const) : []),
  ];
}
