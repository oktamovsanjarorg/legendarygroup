import { formatMoney, formatPhone, miniappMessages as t, tidyLabel } from '@lg/i18n';
import { type ChipTone, StatusChip } from '@lg/ui-tg';
import {
  AlertTriangle,
  Check,
  Clock4,
  type LucideIcon,
  Smartphone,
  Snowflake,
  Users,
  XCircle,
} from 'lucide-react';
import type { StudentHit } from './search.js';

const c = t.studentTags;

interface Tag {
  tone: ChipTone;
  text: string;
  /** Kichik ikonka (emoji oʻrniga — telefonlarda bir xil va ixcham). */
  icon?: LucideIcon;
}

/** Oyda shuncha va undan koʻp qoldirsa — qizil teg va guruhda «Koʻp qoldirgan» boʻlimi. */
export const MANY_ABSENT = 3;

const n = (tpl: string, v: number | string) => tpl.replace('{n}', String(v));

/** Botga ulanganlik: o'quvchi va ota-ona (maʼlumot kelgan boʻlsa). */
function botTags(s: StudentHit): Tag[] {
  const out: Tag[] = [];
  if (s.telegram !== undefined)
    out.push({
      tone: s.telegram ? 'muted' : 'warning',
      text: s.telegram ? c.bot : c.noBot,
      icon: Smartphone,
    });
  if (s.guardianTelegram !== undefined)
    out.push({
      tone: s.guardianTelegram ? 'muted' : 'warning',
      text: s.guardianTelegram ? c.parent : c.noParent,
      icon: Users,
    });
  return out;
}

/**
 * Teglar tartibi: pul → holat → oy davomati → bot (eng muhimi birinchi). Har tegning ikonkasi bor
 * (T-248 audit): qarz — `alert-triangle`, kelmadi — `x-circle`, kech — `clock-4` (design-system §2).
 */
export function studentTags(s: StudentHit): Tag[] {
  const tags: Tag[] = [
    s.debt > 0n
      ? { tone: 'danger', text: n(c.debt, formatMoney(s.debt)), icon: AlertTriangle }
      : { tone: 'success', text: c.paid, icon: Check },
  ];
  if (s.frozen) tags.push({ tone: 'info', text: c.frozen, icon: Snowflake });
  const m = s.month;
  if (m && m.absent > 0)
    tags.push({
      tone: m.absent >= MANY_ABSENT ? 'danger' : 'warning',
      text: n(c.absent, m.absent),
      icon: XCircle,
    });
  if (m && m.late > 0) tags.push({ tone: 'warning', text: n(c.late, m.late), icon: Clock4 });
  tags.push(...botTags(s));
  return tags;
}

/**
 * Roʻyxat qatori teglari: eng kerakli maʼlumot kartani ochmasdan (egasi, 2026-12-09).
 * Ixcham (`sm`), emoji yoʻq — ikonka + matn (egasi, 2026-12-14). Rang yagona belgi emas (design-system §1).
 */
export function StudentTags({ s }: { s: StudentHit }) {
  return (
    <>
      {studentTags(s).map(({ tone, text, icon: Icon }) => (
        <StatusChip
          key={text}
          tone={tone}
          size="sm"
          icon={Icon && <Icon className="size-3 shrink-0" aria-hidden />}
        >
          {text}
        </StatusChip>
      ))}
    </>
  );
}

/** Ikkinchi qator: kod · telefon (`+998 90 123 45 67`) · guruhlar. */
export const studentLine = (s: StudentHit): string =>
  [s.code, s.phone && formatPhone(s.phone), ...s.groups.map(tidyLabel)].filter(Boolean).join(' · ');
