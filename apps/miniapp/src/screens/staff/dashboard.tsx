import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { KpiTile, type QuickAction, QuickActions } from '@lg/ui-tg';
import type { TodoItem } from '../../data/staff-todo.js';
import { TodoList } from './todo-list.js';

export interface StaffKpi {
  revenue: bigint;
  revenueYesterday: bigint;
  attendancePercent: number;
  unmarkedLessons: number;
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

export type KpiTarget = 'payments' | 'attendance' | 'unmarked' | 'absent' | 'queue' | 'approvals';

/** Ixcham ko'rsatkichlar; har biri — tegishli ro'yxatga. */
function KpiGrid({ k, onOpen }: { k: StaffKpi; onOpen: (target: KpiTarget) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 desk:grid-cols-4 desk:gap-3">
      <div className="col-span-2 grid">
        <KpiTile
          label={t.dashboard.revenue}
          value={formatMoney(k.revenue)}
          note={t.dashboard.vsYesterday.replace('{v}', formatMoney(k.revenueYesterday))}
          onClick={() => onOpen('payments')}
        />
      </div>
      <KpiTile
        label={t.dashboard.attendance}
        value={`${k.attendancePercent}%`}
        onClick={() => onOpen('attendance')}
      />
      <KpiTile
        label={t.dashboard.unmarked}
        value={k.unmarkedLessons}
        tone={k.unmarkedLessons > 0 ? 'danger' : 'default'}
        onClick={() => onOpen('unmarked')}
      />
      <KpiTile
        label={t.dashboard.absentToday}
        value={k.absentToday}
        onClick={() => onOpen('absent')}
      />
      <KpiTile
        label={t.dashboard.queue}
        value={k.queue}
        tone={k.queue > 0 ? 'warning' : 'default'}
        onClick={() => onOpen('queue')}
      />
      {k.approvals !== undefined && (
        <KpiTile
          label={t.dashboard.approvals}
          value={k.approvals}
          tone={k.approvals > 0 ? 'warning' : 'default'}
          onClick={() => onOpen('approvals')}
        />
      )}
    </div>
  );
}

/**
 * MS-01 Bugun (FR-DASH-5, T-220): avval «Kutayotgan ishlar» (nima qilish kerak, bosilsa — o'sha
 * joy), keyin tezkor amallar, oxirida ixcham ko'rsatkichlar.
 */
export function StaffDashboardView({
  k,
  todos = [],
  onTodo = () => undefined,
  actions = [],
  onOpen,
}: {
  k: StaffKpi;
  todos?: readonly TodoItem[];
  onTodo?: (item: TodoItem) => void;
  /** Tezkor amallar (Q-113): MainButton o'rniga — pastki menyuni siljitmaydi. */
  actions?: readonly QuickAction[];
  onOpen: (target: KpiTarget) => void;
}) {
  return (
    <main className="flex flex-col gap-3 p-2 pt-3 desk:gap-5">
      <h1 className="px-2 text-2xl font-bold text-text desk:px-0">{t.dashboard.title}</h1>
      <TodoList items={todos} onOpen={onTodo} />
      <QuickActions items={actions} />
      <h2 className="px-4 pt-2 text-sm uppercase tracking-wide text-text-muted desk:px-0">
        {t.todo.numbers}
      </h2>
      <KpiGrid k={k} onOpen={onOpen} />
    </main>
  );
}
