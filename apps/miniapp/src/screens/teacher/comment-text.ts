/** «Matn. Yana matn» → boʻlaklari; oxirgi nuqta boʻlak boʻlib sanalmaydi. */
const parts = (text: string): string[] =>
  text.trim().replace(/\.$/, '').split(/\.\s+/).filter(Boolean);

export const hasPhrase = (text: string, phrase: string): boolean => parts(text).includes(phrase);

/** Tayyor ibora: bosilsa qoʻshiladi, yana bosilsa olinadi; ustoz yozgani yoʻqolmaydi. */
export function togglePhrase(text: string, phrase: string): string {
  const own = parts(text);
  const next = own.includes(phrase) ? own.filter((x) => x !== phrase) : [...own, phrase];
  return next.join('. ');
}
