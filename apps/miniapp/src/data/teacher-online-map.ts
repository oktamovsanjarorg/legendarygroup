import {
  type AnswerKeyView,
  type CreateOnlineTestRequest,
  ONLINE_TEMPLATES,
  type OnlineTemplate,
  templateSections,
} from '@lg/contracts';
import { parseQuickEntry } from './attempt-map.js';

export interface OnlineForm {
  title: string;
  questions: string;
  variants: '4' | '5';
  timeLimit: string;
  /** `datetime-local` qiymati (Toshkent vaqti), bo'sh — muddatsiz. */
  closesAt: string;
  /** T-280: shablon (bloklar, shkala) va yozma savollar soni (oxirgi N ta). */
  template: OnlineTemplate['id'];
  written: string;
}

export const templateOf = (id: OnlineTemplate['id']): OnlineTemplate =>
  ONLINE_TEMPLATES.find((t) => t.id === id) ?? (ONLINE_TEMPLATES[0] as OnlineTemplate);

/** Shablon tanlansa: savollar soni, variantlar, yozma — shablondagi qiymatlar; vaqt/yopilish saqlanadi. */
export function applyTemplate(f: OnlineForm, id: OnlineTemplate['id']): OnlineForm {
  const tpl = templateOf(id);
  return {
    ...f,
    template: id,
    questions: String(tpl.questionCount),
    variants: tpl.variants === 5 ? '5' : '4',
    written: tpl.writtenCount ? String(tpl.writtenCount) : '',
  };
}

export const EMPTY_FORM: OnlineForm = {
  title: '',
  questions: '',
  variants: '4',
  timeLimit: '',
  closesAt: '',
  template: 'simple',
  written: '',
};

const intIn = (v: string, min: number, max: number): number | null => {
  if (!/^\d{1,3}$/u.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
};

/** Son maydonlari: noto'g'ri bo'lsa null; yozma savollar umumiy sondan kam bo'lishi shart. */
function numbersOf(f: OnlineForm) {
  const questionCount = intIn(f.questions, 1, 300);
  const timeLimitMin = f.timeLimit === '' ? undefined : intIn(f.timeLimit, 1, 600);
  const writtenCount = f.written === '' ? 0 : intIn(f.written, 0, 300);
  if (questionCount === null || timeLimitMin === null) return null;
  if (writtenCount === null || writtenCount >= questionCount) return null;
  return { questionCount, timeLimitMin, writtenCount };
}

/** MT-12 forma → API so'rovi; noto'g'ri bo'lsa null (MainButton o'chiq). */
export function toCreateRequest(
  f: OnlineForm,
  groupId: string,
  date: string,
): CreateOnlineTestRequest | null {
  const title = f.title.trim();
  const n = numbersOf(f);
  if (!title || title.length > 120 || !n) return null;
  const { questionCount, timeLimitMin, writtenCount } = n;
  const tpl = templateOf(f.template);
  const closesAt = f.closesAt ? `${f.closesAt}:00+05:00` : undefined;
  return {
    groupId,
    title,
    date,
    questionCount,
    scale: tpl.scale,
    ...(tpl.blocks.length > 1 ? { sections: templateSections(tpl, questionCount) } : {}),
    settings: {
      variants: Number(f.variants),
      reveal: 'after_close',
      ...(writtenCount ? { writtenCount } : {}),
      ...(timeLimitMin ? { timeLimitMin } : {}),
      ...(closesAt ? { closesAt } : {}),
    },
  };
}

/** Yozma savollar kaliti → tahrir matni (`31: 12,5`, `32: Navoiy | Navoi`). */
export function writtenText(view: AnswerKeyView, from: number): string {
  return view.answers
    .map((a, i) => {
      if (i + 1 < from) return null;
      if (a?.t === 'numeric') return `${i + 1}: ${a.v}`;
      if (a?.t === 'text') return `${i + 1}: ${a.any.join(' | ')}`;
      return null;
    })
    .filter(Boolean)
    .join('\n');
}

/** Kalit katakchalari: harf, null (bo'sh) yoki «?» (server tushunadi, lekin oldindan ko'rsatib bo'lmaydi). */
export function keyCells(text: string, count: number, variants: number): (string | null)[] {
  const { answers } = parseQuickEntry(text, count, variants);
  return Array.from({ length: count }, (_, i) => answers[String(i + 1)] ?? null);
}

/** Saqlangan kalit → tahrir matni (`1a 2b …`); harf bo'lmagan javoblar — `N?`. */
export function keyText(view: AnswerKeyView): string {
  return view.answers
    .map((a, i) => {
      if (!a) return null;
      if (a.t === 'choice' && 'v' in a) return `${i + 1}${a.v}`;
      return null;
    })
    .filter(Boolean)
    .join(' ');
}

const LAST_KEY = 'lg.online.lastForm';

/** «Oxirgi» chip: oxirgi yaratilgan test sozlamasi (nomsiz), shu qurilmada. */
export function saveLastForm(f: OnlineForm): void {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({ ...f, title: '' }));
  } catch {
    /* xotira yopiq — chip chiqmaydi */
  }
}

export function loadLastForm(): OnlineForm | null {
  try {
    const raw = localStorage.getItem(LAST_KEY);
    const v = raw ? (JSON.parse(raw) as Partial<OnlineForm>) : null;
    if (!v || typeof v.questions !== 'string' || !v.questions) return null;
    return { ...EMPTY_FORM, ...v, title: '' };
  } catch {
    return null;
  }
}
