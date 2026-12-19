import { LETTERS, normalizeLetter } from './normalize.js';

/**
 * Tayyor testni import qilish (F-07): jadval (Excel/CSV) va oddiy matn (Word'dan olingan qatorlar) → savollar.
 * G'oyalar: skdmath `question-csv.ts` (sarlavha nomlari bo'yicha ustun topish, qator raqamli xatolar) va
 * `question-word.ts` («1.» savol, «A)» variant, «Javob:» qatori); LG uchun qayta yozilgan — kalit va ball bu yerda
 * chiqariladi, baholash dvigateli (`gradeAttempt`) o'zgarmaydi.
 */
export const QUESTION_IMPORT_LIMITS = {
  maxQuestions: 200,
  maxTextLen: 1000,
  maxOptionLen: 300,
  minOptions: 2,
  maxOptions: 6,
  maxSections: 12,
} as const;

const L = QUESTION_IMPORT_LIMITS;

export interface QuestionDraft {
  text: string;
  /** a, b, c… tartibida; bo'sh joysiz. */
  options: string[];
  /** To'g'ri variant harfi (a–f). */
  correct: string;
  /** Millipoint (1 ball = 1000). */
  pointsMilli: number;
}

export interface QuestionParseError {
  /** Jadvalda — qator raqami (sarlavha = 1); matnda — savol raqami. */
  line: number;
  message: string;
}

export interface QuestionParseResult {
  questions: QuestionDraft[];
  errors: QuestionParseError[];
}

const squash = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[ʻʼ'’`‘\s_\-.:]/gu, '');

const TEXT_HEADS = new Set(['savol', 'savolmatni', 'matn', 'question', 'вопрос', 'савол']);
const CORRECT_HEADS = new Set([
  'togri',
  'togrijavob',
  'javob',
  'kalit',
  'correct',
  'answer',
  'tugri',
  'тугри',
  'ответ',
  'жавоб',
]);
const POINT_HEADS = new Set(['ball', 'bal', 'points', 'point', 'балл', 'бал']);
const OPTION_HEAD = /^(?:variant|javob)?([a-f])(?:variant)?$/u;

/** «2», «1,5», «0.25» → millipoint; noto'g'ri bo'lsa null. Float'siz. */
export function parsePointsMilli(raw: string): number | null {
  const m = /^(\d{1,3})(?:[.,](\d{1,3}))?$/u.exec(raw.trim());
  if (!m) return null;
  const milli = Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0'));
  return milli >= 1 && milli <= 100_000 ? milli : null;
}

interface Columns {
  text: number;
  correct: number;
  points: number;
  options: number[];
}

function findColumns(head: readonly string[]): Columns | null {
  const c: Columns = { text: -1, correct: -1, points: -1, options: [] };
  const letters = new Map<string, number>();
  head.forEach((h, i) => {
    const k = squash(h);
    if (TEXT_HEADS.has(k) && c.text < 0) c.text = i;
    else if (CORRECT_HEADS.has(k) && c.correct < 0) c.correct = i;
    else if (POINT_HEADS.has(k) && c.points < 0) c.points = i;
    else {
      const opt = OPTION_HEAD.exec(k);
      if (opt?.[1] && !letters.has(opt[1])) letters.set(opt[1], i);
    }
  });
  if (c.text < 0 || c.correct < 0) return null;
  c.options = [...letters.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, i]) => i);
  return c.options.length >= L.minOptions ? c : null;
}

export const HEADER_ERROR =
  'Birinchi qatorda sarlavha boʻlsin: Savol | A | B | C | D | Toʻgʻri | Ball (kamida Savol, 2 ta variant va Toʻgʻri).';

interface Raw {
  text: string;
  options: (string | undefined)[];
  correct: string;
  points: string;
}

/** Variantlar: bo'sh joysiz, 2..6 ta; xato bo'lsa matn. */
function optionsOf(raw: readonly (string | undefined)[]): string[] | string {
  const options = raw.map((o) => o?.trim() ?? '');
  while (options.length && !options.at(-1)) options.pop();
  if (options.length < L.minOptions) return 'Kamida 2 ta variant kerak.';
  if (options.length > L.maxOptions) return `Variantlar ${L.maxOptions} tadan oshmasin.`;
  const gap = options.findIndex((o) => !o);
  if (gap >= 0)
    return `${(LETTERS[gap] ?? '').toUpperCase()} varianti boʻsh, keyingilari toʻldirilgan.`;
  if (options.some((o) => o.length > L.maxOptionLen))
    return `Variant ${L.maxOptionLen} belgidan oshmasin.`;
  return options;
}

function correctOf(raw: string, optionCount: number): string {
  const given = raw.trim();
  const correct = normalizeLetter(given);
  if (!correct) return given ? `«${given}» variant harfi emas.` : 'Toʻgʻri javob koʻrsatilmagan.';
  return LETTERS.indexOf(correct) >= optionCount
    ? `Toʻgʻri javob «${correct.toUpperCase()}» — bunday variant yoʻq.`
    : correct;
}

/** Bitta savolni tekshiradi: xato bo'lsa matn, yo'qsa tayyor savol. */
function build(raw: Raw): QuestionDraft | string {
  const text = raw.text.trim();
  if (!text) return 'Savol matni boʻsh.';
  if (text.length > L.maxTextLen) return `Savol matni ${L.maxTextLen} belgidan oshmasin.`;
  const options = optionsOf(raw.options);
  if (typeof options === 'string') return options;
  const correct = correctOf(raw.correct, options.length);
  if (correct.length > 1) return correct;
  const pointsMilli = raw.points.trim() ? parsePointsMilli(raw.points) : 1000;
  if (pointsMilli === null) return `Ball «${raw.points.trim()}» notoʻgʻri (0,1 dan 100 gacha).`;
  return { text, options, correct, pointsMilli };
}

