/**
 * T-314: bildirishnoma matni → SMS (bitta segment). O'zbek lotinidagi `ʻ ʼ` va `« » —` GSM-7 da yo'q: bittasi
 * ham bo'lsa butun xabar UCS-2 ga o'tadi va segment 160 dan 70 belgiga tushadi (narx 2–3 barobar).
 * Shuning uchun ular ASCII ga almashtiriladi.
 */
const REPLACE: [RegExp, string][] = [
  [/[ʻʼ‘’`´]/gu, "'"],
  [/[«»“”„]/gu, '"'],
  [/[–—]/gu, '-'],
  [/…/gu, '...'],
  [/<[^>]+>/gu, ''],
  [/[*_]/gu, ''],
  [/\s+/gu, ' '],
];

// GSM 03.38 asosiy jadvali (kengaytma belgilarisiz — ular 2 o'rin egallaydi).
const GSM7 = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
);

export const isGsm7 = (text: string): boolean => [...text].every((c) => GSM7.has(c));

/** Bitta segment chegarasi: GSM-7 — 160, aks holda (kirill va h.k.) — 70. */
export const segmentLimit = (text: string): number => (isGsm7(text) ? 160 : 70);

export function smsText(rendered: { title: string; body: string }): string {
  const raw = rendered.title ? `${rendered.title}. ${rendered.body}` : rendered.body;
  const text = REPLACE.reduce((s, [re, to]) => s.replace(re, to), raw).trim();
  const limit = segmentLimit(text);
  return text.length <= limit ? text : `${text.slice(0, limit - 3).trimEnd()}...`;
}
