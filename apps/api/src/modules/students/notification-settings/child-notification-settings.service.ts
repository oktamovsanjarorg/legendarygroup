import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  CHILD_NOTIFICATION_TYPES,
  type ChildNotificationSettings,
  type UpdateChildNotificationSettingsRequest,
} from '@lg/contracts';
import { type Database, students } from '@lg/db';
import { NOTIFICATION_TITLES_UZ } from '@lg/domain';
import { and, asc, isNull } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { ChildNotificationSettingsService } from '../../notifications/index.js';
import { StudentScopeService } from '../student-scope.service.js';

/**
 * T-266 (C-04): ota-onaning farzand boʻyicha xabar sozlamalari. Faqat ota-ona roli (boshqasi — 403);
 * begona farzand — 404 (scope). Saqlash — notifications moduli orqali.
 */
@Injectable()
export class GuardianNotificationSettingsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(ChildNotificationSettingsService)
    private readonly settings: ChildNotificationSettingsService,
  ) {}

  async get(user: RequestUser): Promise<ChildNotificationSettings> {
    this.assertGuardian(user);
    const scope = this.scope.scopeFor(user);
    const children =
      scope.kind === 'some'
        ? await this.db
            .select({ id: students.id, name: students.fullName })
            .from(students)
            .where(and(scope.where, isNull(students.archivedAt)))
            .orderBy(asc(students.fullName))
        : [];
    const prefs = await this.settings.preferencesOf(
      user.id,
      children.map((c) => c.id),
    );
    return {
      weeklyReportDay: await this.settings.weeklyReportDay(user.id),
      children: children.map((c) => ({
        studentId: c.id,
        studentName: c.name,
        preferences: CHILD_NOTIFICATION_TYPES.map((type) => ({
          type,
          enabled: prefs.get(c.id)?.get(type) ?? true,
          titleUz: NOTIFICATION_TITLES_UZ[type],
        })),
      })),
    };
  }

  async update(
    user: RequestUser,
    body: UpdateChildNotificationSettingsRequest,
  ): Promise<ChildNotificationSettings> {
    this.assertGuardian(user);
    for (const child of body.children ?? []) await this.scope.assertVisible(user, child.studentId);
    for (const child of body.children ?? [])
      for (const type of CHILD_NOTIFICATION_TYPES) {
        const enabled = child.preferences[type];
        if (enabled !== undefined)
          await this.settings.setPreference(user.id, child.studentId, type, enabled);
      }
    if (body.weeklyReportDay !== undefined)
      await this.settings.setWeeklyReportDay(user.id, body.weeklyReportDay);
    return this.get(user);
  }

  private assertGuardian(user: RequestUser): void {
    if (user.role !== 'guardian') throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
  }
}
