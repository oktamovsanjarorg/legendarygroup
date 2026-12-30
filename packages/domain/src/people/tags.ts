import { CHAT_TAGS, type ChatTag } from '@lg/contracts';

/** «Yangi» — oxirgi shuncha kun ichida guruhga qoʻshilgan (Ustoz platformasi bilan bir xil). */
export const FRESH_DAYS = 14;
const DAY_MS = 86_400_000;

export interface PersonTagInput {
  debtor: boolean;
  /** Hamma hozirgi guruhida chegirmasi 100% (BR-18). */
  free: boolean;
  /** Arxivda yoki guruhidan chiqib, boshqasiga yozilmagan. */
  left: boolean;
  /** Oʻquvchining oʻzi botga ulangan. */
  linked: boolean;
  /** Botga ulangan ota-onasi bor (F-01 bilan bir xil). */
  parentOnBot: boolean;
  /** Hozirgi guruhiga kelgan kuni, `YYYY-MM-DD`. */
  joinedOn: string | null;
  today: string;
}

/** Xabarlar filtridagi teglar (T-561). Ketgan oʻquvchida faqat «ketgan», qarz va tekinlik maʼnoli. */
export function personTags(x: PersonTagInput): ChatTag[] {
  const age =
    x.joinedOn === null
      ? Infinity
      : (Date.parse(`${x.today}T00:00:00Z`) - Date.parse(`${x.joinedOn}T00:00:00Z`)) / DAY_MS;
  const on: Record<ChatTag, boolean> = {
    debtor: x.debtor,
    unlinked: !x.left && !x.linked,
    noParent: !x.left && !x.parentOnBot,
    free: x.free,
    fresh: !x.left && age <= FRESH_DAYS,
    left: x.left,
  };
  return CHAT_TAGS.filter((t) => on[t]);
}