function collect(
  raws: { line: number; raw: Raw }[],
  extra: QuestionParseError[] = [],
): QuestionParseResult {
  const questions: QuestionDraft[] = [];
  const errors = [...extra];
  for (const { line, raw } of raws) {
    const r = build(raw);
    if (typeof r === 'string') errors.push({ line, message: r });
    else questions.push(r);
  }
  if (questions.length + errors.length === 0)
    errors.push({ line: 0, message: 'Faylda savol topilmadi.' });
  if (raws.length > L.maxQuestions)
    errors.push({ line: 0, message: `Bir testda ${L.maxQuestions} tadan ortiq savol boʻlmasin.` });
  return { questions, errors: errors.sort((a, b) => a.line - b.line) };
}

/** Jadval (birinchi qator — sarlavha). Bo'sh qatorlar o'tkazib yuboriladi, qator raqami fayldagidek. */
export function parseQuestionTable(rows: readonly (readonly string[])[]): QuestionParseResult {
  const [head, ...body] = rows;
  const cols = head ? findColumns(head) : null;
  if (!cols) return { questions: [], errors: [{ line: 1, message: HEADER_ERROR }] };
  const raws = body.flatMap((cells, i) =>
    cells.some((c) => c.trim())
      ? [
          {
            line: i + 2,
            raw: {
              text: cells[cols.text] ?? '',
              options: cols.options.map((c) => cells[c]),
              correct: cells[cols.correct] ?? '',
              points: cols.points >= 0 ? (cells[cols.points] ?? '') : '',
            },
          },
        ]
      : [],
  );
  return collect(raws);
}

const START = /^\s*(\d{1,3})\s*[.)]\s+(.+)$/u;
const OPT_AT = /(?:^|\s)\(?([A-Fa-fА-Еа-е])[).]\s+/gu;
const ANSWER_LINE = /^\s*(?:to[ʻʼ'’`]?g[ʻʼ'’`]?ri\s+)?javob(?:i)?\s*[:\-–]\s*(.+)$/iu;
const POINTS_LINE = /^\s*ball\s*[:\-–]\s*(.+)$/iu;
const KEY_HEAD =
  /^\s*(?:javoblar(?:\s+kaliti)?|kalit|to[ʻʼ'’`]?g[ʻʼ'’`]?ri\s+javoblar|ответы)\s*[:\-–]?\s*(.*)$/iu;
const KEY_PAIR = /(\d{1,3})\s*[-–.):]?\s*([A-Fa-fА-Еа-е])(?![A-Za-zА-Яа-я])/gu;

interface Draft {
  n: number;
  text: string[];
  options: string[];
  correct: string;
  points: string;
}

/** «A) bir  B) ikki» → variantlar; qator variant bilan boshlanmasa null. */
function splitOptions(line: string): string[] | null {
  const marks = [...line.matchAll(OPT_AT)];
  const first = marks[0];
  if (!first || line.slice(0, first.index).trim()) return null;
  return marks.map((m, i) => {
    const from = (m.index ?? 0) + m[0].length;
    return line.slice(from, marks[i + 1]?.index ?? line.length).trim();
  });
}

/** Word'dan olingan oddiy qatorlar: «1. savol», «A) …», «Javob: B» yoki oxirida «Javoblar: 1-A 2-C …». */
export function parseQuestionLines(lines: readonly string[]): QuestionParseResult {
  const drafts: Draft[] = [];
  const keyLines: string[] = [];
  let inKey = false;
  for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
    const head = KEY_HEAD.exec(line);
    const cur = drafts.at(-1);
    if (head && (inKey || !START.test(line))) {
      inKey = true;
      keyLines.push(head[1] ?? '');
    } else if (inKey) keyLines.push(line);
    else if (START.test(line)) {
      const m = START.exec(line);
      drafts.push({
        n: Number(m?.[1]),
        text: [m?.[2] ?? ''],
        options: [],
        correct: '',
        points: '',
      });
    } else if (cur) addLine(cur, line);
  }
  const key = keyPairs(keyLines.join(' '));
  const raws = drafts.map((d, i) => ({
    line: d.n || i + 1,
    raw: {
      text: d.text.join(' '),
      options: d.options,
      correct: d.correct || key.get(d.n) || '',
      points: d.points,
    } satisfies Raw,
  }));
  return collect(raws);
}

function addLine(d: Draft, line: string): void {
  const answer = ANSWER_LINE.exec(line);
  const points = POINTS_LINE.exec(line);
  const opts = splitOptions(line);
  if (answer) d.correct = (answer[1] ?? '').trim().replace(/[.)]$/u, '');
  else if (points) d.points = (points[1] ?? '').trim();
  else if (opts) d.options.push(...opts);
  else if (!d.options.length) d.text.push(line);
}

function keyPairs(text: string): Map<number, string> {
  const out = new Map<number, string>();
  for (const m of text.matchAll(KEY_PAIR)) out.set(Number(m[1]), m[2] ?? '');
  return out;
}

export interface SectionDraft {
  id: string;
  from: number;
  to: number;
  pointsMilli: string;
}

/** Ketma-ket bir xil ball — bitta bo'lim. Bo'limlar `maxSections` dan oshsa null. */
export function sectionsFromPoints(points: readonly number[]): SectionDraft[] | null {
  const out: SectionDraft[] = [];
  points.forEach((p, i) => {
    const last = out.at(-1);
    if (last && last.pointsMilli === String(p)) last.to = i + 1;
    else out.push({ id: `s${out.length + 1}`, from: i + 1, to: i + 1, pointsMilli: String(p) });
  });
  return out.length <= L.maxSections ? out : null;
}
