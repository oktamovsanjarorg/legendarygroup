import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { type ChipTone, StatusChip } from '@lg/ui-tg';
import type { StudentHit } from './search.js';

const c = t.studentTags;

interface Tag {
  tone: ChipTone;
  text: string;
}

const n = (tpl: string, v: number) => tpl.replace('{n}', String(v));

/** Teglar tartibi: pul → holat → oy davomati → bot (eng muhimi birinchi). */
export function studentTags(s: StudentHit): Tag[] {
  const tags: Tag[] = [
    s.debt > 0n
      ? { tone: 'danger', text: formatMoney(-s.debt) }
      : { tone: 'success', text: c.paid },
  ];
  if (s.frozen) tags.push({ tone: 'info', text: c.frozen });
  const m = s.month;
  if (m && m.absent > 0)
    tags.push({ tone: m.absent >= 3 ? 'danger' : 'warning', text: n(c.absent, m.absent) });
  if (m && m.late > 0) tags.push({ tone: 'warning', text: n(c.late, m.late) });
  if (s.telegram !== undefined)
    tags.push(s.telegram ? { tone: 'muted', text: c.bot } : { tone: 'warning', text: c.noBot });
  if (s.guardianTelegram !== undefined)
    tags.push(
      s.guardianTelegram
        ? { tone: 'muted', text: c.parent }
        : { tone: 'warning', text: c.noParent },
    );
  return tags;
}

/**
 * Roʻyxat qatori teglari: eng kerakli maʼlumot kartani ochmasdan (egasi, 2026-12-09).
 * Rang yagona belgi emas — matn har doim bor (design-system §1).
 */
export function StudentTags({ s }: { s: StudentHit }) {
  return (
    <>
      {studentTags(s).map((tag) => (
        <StatusChip key={tag.text} tone={tag.tone}>
          {tag.text}
        </StatusChip>
      ))}
    </>
  );
}

/** Ikkinchi qator: kod · telefon · guruhlar. */
export const studentLine = (s: StudentHit): string =>
  [s.code, s.phone, ...s.groups].filter(Boolean).join(' · ');
