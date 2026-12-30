import { type IconTone, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import type { LucideIcon } from 'lucide-react';

export interface MenuRow {
  icon: LucideIcon;
  tone: IconTone;
  text: string;
  hint?: string | undefined;
  run: () => void;
}

/** Ruxsati yoʻq qatorlar (`false`) tushib qoladi. */
export const menuRows = (rows: readonly (MenuRow | false)[]): MenuRow[] =>
  rows.filter((r): r is MenuRow => r !== false);

/** Rangli belgili ishlar roʻyxati: dars oynasida va guruhning «Sozlash»ida. */
export const MenuRows = (p: { title?: string; rows: readonly MenuRow[]; busy?: boolean }) =>
  p.rows.length > 0 && (
    <Section title={p.title}>
      {p.rows.map((r) => (
        <ListItem
          key={r.text}
          before={<ToneIcon icon={r.icon} tone={r.tone} />}
          title={r.text}
          subtitle={r.hint}
          chevron
          disabled={p.busy}
          onClick={r.run}
        />
      ))}
    </Section>
  );
