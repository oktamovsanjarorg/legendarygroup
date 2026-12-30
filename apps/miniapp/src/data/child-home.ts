import type { Invoice, LessonDto, StudentLedgerSummary, StudentListRow } from '@lg/contracts';
import { capitalize, formatDate, miniappMessages as t, monthName } from '@lg/i18n';
import type { LessonMark } from './child-charts.js';
import { type FamilyLesson, familyLessons } from './family-lessons.js';
import { type AttendanceRow, debtOf } from './guardian-map.js';
import { type PaidRow, paidRow } from './paid-months.js';
import { type CardMonth, cardMonths } from './student-card.js';
import { activeLessons } from './teacher-map.js';
import { addDays, atTashkent, weekDates } from './time.js';

const h = t.childHome;

/** Toʻlanmagan oylar: «2026-11»…«2026-12», eng eski muddat bilan. */
export interface Owed {
  from: string;
  to: string;
  /** Eng eskisining muddati: `2026-12-10`. */
  dueDate: string;
}

/** Bosh sahifadagi bitta farzand (MG-01). */
export interface ChildSummary {
  id: string;
  name: string;
  /** «9-A matematika · Se Pa Sh, 09:00». */
  about: string;
  /** Bugundan ikki hafta oldingacha. */
  lessons: FamilyLesson[];
  /** BR-20: > 0 — qarz. `null` — moliyasiz koʻrish (ustoz). */
  debt: bigint | null;
  owed: Owed | null;
  /** Oxirgi oylar hisobi. */
  months: CardMonth[];
  paid: PaidRow | null;
}

export function owedOf(invoices: readonly Invoice[]): Owed | null {
  const open = invoices
    .filter((i) => i.status === 'open' || i.status === 'partially_paid')
    .sort((a, b) => a.period.localeCompare(b.period));
  const [first] = open;
  const last = open.at(-1);
  if (!first || !last) return null;
  const dueDate = open.map((i) => i.dueDate).sort()[0] ?? first.dueDate;
  return { from: first.period, to: last.period, dueDate };
}

/** «dekabr» yoki «noyabr — dekabr». */
export const owedMonths = (o: Owed): string =>
  o.from === o.to
    ? monthName(o.from)
    : t.paidMonths.span.replace('{from}', monthName(o.from)).replace('{to}', monthName(o.to));

const DAY_MS = 86_400_000;

/** «Dekabr uchun · 16 kun oʻtdi»; muddati kelmagan boʻlsa — «10-yanvargacha». */
export function owedText(o: Owed, today: string): string {
  const late = Math.round((Date.parse(today) - Date.parse(o.dueDate)) / DAY_MS);
  const due = formatDate(atTashkent(o.dueDate, '12:00'), { withYear: false });
  const when =
    late > 0
      ? h.daysLate.replace('{n}', String(late))
      : late === 0
        ? h.lastDay
        : h.until.replace('{date}', due);
  return `${capitalize(h.owedFor.replace('{months}', owedMonths(o)))} · ${when}`;
}

/** Dars kunlari: «Se Pa Sh, 09:00»; vaqti har xil boʻlsa — faqat kunlari. Qoʻshimcha dars kirmaydi. */
function weekText(lessons: readonly LessonDto[]): string {
  const regular = activeLessons(lessons).filter((l) => l.kind === 'regular');
  const days = new Set(regular.map((l) => weekDates(l.date).indexOf(l.date)));
  const times = new Set(regular.map((l) => l.startTime));
  const names = [...days].sort((a, b) => a - b).map((d) => t.schedule.weekdays[d]);
  return [names.join(' '), times.size === 1 ? [...times][0] : null].filter(Boolean).join(', ');
}

/** Bitta guruhda — dars kunlari bilan; bir nechta boʻlsa — nomlari. */
export function aboutText(groups: StudentListRow['groups'], lessons: readonly LessonDto[]): string {
  const names = groups.map((g) => g.name).join(', ') || h.noGroup;
  return groups.length === 1 ? [names, weekText(lessons)].filter(Boolean).join(' · ') : names;
}

export function childSummary(input: {
  child: Pick<StudentListRow, 'id' | 'fullName' | 'groups'>;
  now: Date;
  /** Bugundan ikki hafta oldingacha. */
  lessons: readonly LessonDto[];
  attendance: readonly AttendanceRow[];
  ledger: StudentLedgerSummary | null;
  invoices: readonly Invoice[];
}): ChildSummary {
  const { child, ledger } = input;
  return {
    id: child.id,
    name: child.fullName,
    about: aboutText(child.groups, input.lessons),
    lessons: familyLessons(input.lessons, input.attendance, input.now),
    debt: ledger ? debtOf(ledger) : null,
    owed: owedOf(input.invoices),
    months: cardMonths(input.invoices),
    paid: paidRow(ledger?.paidMonths),
  };
}

/** Darslar soʻraladigan oraliq oxiri. */
export const lessonsUntil = (today: string): string => addDays(today, 14);

/** Bugungi dars: ketayotgani, boʻlmasa keyingisi, boʻlmasa oxirgi tugagani. */
export function todayLesson(
  lessons: readonly FamilyLesson[],
  today: string,
): FamilyLesson | undefined {
  const list = lessons.filter((l) => l.date === today);
  return (
    list.find((l) => l.phase === 'now') ?? list.find((l) => l.phase === 'ahead') ?? list.at(-1)
  );
}

/** «11 darsdan 11 tasida qatnashdi» va «1 marta kechikdi (K)». Sababli kun hisobga kirmaydi. */
export function monthText(days: readonly LessonMark[]): { headline?: string; hint?: string } {
  const count = (...s: string[]) => days.filter((d) => s.includes(d.status)).length;
  const late = count('late');
  const excused = count('excused');
  const came = count('present') + late;
  const all = came + count('absent');
  const hint = [
    late > 0 && h.lateTimes.replace('{n}', String(late)),
    excused > 0 && h.excusedTimes.replace('{n}', String(excused)),
  ]
    .filter(Boolean)
    .join(', ');
  return {
    headline:
      all > 0
        ? h.attended.replace('{all}', String(all)).replace('{came}', String(came))
        : undefined,
    hint: hint || undefined,
  };
}
