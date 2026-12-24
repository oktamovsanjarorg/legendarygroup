import type { DirectorDashboardKpi } from '@lg/contracts';
import {
  addDays,
  calculateAttendancePercent,
  calculatePercentageChange,
  type Clock,
} from '@lg/domain';
import { ForbiddenException, Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { REDIS_TOKEN } from '../../common/redis/redis.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { DashboardRepository } from './dashboard.repository.js';

/** Keshlanadigan qism; `revenuePrevMonth` faqat foiz uchun, javobga chiqmaydi. */
type SlowPart = Pick<DirectorDashboardKpi, 'activeStudents' | 'joined' | 'left' | 'cachedAt'> & {
  revenuePrevMonth: string;
};

const yearMonth = (ymd: string) => ({
  year: Number(ymd.slice(0, 4)),
  month: Number(ymd.slice(5, 7)),
});

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);
  private readonly CACHE_TTL_SECONDS = 300; // 5 daqiqa

  constructor(
    @Inject(DashboardRepository) private readonly repo: DashboardRepository,
    @Inject(REDIS_TOKEN) private readonly redis: Redis,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async getDirectorDashboardKpi(
    _actor: RequestUser,
    branchId: string,
    forcedRefresh = false,
  ): Promise<DirectorDashboardKpi> {
    if (_actor.role !== 'director' && _actor.role !== 'admin') {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }
    const todayYmd = this.clock.today();
    const [slow, live] = await Promise.all([
      this.slowPart(branchId, todayYmd, forcedRefresh),
      this.livePart(branchId, todayYmd),
    ]);
    const { revenuePrevMonth, ...shown } = slow;
    return {
      ...live,
      ...shown,
      revenueDelta: calculatePercentageChange(BigInt(live.revenueMonth), BigInt(revenuePrevMonth)),
    };
  }

  /** Kun ichida deyarli oʻzgarmaydigan sonlar — Redis'da 5 daqiqa. */
  private async slowPart(branchId: string, todayYmd: string, refresh: boolean): Promise<SlowPart> {
    // Kun kalitda: yarim tundan (oy almashganda ham) keyin kechagi son qaytmaydi.
    const cacheKey = `dashboard:director:slow:${branchId}:${todayYmd}`;
    if (!refresh) {
      try {
        const cached = await this.redis.get(cacheKey);
        if (cached) return JSON.parse(cached) as SlowPart;
      } catch (err) {
        this.logger.warn(`Redis cache get failed: ${err}`);
      }
    }
    const slow = await this.computeSlow(branchId, todayYmd);
    try {
      await this.redis.set(cacheKey, JSON.stringify(slow), 'EX', this.CACHE_TTL_SECONDS);
    } catch (err) {
      this.logger.warn(`Redis cache set failed: ${err}`);
    }
    return slow;
  }

  private async computeSlow(branchId: string, todayYmd: string): Promise<SlowPart> {
    const { year, month } = yearMonth(todayYmd);
    const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
    const [revenuePrevMonth, activeStudents, flow] = await Promise.all([
      this.repo.getMonthlyRevenue(branchId, prev.year, prev.month),
      this.repo.getActiveStudentsCount(branchId, todayYmd),
      this.repo.getStudentFlow(branchId, year, month),
    ]);
    return {
      revenuePrevMonth: revenuePrevMonth.toString(),
      activeStudents,
      joined: flow.joined,
      left: flow.left,
      cachedAt: this.clock.now().toISOString(),
    };
  }

  /**
   * T-527 (T-165 davomi): pul, davomat va navbat — har safar bazadan. Keshda turganda toʻlovdan
   * keyin yuqoridagi tushum pastdagi «Tushum kesimi»dan 5 daqiqagacha farq qilardi.
   */
  private async livePart(branchId: string, todayYmd: string) {
    const { year, month } = yearMonth(todayYmd);
    const now = this.clock.now();
    const [revenueMonth, daily, today, yesterday, debt, att, counts, todayLessons] =
      await Promise.all([
        this.repo.getMonthlyRevenue(branchId, year, month),
        this.repo.getDailyRevenues(branchId, year, month),
        this.repo.getDayRevenue(branchId, todayYmd),
        this.repo.getDayRevenue(branchId, addDays(todayYmd, -1)),
        this.repo.getTotalDebt(branchId),
        this.repo.getTodayAttendanceStats(todayYmd, now),
        this.repo.getPendingCounts(branchId),
        this.repo.getTodayLessons(branchId, todayYmd, now),
      ]);
    return {
      revenueMonth: revenueMonth.toString(),
      revenueToday: today.toString(),
      revenueYesterday: yesterday.toString(),
      debtTotal: debt.toString(),
      attendance: calculateAttendancePercent(att.attended, att.total),
      queue: counts.queue,
      unmarked: att.unmarked,
      absentToday: att.absent,
      approvals: counts.approvals,
      daily: daily.map((d) => ({ day: d.day, amount: d.amount.toString() })),
      todayLessons,
    };
  }
}
