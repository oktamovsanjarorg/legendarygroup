import type { StatsOverview } from '@lg/contracts';
import { calculateAttendancePercent, type Clock } from '@lg/domain';
import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { PermissionsService } from '../rbac/index.js';
import { ReportsService } from '../reports/index.js';
import { statsWindow, type StatsWindow } from './dashboard-stats.logic.js';
import { DashboardRepository } from './dashboard.repository.js';

/**
 * R-02b: «Statistika» yigʻmalari — faqat oʻqish. Pul sonlari hisobot servisidan (`ReportsService`),
 * shu sabab `reports/revenue` va `reports/debt-aging` bilan doim teng.
 */
@Injectable()
export class DashboardStatsService {
  constructor(
    @Inject(DashboardRepository) private readonly repo: DashboardRepository,
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async overview(actor: RequestUser, branchId: string): Promise<StatsOverview> {
    // `stats.operational` ustoz va ota-onada ham bor — markaz boʻyicha yigʻma faqat boshqaruvga.
    if (actor.role !== 'director' && actor.role !== 'admin')
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    const day = this.clock.today();
    const w = statsWindow(day);
    const perms = await this.permissions.forUser(actor.id, actor.role, actor.pv);
    const [revenue, attendance, students, debt] = await Promise.all([
      perms.has('finance.view') ? this.revenue(actor, branchId, w, day) : null,
      this.attendance(branchId, w, day),
      this.students(branchId, day),
      perms.has('billing.view') ? this.debt(actor, branchId) : null,
    ]);
    return { day, revenue, attendance, students, debt };
  }

  private async revenue(actor: RequestUser, branchId: string, w: StatsWindow, day: string) {
    const [span, prev] = await Promise.all([
      this.reports.getRevenueReport(actor, { from: `${w.months[0]}-01`, to: day, branchId }),
      this.reports.getRevenueReport(actor, { from: w.prevFrom, to: w.prevTo, branchId }),
    ]);
    const byMonth = new Map(span.items.map((i) => [i.id, i.totalRevenue]));
    return {
      months: w.months.map((month) => ({ month, amount: byMonth.get(month) ?? '0' })),
      prevToDate: prev.totalRevenue,
    };
  }

  private async attendance(branchId: string, w: StatsWindow, day: string) {
    const rows = await this.repo.getWeeklyAttendance(branchId, w.weeks[0] ?? day, day);
    const byWeek = new Map(rows.map((r) => [r.weekStart, r]));
    return w.weeks.map((weekStart) => {
      const { attended = 0, total = 0 } = byWeek.get(weekStart) ?? {};
      return { weekStart, attended, total, percent: calculateAttendancePercent(attended, total) };
    });
  }

  private async students(branchId: string, day: string) {
    const [year, month] = day.split('-').map(Number) as [number, number];
    const [py, pm] = month === 1 ? [year - 1, 12] : [year, month - 1];
    const [active, flow, prev] = await Promise.all([
      this.repo.getActiveStudentsCount(branchId, day),
      this.repo.getStudentFlow(branchId, year, month),
      this.repo.getStudentFlow(branchId, py, pm),
    ]);
    return { active, joined: flow.joined, left: flow.left, leftPrev: prev.left };
  }

  private async debt(actor: RequestUser, branchId: string) {
    const aging = await this.reports.getDebtAgingReport(actor, branchId);
    return {
      total: aging.totalDebt,
      debtors: aging.totalDebtors,
      over30: aging.buckets.critical.totalDebt,
    };
  }
}
