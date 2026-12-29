import { Inject, Injectable } from '@nestjs/common';
import { PenaltyConfigSchema } from '@lg/contracts';
import type { Transaction } from '@lg/db';
import { calculateFreezeCredit, calculateLessonCredit, calculatePenalty } from '@lg/domain';
import { SettingsService } from '../settings/index.js';
import { billedFrom } from './enrollment-line.js';
import { MonthCloseRepository, type PrevTuition } from './month-close.repository.js';

/** Yangi oy invoice'iga o'tgan oy yopilishidan tushadigan tuzatishlar (BR-2). */
export interface MonthAdjustment {
  enrollmentId: string;
  /** Kredit qaysi oydan (o'tgan oy yoki to'xtatishdan oldingi oxirgi hisobli oy). */
  period: string;
  /** BR-5 + BR-9: shu yozilishning yangi oy o'qish qatoridan ayiriladi (manfiy qator yo'q). */
  credit: bigint;
  creditNote: string | null;
  /** BR-8: alohida `penalty` qatori (0 — yo'q). */
  penalty: bigint;
  penaltyNote: string | null;
}

export const prevPeriodOf = (period: string): string => {
  const y = Number(period.slice(0, 4));
  const m = Number(period.slice(5, 7));
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

const nextPeriodOf = (period: string): string => {
  const [y, m] = [Number(period.slice(0, 4)), Number(period.slice(5, 7))];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

const sum = (values: Iterable<bigint>) => [...values].reduce((a, b) => a + b, 0n);

const monthRange = (period: string) => {
  const [y, m] = [Number(period.slice(0, 4)), Number(period.slice(5, 7))];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${period}-01`, to: `${period}-${String(last).padStart(2, '0')}` };
};

/**
 * BR-2 1-qadam — o'tgan oyni yopish: bekor qilingan darslar krediti (BR-5), muzlatish krediti
 * (BR-9), jarima (BR-8, BR-10). Asos — o'tgan oy invoice'ida haqiqatan undirilgan o'qish summasi.
 * Faqat o'qiydi; natija generatorga (2-qadam) beriladi — xato bo'lsa invoice yaratilmaydi.
 */
@Injectable()
export class MonthCloseService {
  constructor(
    @Inject(MonthCloseRepository) private readonly repo: MonthCloseRepository,
    @Inject(SettingsService) private readonly settings: SettingsService,
  ) {}

  /**
   * `active` — yangi qator yoziladigan a'zoliklar: o'tgan oyda hisobi bo'lmagani (guruh
   * to'xtatilgan edi, Q-102) — oxirgi hisobli oyi bo'yicha, kredit yo'qolmaydi. `tx` — hisobni
   * shu tranzaksiyada o'zgartirayotgan chaqiruvchi (T-537).
   */
  async adjustments(
    studentId: string,
    period: string,
    active: readonly string[] = [],
    tx?: Transaction,
  ): Promise<MonthAdjustment[]> {
    const prev = prevPeriodOf(period);
    const recent = await this.repo.prevTuition(studentId, prev, tx);
    const gap = active.filter((id) => !recent.some((r) => r.enrollmentId === id));
    const rows = [...recent, ...(await this.repo.lastTuition(studentId, prev, gap, tx))];
    if (rows.length === 0) return [];
    const base = (await this.settings.getSettings()).penaltyConfig;
    return Promise.all(
      rows.map((r) => this.forEnrollment({ studentId, r, range: monthRange(r.period), base }, tx)),
    );
  }

  /**
   * T-542: `adjustments`, lekin allaqachon berilgan kreditsiz (BR-5 — bir marta). Guruh to'xtab
   * turganda uning krediti keyingi oyda o'quvchining boshqa guruhi qatoridan ayrilgan bo'ladi:
   * o'sha oyda boshqalarga yozilgan kreditning ularning o'z haqidan ortig'i — shu a'zoliklarniki.
   */
  async unspent(
    studentId: string,
    period: string,
    active: readonly string[],
    tx?: Transaction,
  ): Promise<MonthAdjustment[]> {
    const all = await this.adjustments(studentId, period, active, tx);
    const own = all.filter((a) => a.credit > 0n && active.includes(a.enrollmentId));
    const spent = new Map<string, bigint>();
    for (const month of new Set(own.map((a) => nextPeriodOf(a.period)))) {
      const ids = own.filter((a) => nextPeriodOf(a.period) === month).map((a) => a.enrollmentId);
      spent.set(month, await this.spentElsewhere(studentId, month, ids, tx));
    }
    return all.map((a) => {
      const month = nextPeriodOf(a.period);
      const used = own.includes(a) ? (spent.get(month) ?? 0n) : 0n;
      if (used === 0n) return a;
      const take = used < a.credit ? used : a.credit;
      spent.set(month, used - take);
      const credit = a.credit - take;
      return { ...a, credit, creditNote: credit > 0n ? a.creditNote : null };
    });
  }

  creditsWritten(studentId: string, period: string, except: readonly string[], tx?: Transaction) {
    return this.repo.creditsWritten(studentId, period, except, tx);
  }

  private async spentElsewhere(
    studentId: string,
    month: string,
    ids: readonly string[],
    tx?: Transaction,
  ): Promise<bigint> {
    const written = await this.repo.creditsWritten(studentId, month, ids, tx);
    if (sum(written.values()) === 0n) return 0n;
    const due = await this.adjustments(studentId, month, [...written.keys()], tx);
    const others = due.filter((a) => !ids.includes(a.enrollmentId)).map((a) => a.credit);
    const over = sum(written.values()) - sum(others);
    return over > 0n ? over : 0n;
  }

  private async forEnrollment(
    q: { studentId: string; r: PrevTuition; range: { from: string; to: string }; base: unknown },
    tx?: Transaction,
  ): Promise<MonthAdjustment> {
    const { studentId, r, range, base } = q;
    // T-190: undirilgan summa a'zolik boshlangan kundan oy oxirigacha bo'lgan darslar uchun (BR-3);
    // «To'liq oy» (T-532) — oy boshidan, 1-sanadan o'qiganlardek.
    // Kredit — shu oynada va a'zolik tugaguncha bekor qilinganlar (BR-4 — oy to'liq undirilgan).
    const from = billedFrom(r, range.from);
    const until = r.endDate !== null && r.endDate < range.to ? r.endDate : range.to;
    const { total, cancelled } = await this.repo.lessonCounts(r.groupId, from, range.to, until);
    const frozen = await this.repo.frozenLessons({ ...r, from, to: range.to }, tx);
    const lessonCredit = calculateLessonCredit(r.amount, cancelled, total);
    const freezeCredit = calculateFreezeCredit(r.amount, frozen, total);
    const credit = lessonCredit + freezeCredit;
    const notes = [
      cancelled > 0 ? `bekor qilingan ${cancelled} dars` : null,
      frozen > 0 ? `muzlatish ${frozen} dars` : null,
    ].filter(Boolean);
    const penalty = await this.penaltyFor(studentId, r, range, base);
    return {
      enrollmentId: r.enrollmentId,
      period: r.period,
      credit,
      creditNote: credit > 0n ? notes.join(', ') : null,
      penalty: penalty.amount,
      penaltyNote: penalty.note,
    };
  }

  private async penaltyFor(
    studentId: string,
    r: PrevTuition,
    range: { from: string; to: string },
    base: unknown,
  ): Promise<{ amount: bigint; note: string | null }> {
    // Guruh sozlamasi bo'lsa — u ustun (BR-8 "sozlanadi"), aks holda markaz sozlamasi.
    const cfg = PenaltyConfigSchema.safeParse({ ...(base as object), ...(r.penaltyConfig ?? {}) });
    if (!cfg.success || !cfg.data.enabled || cfg.data.penaltyPerLesson <= 0n)
      return { amount: 0n, note: null };
    const c = cfg.data;
    const a = await this.repo.absences({
      studentId,
      groupId: r.groupId,
      ...range,
      lateMin: c.lateThresholdMin,
    });
    const amount = calculatePenalty({
      unexcusedAbsences: a.absent,
      lateCount: a.late,
      threshold: c.absenceThreshold,
      penaltyPerLesson: c.penaltyPerLesson,
    });
    return { amount, note: amount > 0n ? `${a.absent} sababsiz, ${a.late} kech` : null };
  }
}
