import type {
  BotExcelButton,
  ExcelImportView,
  ImportPreviewResponse,
  TestResultsResponse,
} from '@lg/contracts';
import { formatYmd, scoreText, testExcelMessages as t } from '@lg/i18n';
import type { PaperReport } from '../tests/index.js';

/** Telegram xabari 4096 belgigacha; HTML teglari uchun zaxira bilan. */
const PART = 3500;
/** Botda shuncha qator: qolgani — faylda. */
const MAX_ROWS = 120;
const NAMES = 5;

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Qiymatlar ekranlanadi: fayldagi ism yoki nom HTML boʻlib ketmasin. */
export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (all, key: string) =>
    key in values ? esc(String(values[key])) : all,
  );

function people(template: string, names: readonly string[]): string[] {
  if (names.length === 0) return [];
  const rest = names.length - NAMES;
  const shown = rest > 1 ? names.slice(0, NAMES) : names;
  const list = [...shown, ...(rest > 1 ? [t.more.replace('{n}', String(rest))] : [])].join(', ');
  return [fill(template, { n: names.length, names: list })];
}

/** Yozilmaydigan qatorlar sababi boʻyicha: aniqlanmadi, boshqa ustozniki, arxivda, natijasi yoʻq. */
export function leftovers(p: ImportPreviewResponse) {
  const by = (reasons: string[]) =>
    p.unmatched.filter((u) => reasons.includes(u.reason)).map((u) => u.rawIdentifier);
  const special = ['OTHER_TEACHER', 'ARCHIVED', 'NO_SCORE'];
  return {
    unknown: [
      ...p.suggested.map((s) => s.rawIdentifier),
      ...p.unmatched.filter((u) => !special.includes(u.reason)).map((u) => u.rawIdentifier),
    ],
    foreign: by(['OTHER_TEACHER']),
    archived: by(['ARCHIVED']),
    noScore: by(['NO_SCORE']),
  };
}

/** Oʻzi topilgan, lekin farqi bor: sababi boʻyicha alohida qator, qavsda fayldagi yozuv. */
function differing(matched: ImportPreviewResponse['matched']): string[] {
  const by = (why: 'name' | 'code') =>
    matched.flatMap((m) => {
      if (m.check?.why !== why) return [];
      const written = String(why === 'name' ? m.check.rawIdentifier : m.check.code);
      return [
        t.inFile.replace(/\{(name|written)\}/g, (_, key: string) =>
          key === 'name' ? m.studentName : written,
        ),
      ];
    });
  return [...people(t.nameDiffers, by('name')), ...people(t.codeDiffers, by('code'))];
}

/** Sarlavhada koʻpi bilan shuncha guruh; qolgani — bitta «yana N guruh». */
const GROUPS = 3;

function heading(v: ExcelImportView): string[] {
  const groups = v.groups.filter((g) => g.count > 0);
  const n = v.preview.matched.length;
  if (groups.length < 2) {
    const names = (groups.length ? groups : v.groups).map((g) => g.name).join(', ');
    return [fill(t.found, { group: names, n })];
  }
  const shown = groups.length > GROUPS + 1 ? groups.slice(0, GROUPS) : groups;
  const rest = groups.slice(shown.length);
  const parts = shown.map((g) => fill(t.groupPart, { group: g.name, n: g.count }));
  if (rest.length > 0)
    parts.push(
      fill(t.moreGroups, { n: rest.length, count: rest.reduce((a, g) => a + g.count, 0) }),
    );
  return [`📊 ${parts.join(' · ')}`, fill(t.total, { n })];
}

/** Saqlashdan oldingi bitta qisqa xabar. */
export function summaryText(v: ExcelImportView): string {
  const left = leftovers(v.preview);
  const about = [
    fill(t.test, { title: v.title, date: formatYmd(v.date) }),
    ...(v.questionCount ? [fill(t.questions, { n: v.questionCount })] : []),
  ].join(' · ');
  const scores =
    v.average === null ? [] : [fill(t.scores, { avg: v.average, best: v.best ?? v.average })];
  return [
    ...heading(v),
    about,
    ...scores,
    ...differing(v.preview.matched),
    ...people(t.unknown, left.unknown),
    ...people(t.foreign, left.foreign),
    ...people(t.archived, left.archived),
    ...people(t.noScore, left.noScore),
    ...(left.unknown.length > 0 ? [t.confirmLater] : []),
    ...v.notes.map(
      (n) =>
        `${n === 'UPDATES_TEST' || n === 'ADDS_TO_TEST' ? '♻️' : 'ℹ️'} ${fill(t.notes[n], { max: scoreText(v.maxScore) })}`,
    ),
  ].join('\n');
}

