import type { GuardianHome } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AttendanceService } from '../attendance/index.js';
import type { RequestUser } from '../auth/index.js';
import { BillingService } from '../billing/index.js';
import { ChatViewService } from '../chat/index.js';
import { PermissionsService } from '../rbac/index.js';
import { StudentScopeService } from '../students/index.js';
import { ChildTestsService } from '../tests/index.js';
import { buildAttention } from './guardian-home.logic.js';

/**
 * T-260 (MG-01, §B1): ota-ona «Asosiy» — Diqqat kartasi va oxirgi test bitta soʻrovda.
 * Faqat public servislar orqali (modul chegaralari); doira — `StudentScopeService` (begona — 404).
 */
@Injectable()
export class GuardianHomeService {
  constructor(
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(BillingService) private readonly billing: BillingService,
    @Inject(AttendanceService) private readonly attendance: AttendanceService,
    @Inject(ChildTestsService) private readonly tests: ChildTestsService,
    @Inject(ChatViewService) private readonly chat: ChatViewService,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async home(user: RequestUser, studentId: string): Promise<GuardianHome> {
    // Oʻquvchi oʻz «Bugun» ekraniga ega (M-STU-01); bu — ota-ona (yoki xodim koʻrinishi) ekrani.
    if (user.role === 'student') throw new ForbiddenException({ code: 'FORBIDDEN' });
    const today = this.clock.today();
    // Doira tekshiruvi (begona — 404) maʼlumot soʻrovlari bilan bir vaqtda ketadi: har bir servis
    // oʻzi ham tekshiradi (bir xil tekshiruvlar bitta DB soʻrovga birlashadi), shuning uchun
    // begona oʻquvchida hech narsa qaytmaydi.
    const [, money, todayRows, last, assignedTests, chat] = await Promise.all([
      this.scope.assertVisible(user, studentId),
      this.money(user, studentId),
      this.attendance.getStudentHistory(user, { studentId, from: today, to: today }),
      this.tests.latest(user, studentId),
      this.tests.assigned(user, studentId),
      // Yozishma ota-onaning oʻziniki; xodim koʻrinishida markaz javobi bandi chiqmaydi.
      user.role === 'guardian' ? this.chat.mine(user.id) : { items: [] },
    ]);
    return {
      studentId,
      attention: buildAttention({
        now: this.clock.now(),
        ...money,
        today: todayRows,
        last,
        chat: chat.items,
      }),
      lastTest: last?.test ?? null,
      assignedTests,
    };
  }

  /** Moliyani koʻra olmaydigan xodim (ustoz) — qarz soʻralmaydi (A-9). */
  private async money(user: RequestUser, studentId: string) {
    const perms = await this.permissions.forUser(user.id, user.role, user.pv);
    if (!perms.has('billing.view')) return { debt: null, invoices: [] };
    const [balance, invoices] = await Promise.all([
      this.billing.getStudentBalance(user, studentId),
      this.billing.getInvoices(user, { studentId, limit: 100 }),
    ]);
    return { debt: -balance, invoices };
  }
}
