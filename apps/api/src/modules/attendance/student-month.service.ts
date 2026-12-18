import type { AttendanceStatus, StudentMonth } from '@lg/contracts';
import { addDays, type Clock, DEFAULT_TIMEZONE, endOfMonth } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { EnrollmentsQueryService } from '../students/index.js';
import { AttendanceRepository } from './attendance.repository.js';
import { buildStudentMonth, type Mark } from './student-month.logic.js';

/** Joriy oyda «keyingi dars» shu kungacha qidiriladi (oy oxirida dars keyingi oyga tushadi). */
const LOOKAHEAD_DAYS = 14;

const HM = new Intl.DateTimeFormat('en-GB', {
  timeZone: DEFAULT_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * R-02a: oʻquvchining oy boʻyicha davomat ketma-ketligi va «hozirgi dars» — oʻquvchi, ota-ona va
 * xodim kartasi uchun bitta soʻrov. Faqat oʻqish; doira — `lessonsOf` ichida (begona — 404).
 */
@Injectable()
export class StudentMonthService {
  constructor(
    @Inject(EnrollmentsQueryService) private readonly enrollments: EnrollmentsQueryService,
    @Inject(AttendanceRepository) private readonly repo: AttendanceRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async month(user: RequestUser, studentId: string, asked?: string): Promise<StudentMonth> {
    const today = this.clock.today();
    const month = asked ?? today.slice(0, 7);
    const from = `${month}-01`;
    const last = endOfMonth(from);
    const ahead = addDays(today, LOOKAHEAD_DAYS);
    const to = month === today.slice(0, 7) && ahead > last ? ahead : last;
    const lessons = await this.enrollments.lessonsOf(user, studentId, { from, to });
    const rows = await this.repo.findStudentAttendance(studentId, from, to);
    const marks = new Map<string, Mark>(
      rows.map((r) => [r.lessonId, { status: r.status as AttendanceStatus, markedAt: r.markedAt }]),
    );
    const nowHm = HM.format(this.clock.now());
    return buildStudentMonth({ studentId, month, today, nowHm, lessons, marks });
  }
}
