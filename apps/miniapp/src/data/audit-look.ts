import type { AuditLogItem } from '@lg/contracts';
import { formatDate, formatMoney, formatTime, miniappMessages as t } from '@lg/i18n';
import type { IconTone } from '@lg/ui-tg';
import {
  ArrowLeftRight,
  BookOpen,
  CalendarX,
  LogIn,
  type LucideIcon,
  Percent,
  Settings,
  Undo2,
  UserCheck,
  UserRound,
  Wallet,
} from 'lucide-react';

const c = t.audit;

export interface AuditLook {
  icon: LucideIcon;
  tone: IconTone;
}

/** Birinchi mos kelgani olinadi — aniqroq boshlanishlar yuqorida. */
const LOOKS: readonly (readonly [RegExp, AuditLook])[] = [
  [/discount|waive|write_off|forgive/, { icon: Percent, tone: 'amber' }],
  [/reverse|refund|cancelled_after|payout_remove/, { icon: Undo2, tone: 'red' }],
  [
    /^(billing|payment|submission|expense|payroll|advance|contract|receipt)/,
    { icon: Wallet, tone: 'green' },
  ],
  [/^(attendance|absence)/, { icon: UserCheck, tone: 'blue' }],
  [/^lesson\.cancel|^holiday/, { icon: CalendarX, tone: 'rose' }],
  [/^(lesson|group|test|grade|oral)/, { icon: BookOpen, tone: 'violet' }],
  [/^auth/, { icon: LogIn, tone: 'slate' }],
  [/^(student|enrollment|guardian|lead)/, { icon: UserRound, tone: 'indigo' }],
  [/^(settings|rbac|user|staff|course|room)/, { icon: Settings, tone: 'slate' }],
];

export const auditLook = (action: string): AuditLook =>
  LOOKS.find(([re]) => re.test(action))?.[1] ?? { icon: ArrowLeftRight, tone: 'teal' };

export const actionLabel = (code: string): string =>
  (t.auditActions as Record<string, string>)[code] ?? code;

/** Dasturchi uchun maydonlar (ichki raqamlar, fayl izi) — jurnalda koʻrsatilmaydi. */
const TECHNICAL =
  /^(id|createdAt|updatedAt|expiresAt|createdBy|invitedBy|sha256|size|mime|purpose|url|via|view|from|base|mode|task|effect|success|closed|existed|restored|migration|canEdit|isOwner|accessCodeSet|expectedStudents|previousBecame|skippedCodes|telegramUser)$|Ids?$/;

const MONEY =
  /^(amount|total|debt|writtenOff|fixedAmount|monthlyPrice|defaultMonthlyPrice|perLessonRate)$/;
const PERCENT = /^(discountPercent|percent)$/;
const REASON = /^(reason|changeReason|lostReason|cancelReason|endReason)$/;

/** T-568: `notice.guardian.attendance_late` → «Kechikdi: ota-ona»; qolgani — oʻzbekcha nomi. */
export function fieldLabel(field: string): string {
  const [head, who, type] = field.split('.');
  if (head !== 'notice')
    return (t.auditFields as Record<string, string>)[field] ?? t.auditOtherField;
  const n = t.staffNotices;
  if (!type) return n.weekly;
  const name = (n.types as Record<string, string>)[type] ?? type;
  const people = (n.audience as Record<string, string>)[who ?? ''] ?? '';
  return `${name.replace(', {day}', '')}: ${people.toLowerCase()}`;
}

/** Diff qiymati matni: `null` — tire, ha/yoʻq, obyekt — JSON. */
export function diffText(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? c.yes : c.no;
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

const isDigits = (v: unknown): boolean => /^\d+$/.test(String(v));

/** Qiymat maydoniga qarab: summa guruhlanadi, foizga %, hafta kuni — nomi bilan. */
export function valueText(field: string, v: unknown): string {
  if (field === 'notice.weeklyReportDay' && typeof v === 'number')
    return t.staffNotices.days[v - 1] ?? String(v);
  if (MONEY.test(field) && isDigits(v))
    return formatMoney(BigInt(String(v)), { withCurrency: false });
  if (PERCENT.test(field) && isDigits(v)) return `${String(v)}%`;
  return diffText(v);
}

/** Koʻrsatiladigan oʻzgarishlar: sabab alohida chiqadi. */
export function changesOf(x: AuditLogItem) {
  const shown = (x.diff ?? []).filter((d) => !TECHNICAL.test(d.field));
  const reason = shown.find((d) => REASON.test(d.field) && d.after);
  return {
    changes: shown.filter((d) => d !== reason),
    reason: reason ? diffText(reason.after) : null,
  };
}

/** Roʻyxat oʻng chetidagi qiymat: chegirma foizi yoki summa. */
export function headline(x: AuditLogItem): string | null {
  const hit = x.diff?.find(
    (d) => (PERCENT.test(d.field) || MONEY.test(d.field)) && isDigits(d.after),
  );
  return hit ? valueText(hit.field, hit.after) : null;
}

const day = (ymd: string) => formatDate(new Date(`${ymd}T12:00:00+05:00`), { withYear: false });

/** «Kimga»: oʻquvchi ismi, dars boʻlsa «guruh, kun»; topilmasa — yozuvdagi nom. */
export function targetText(x: AuditLogItem): string | null {
  const s = x.subject;
  if (s) return s.studentId || !s.detail ? s.name : `${s.name}, ${day(s.detail)}`;
  const named = x.diff?.find((d) => d.field === 'fullName' || d.field === 'name')?.after;
  return typeof named === 'string' ? named : null;
}

const ymdOf = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });

/** Kun sarlavhasi: «Bugun», «Kecha» yoki sana. `today` — `YYYY-MM-DD`. */
export function dayTitle(iso: string, today: string): string {
  const ymd = ymdOf(new Date(iso));
  if (ymd === today) return c.today;
  const before = new Date(Date.parse(`${today}T12:00:00+05:00`) - 86_400_000);
  if (ymd === ymdOf(before)) return c.yesterday;
  return formatDate(new Date(iso), { withYear: ymd.slice(0, 4) !== today.slice(0, 4) });
}

export const timeText = (iso: string, today: string) =>
  `${dayTitle(iso, today)}, ${formatTime(new Date(iso))}`;
