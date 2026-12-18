import type { QuestionInput } from '@lg/contracts';

/** Ustoz hozir yozayotgan savol (F-07). `points` — «1» yoki «1,5» (matn, float emas). */
export interface DraftQuestion {
  key: string;
  text: string;
  options: string[];
  /** a–f; bo'sh — hali tanlanmagan. */
  correct: string;
  points: string;
  imageFileId: string | null;
  imageName: string | null;
}

const MAX_OPTIONS = 6;
let seq = 0;

export const emptyQuestion = (): DraftQuestion => {
  seq += 1;
  return {
    key: `q${seq}`,
    text: '',
    options: ['', '', '', ''],
    correct: '',
    points: '1',
    imageFileId: null,
    imageName: null,
  };
};

export const canAddOption = (q: DraftQuestion) => q.options.length < MAX_OPTIONS;

/** Import natijasi → tahrirlash mumkin bo'lgan qoralama. */
export function fromInputs(questions: readonly QuestionInput[]): DraftQuestion[] {
  return questions.map((q) => ({
    ...emptyQuestion(),
    text: q.text,
    options: [...q.options],
    correct: q.correct,
    points: String(q.pointsMilli / 1000).replace('.', ','),
    imageFileId: q.imageFileId ?? null,
  }));
}

/** «1,5» → 1500; noto'g'ri bo'lsa null. */
export function pointsToMilli(raw: string): number | null {
  const m = /^(\d{1,3})(?:[.,](\d{1,3}))?$/u.exec(raw.trim());
  if (!m) return null;
  const v = Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0'));
  return v >= 1 && v <= 100_000 ? v : null;
}

export interface DraftCheck {
  questions: QuestionInput[];
  /** «3-savol: …» ko'rinishida. */
  errors: string[];
}

const trimmedOptions = (d: DraftQuestion): string[] => {
  const options = d.options.map((o) => o.trim());
  while (options.length && !options.at(-1)) options.pop();
  return options;
};

/** Muammo matni yoki null. */
function problemOf(d: DraftQuestion, options: readonly string[], milli: number | null) {
  if (!d.text.trim()) return 'savol matni yoʻq';
  if (options.length < 2 || options.some((o) => !o))
    return 'kamida 2 ta toʻldirilgan variant kerak';
  const idx = d.correct ? 'abcdef'.indexOf(d.correct) : -1;
  if (idx < 0 || idx >= options.length) return 'toʻgʻri javob tanlanmagan';
  return milli === null ? 'ball notoʻgʻri' : null;
}

/** To'liq bo'sh qoralama savollar tashlanadi; qolganlari tekshiriladi (server baribir qayta tekshiradi). */
export function checkDrafts(drafts: readonly DraftQuestion[]): DraftCheck {
  const used = drafts.filter((d) => d.text.trim() || d.options.some((o) => o.trim()));
  const questions: QuestionInput[] = [];
  const errors: string[] = [];
  used.forEach((d, i) => {
    const options = trimmedOptions(d);
    const pointsMilli = pointsToMilli(d.points);
    const problem = problemOf(d, options, pointsMilli);
    if (problem || pointsMilli === null) errors.push(`${i + 1}-savol: ${problem ?? ''}`);
    else
      questions.push({
        text: d.text.trim(),
        options,
        correct: d.correct,
        pointsMilli,
        ...(d.imageFileId ? { imageFileId: d.imageFileId } : {}),
      });
  });
  return { questions, errors };
}