type Row = TestResultsResponse['rows'][number];

function rowText(r: Row, i: number, test: TestResultsResponse['test']): string {
  const score = test.questionCount
    ? `${r.correct ?? 0}/${test.questionCount}`
    : `${scoreText(r.score)}/${scoreText(test.maxScore)}`;
  const rasch =
    r.rasch === undefined ? '' : `, <b>${scoreText(r.rasch)}</b> (${r.level ?? t.noLevel})`;
  return `${i + 1}. ${esc(r.fullName)}: ${score}, ${Math.round(r.pct)}%${rasch}`;
}

function raschNotes(report: PaperReport | null): string[] {
  if (!report) return [t.raschScores];
  const { rasch } = report;
  if (rasch.state === 'no_subject') return [t.raschSubject];
  if (rasch.state === 'not_applicable') return [t.raschOff];
  return [
    ...(rasch.preliminary ? [fill(t.preliminary, { n: rasch.calibrateAt })] : []),
    ...(rasch.testPartOnly ? [t.testPart] : []),
  ];
}

const legend = (test: TestResultsResponse['test']): string => {
  if (!test.questionCount) return t.legendScores;
  return test.rasch ? t.legend : t.legendNoRasch;
};

/** «✅ Saqlandi» va natija jadvali; uzun boʻlsa bir necha xabar. */
export function savedTexts(
  r: TestResultsResponse,
  report: PaperReport | null,
  waiting: number,
): string[] {
  const rows = r.rows.slice(0, MAX_ROWS).map((row, i) => rowText(row, i, r.test));
  const hidden = r.rows.length - rows.length;
  const hard = report?.hardest.map((h) => `${h.q} (${Math.round(h.percent)}%)`).join(', ');
  const { title, date } = r.test;
  return split([
    t.saved,
    fill(t.savedTest, { title, date: formatYmd(date), n: r.rows.length }),
    '',
    legend(r.test),
    ...rows,
    ...(hidden > 0 ? [fill(t.restInFile, { n: hidden })] : []),
    '',
    ...(hard ? [fill(t.hardest, { list: hard })] : []),
    ...raschNotes(report),
    ...(waiting > 0 ? [fill(t.left, { n: waiting })] : []),
    t.notSent,
  ]);
}

function split(lines: readonly string[]): string[] {
  const parts: string[] = [];
  let now = '';
  for (const line of lines) {
    if (now && now.length + line.length + 1 > PART) {
      parts.push(now.trim());
      now = '';
    }
    now += `${line}\n`;
  }
  return [...parts, now.trim()].filter(Boolean);
}

export const callback = (action: string, id: string, arg?: string | number): string =>
  ['xl', action, id, ...(arg === undefined ? [] : [arg])].join(':');

const BUTTON = 40;
export const short = (s: string): string => (s.length > BUTTON ? `${s.slice(0, BUTTON - 1)}…` : s);

/** Saqlashdan oldingi tugmalar; `url` — ilovadagi shu fayl sahifasi. */
export function summaryButtons(v: ExcelImportView, url: string): BotExcelButton[][] {
  const b = t.buttons;
  const save = { text: b.save, data: callback('save', v.id) };
  const date = { text: b.date, data: callback('ask', v.id, 'date') };
  const max = { text: b.max, data: callback('ask', v.id, 'max') };
  return [
    ...(v.preview.matched.length > 0 ? [[save]] : []),
    [{ text: b.app, url }, date],
    ...(v.notes.includes('MAX_GUESSED') ? [[max]] : []),
    [{ text: b.cancel, data: callback('cancel', v.id) }],
  ];
}
