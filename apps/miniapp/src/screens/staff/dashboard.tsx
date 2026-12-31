import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { type HeroCell, HeroCard, type QuickAction, QuickActions } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import { pctText } from '../../data/results-format.js';
import type { TodoItem } from '../../data/staff-todo.js';
import { dayLabel, dayName } from './calendar-week.js';
import { AllDone, TodoList } from './todo-list.js';

const h = t.staffHome;

export interface StaffKpi {
  revenue: bigint;
  revenueYesterday: bigint;
  /** `null` — bugun davomat belgilanmagan. */
  attendancePercent: number | null;
  absentToday: number;
  queue: number;
  /** Faqat Director (approval.decide). */
  approvals?: number;
  /** Bugungi darslar (bekor qilinganlari sanalmaydi) va ulardan davomati belgilangani. */
  lessons: number;
  marked: number;
  /** T-220: tugagan, davomati yo'q darslar. */
  unmarkedList?: readonly UnmarkedLesson[];
}

export interface UnmarkedLesson {
  id: string;
  group: string;
  time: string;
  teacher: string;
  room: string;
}

export type KpiTarget = 'payments' | 'attendance';

/** Davomat katagi: belgilangunicha «0/3», keyin foiz. */
function attendanceCell(k: StaffKpi): Pick<HeroCell, 'value' | 'label' | 'note'> {
  const waiting = k.unmarkedList?.length ?? 0;
  const wait = h.waiting.replace('{n}', String(waiting));
  if (k.attendancePercent === null)
    return k.lessons === 0
      ? { value: '—', label: h.noLessons }
      : {
          value: `${k.marked}/${k.lessons}`,
          label: h.taken,
          note: waiting > 0 ? wait : undefined,
        };
  const done = h.takenOf.replace('{m}', String(k.marked)).replace('{n}', String(k.lessons));
  return {
    value: pctText(k.attendancePercent),
    label: h.attendance,
    note: waiting > 0 ? wait : k.lessons > 0 ? done : undefined,
  };
}

/** Koʻk karta: bugungi pul va davomat; ruxsati boʻlsa — bosilganda toʻliq roʻyxat. */
function heroCells({ k, money = true, onOpen = {} }: StaffDashboardProps): HeroCell[] {
  const attendance = { key: 'attendance', ...attendanceCell(k), onClick: onOpen.attendance };
  if (!money) return [attendance];
  return [
    {
      key: 'payments',
      value: formatMoney(k.revenue, { withCurrency: false }),
      label: h.revenue,
      note: h.yesterday.replace('{v}', formatMoney(k.revenueYesterday)),
      onClick: onOpen.payments,
    },
    attendance,
  ];
}

export interface StaffDashboardProps {
  k: StaffKpi;
  today: string;
  /** `false` — pulga ruxsati yoʻq xodim: bugungi tushum koʻrinmaydi (T-626). */
  money?: boolean;
  /** Hafta qatori (jadvalni koʻrish ruxsati bilan). */
  week?: ReactNode;
  /** Tanlangan kun darslari. */
  lessons?: ReactNode;
  todos?: readonly TodoItem[];
  onTodo?: (item: TodoItem) => void;
  /** Hamma son keldi va hech ish kutmayapti (T-527). */
  allDone?: boolean;
  /** Tezkor amallar (Q-113): MainButton o'rniga — pastki menyuni siljitmaydi. */
  actions?: readonly QuickAction[];
  /** «Oʻquvchilar natijasi» bloki (T-227). */
  results?: ReactNode;
  /** «Qabul» bloki: lidlar va bogʻlanish soʻrovlari (Sanjar, 2026-12-15). */
  intake?: ReactNode;
  /** Tushum kesimi (T-521) — `finance.view`. */
  revenue?: ReactNode;
  onOpen?: Partial<Record<KpiTarget, () => void>>;
}

/**
 * MS-01 Bugun (FR-DASH-5, T-551): avval kun va son, keyin ish (darslar, eʼtibor, qabul), oxirida
 * tahlil. Keng ekranda ish chapda, tahlil oʻngda.
 */
export function StaffDashboardView(p: StaffDashboardProps) {
  const count = p.k.lessons === 0 ? h.subtitleFree : h.subtitle;
  return (
    <main className="flex flex-col gap-3 px-3.5 desk:@container pt-3 pb-3 desk:gap-5">
      <header className="px-1 desk:px-0">
        <h1 className="text-2xl font-bold text-text">
          {dayName(p.today)}, {dayLabel(p.today)}
        </h1>
        <p className="text-[15px] text-text-muted">
          {count.replace('{center}', t.appTitle).replace('{n}', String(p.k.lessons))}
        </p>
      </header>
      {p.week}
      <div className="flex flex-col gap-3 @xl:grid @xl:grid-cols-2 @xl:gap-5 @xl:[&>:only-child]:col-span-2">
        <HeroCard cells={heroCells(p)} />
        <QuickActions items={p.actions ?? []} oneRow fill />
      </div>
      <div className="grid grid-cols-1 gap-5 pt-2 @xl:grid-cols-2 @xl:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          {p.lessons}
          {p.allDone ? (
            <AllDone />
          ) : (
            <TodoList items={p.todos ?? []} onOpen={(i) => p.onTodo?.(i)} />
          )}
          {p.intake}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {p.results}
          {p.revenue}
        </div>
      </div>
    </main>
  );
}
