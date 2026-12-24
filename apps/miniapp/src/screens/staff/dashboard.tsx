import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { KpiTile, type QuickAction, QuickActions } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import type { TodoItem } from '../../data/staff-todo.js';
import { TodoList } from './todo-list.js';

export interface StaffKpi {
  revenue: bigint;
  revenueYesterday: bigint;
  /** `null` — bugun davomat belgilanmagan. */
  attendancePercent: number | null;
  absentToday: number;
  queue: number;
  /** Faqat Director (approval.decide). */
  approvals?: number;
  /** T-220: tugagan, davomati yo'q darslar — «Kutayotgan ishlar»da birma-bir. */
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

/** Faqat pul va davomat: cheklar, so'rovlar, kelmaganlar — «Kutayotgan ishlar»da (T-227). */
function KpiGrid({ k, onOpen }: { k: StaffKpi; onOpen: (target: KpiTarget) => void }) {
  return (
    <div className="grid gap-2 desk:grid-cols-2 desk:gap-3">
      <KpiTile
        label={t.dashboard.revenue}
        value={formatMoney(k.revenue)}
        note={t.dashboard.vsYesterday.replace('{v}', formatMoney(k.revenueYesterday))}
        onClick={() => onOpen('payments')}
      />
      <KpiTile
        label={t.dashboard.attendance}
        value={k.attendancePercent === null ? '—' : `${k.attendancePercent}%`}
        onClick={() => onOpen('attendance')}
      />
    </div>
  );
}

/**
 * MS-01 Bugun (FR-DASH-5, T-220): avval «Kutayotgan ishlar» (nima qilish kerak, bosilsa — o'sha
 * joy), keyin tezkor amallar, o'quvchilar natijasi (T-227) va oxirida ixcham ko'rsatkichlar.
 */
export function StaffDashboardView({
  k,
  todos = [],
  todosReady = true,
  onTodo = () => undefined,
  actions = [],
  results,
  intake,
  revenue,
  onOpen,
}: {
  k: StaffKpi;
  todos?: readonly TodoItem[];
  /** `false` — sonlar hali toʻliq kelmagan: «Hammasi joyida» deyilmaydi (T-527). */
  todosReady?: boolean;
  onTodo?: (item: TodoItem) => void;
  /** Tezkor amallar (Q-113): MainButton o'rniga — pastki menyuni siljitmaydi. */
  actions?: readonly QuickAction[];
  /** «Oʻquvchilar natijasi» bloki (T-227). */
  results?: ReactNode;
  /** «Qabul» bloki: lidlar va bogʻlanish soʻrovlari (Sanjar, 2026-12-15). */
  intake?: ReactNode;
  /** Tushum kesimi (T-521) — `finance.view`. */
  revenue?: ReactNode;
  onOpen: (target: KpiTarget) => void;
}) {
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 desk:gap-5">
      <h1 className="px-2 text-2xl font-bold text-text desk:px-0">{t.dashboard.title}</h1>
      {(todosReady || todos.length > 0) && <TodoList items={todos} onOpen={onTodo} />}
      <QuickActions items={actions} oneRow />
      {intake}
      {results}
      <h2 className="px-4 pt-2 text-sm uppercase tracking-wide text-text-muted desk:px-0">
        {t.todo.numbers}
      </h2>
      <KpiGrid k={k} onOpen={onOpen} />
      {revenue}
    </main>
  );
}
