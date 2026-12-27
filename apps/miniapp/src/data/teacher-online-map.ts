import type { AnswerKeyView } from '@lg/contracts';
import { parseQuickEntry } from './attempt-map.js';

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
