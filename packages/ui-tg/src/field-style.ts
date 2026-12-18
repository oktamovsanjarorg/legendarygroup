/**
 * Kiritish maydonlari uslubi (docs/redesign/DESIGN.md): oq fon, 1,5 px chet (`border-strong`),
 * burchak 10 px; fokusda chet `primary` (tun) va qalinroq. Xato — `danger` chet.
 */
export const FIELD_LABEL = 'text-sm font-medium text-text';

const EDGE = 'rounded-[10px] border-[1.5px] border-border-strong bg-bg transition-colors';

export const FIELD_BOX = `${EDGE} text-base text-text outline-none placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary aria-invalid:border-danger`;

/** Ichida `input` bo'lgan konteyner (summa maydoni). */
export const FIELD_WRAP = `${EDGE} focus-within:border-primary focus-within:ring-1 focus-within:ring-primary`;

/** Maydon ostidagi izoh va xato. */
export const FIELD_NOTE = 'text-[13px]';
