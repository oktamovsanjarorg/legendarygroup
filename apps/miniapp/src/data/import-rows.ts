import {
  type ExcelImportConfirmRequest,
  type ImportPreviewResponse,
  type MatchedStudentImportRow,
  parseScoreText,
  type SuggestedStudentImportRow,
  type UnmatchedStudentImportRow,
} from '@lg/contracts';
import { importProblemText, miniappMessages as t } from '@lg/i18n';
import type { Decision, ImportRow } from '../screens/teacher/import-review.js';

const x = t.testImport;

/** «5-qator»; bir nechta varaq birga oʻqilgan boʻlsa — «2-guruh, 5-qator». */
const placeText = (u: UnmatchedStudentImportRow): string => {
  const row = x.row.replace('{n}', String(u.sheetRow ?? u.rowNumber));
  return u.sheet ? `${u.sheet}, ${row}` : row;
};

function whyText(why: 'name' | 'code' | 'group', group?: string): string {
  if (why === 'code') return x.whyCode;
  if (why === 'name') return x.whyName;
  return group ? x.whyGroup.replace('{group}', group) : x.whyDay;
}

/** Fayldagi yozuv: ism va (boʻlsa) kod. */
const rawText = (raw: string, code: number | null | undefined): string =>
  code === null || code === undefined || raw === String(code) ? raw : `${raw}, ${code}`;

interface Question {
  rowNumber: number;
  name: string;
  raw: string;
  why: 'name' | 'code' | 'group';
  group: string | undefined;
  score: number;
}

const question = (q: Question, decision: Decision | undefined): ImportRow => ({
  row: q.rowNumber,
  kind: 'fuzzy',
  name: q.name,
  raw: q.raw,
  why: whyText(q.why, q.group),
  group: q.why === 'group' ? q.group : undefined,
  score: q.score,
  decision: decision === 'ask' ? undefined : decision,
});

/** Eslab qolingan qator ustoz bosmaguncha tayyor; bosilsa — yana savol. */
function fromMatched(m: MatchedStudentImportRow, decision: Decision | undefined): ImportRow {
  const r = m.remembered;
  if (!r || decision === undefined)
    return {
      row: m.rowNumber,
      kind: 'matched',
      name: m.studentName,
      score: m.score,
      group: r?.groupName,
      remembered: r !== undefined,
    };
  const q = { rowNumber: m.rowNumber, name: m.studentName, score: m.score };
  const raw = rawText(r.rawIdentifier, r.file.code);
  return question({ ...q, raw, why: r.why, group: r.groupName }, decision);
}

const fromSuggested = (s: SuggestedStudentImportRow, decision: Decision | undefined) =>
  question(
    {
      rowNumber: s.rowNumber,
      name: s.suggestedStudentName,
      raw: rawText(s.rawIdentifier, s.file?.code),
      why: s.why ?? 'name',
      group: s.groupName,
      score: s.score,
    },
    decision,
  );

function fromUnmatched(u: UnmatchedStudentImportRow): ImportRow {
  const at = { row: u.rowNumber, name: u.rawIdentifier, place: placeText(u) };
  if (u.reason === 'INVALID_SCORE') return { ...at, kind: 'bad_score', value: u.value ?? '—' };
  const score = parseScoreText(u.value ?? '');
  const why = importProblemText(u);
  return { ...at, kind: 'not_found', why, score, archived: u.reason === 'ARCHIVED' };
}

/** BR-35: API javobini MT-08 koʻrib chiqish qatorlariga oʻtkazish. */
export function toImportRows(
  p: ImportPreviewResponse,
  decisions?: ReadonlyMap<number, Decision>,
): ImportRow[] {
  return [
    ...p.matched.map((m) => fromMatched(m, decisions?.get(m.rowNumber))),
    ...p.suggested.map((s) => fromSuggested(s, decisions?.get(s.rowNumber))),
    ...p.unmatched.map(fromUnmatched),
  ].sort((a, b) => a.row - b.row);
}

/** Yoziladigan qator: mos kelgan yoki ustoz «Ha» degan. */
function toResult(m: MatchedStudentImportRow, decision: Decision | undefined) {
  const base = { studentId: m.studentId, score: m.score, sectionScores: m.sectionScores };
  const add = m.addToTest ? { addToTest: true } : {};
  if (!m.remembered || decision === undefined) return [{ ...base, ...add }];
  return decision === 'accept' ? [{ ...base, ...add, remember: m.remembered.file }] : [];
}

/** Tasdiqlash: mos kelganlar + «Ha, shu bola» deyilganlar (ular eslab qolinadi). */
export function confirmImportBody(
  p: ImportPreviewResponse,
  decisions: ReadonlyMap<number, Decision>,
): ExcelImportConfirmRequest {
  const results = [
    ...p.matched.flatMap((m) => toResult(m, decisions.get(m.rowNumber))),
    ...p.suggested
      .filter((s) => decisions.get(s.rowNumber) === 'accept')
      .map((s) => ({
        studentId: s.suggestedStudentId,
        score: s.score,
        sectionScores: s.sectionScores,
        ...(s.why === 'group' ? { addToTest: true } : {}),
        ...(s.file ? { remember: s.file } : {}),
      })),
  ];
  return { results };
}

/** «Bu bola emas» deb ochilgan eslab qolingan qatorning yozuvlari — serverdan oʻchiriladi. */
export const rememberedIds = (p: ImportPreviewResponse, row: number): string[] =>
  p.matched.find((m) => m.rowNumber === row)?.remembered?.ids ?? [];
