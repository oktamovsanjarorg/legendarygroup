/** Klass nomlarini birlashtiradi (bo'sh qiymatlar tashlanadi). */
export function cx(...parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
