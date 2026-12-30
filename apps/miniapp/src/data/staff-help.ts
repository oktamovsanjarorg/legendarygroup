import { miniappMessages as t, normalizeUz } from '@lg/i18n';

const { sections } = t.staffHelp;
export type HelpSectionView = (typeof sections)[number];

/** Ruxsatga qarab bo'limlar va qidiruv (ikki yozuv bir xil — CLAUDE.md "Qidiruv"). */
export function helpFor(permissions: readonly string[], query: string): HelpSectionView[] {
  const may = (p?: string) => p === undefined || permissions.includes(p);
  const q = normalizeUz(query.trim());
  return sections
    .filter((s) => may(s.permission))
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (i) => may(i.permission) && normalizeUz([i.q, ...i.steps, i.note].join(' ')).includes(q),
      ),
    }))
    .filter((s) => s.items.length > 0);
}
