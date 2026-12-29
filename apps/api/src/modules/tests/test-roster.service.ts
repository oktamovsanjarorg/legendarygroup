import type { TestScoreSheet } from '@lg/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { AbsentStudentsService } from '../attendance/index.js';
import type { RequestUser } from '../auth/index.js';
import { TeacherCodesService } from '../students/index.js';
import { type TestAccess, TestAccessService } from './test-access.service.js';

/** Test oluvchilari titul kodi bilan: Excel shabloni, import va ball kiritish varagʻi — bitta roʻyxat. */
@Injectable()
export class TestRosterService {
  constructor(
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TeacherCodesService) private readonly codes: TeacherCodesService,
    @Inject(AbsentStudentsService) private readonly absent: AbsentStudentsService,
  ) {}

  /**
   * Kod (T-128) — testni yaratgan ustozning oʻz kodi (1–999), boʻlmasa umumiy raqam (10001+); diapazonlar
   * kesishmaydi. Ustozga — faqat oʻz guruhlari oʻquvchilari.
   */
  async withCodes(access: TestAccess) {
    const list = await this.access.roster(access);
    const own = await this.codes.codesFor(
      access.test.createdBy,
      list.map((s) => s.id),
    );
    return list.map((s) => ({ ...s, code: own.get(s.id) ?? s.code }));
  }

  /** T-556 (FR-GRD-3): ball kiritish varagʻi. */
  async scoreSheet(actor: RequestUser, testId: string): Promise<TestScoreSheet> {
    const access = await this.access.load(actor, testId);
    const list = await this.withCodes(access);
    const absent = await this.absent.on({
      date: access.test.date,
      studentIds: list.map((s) => s.id),
      groupIds: access.visible.flatMap((t) => t.groupId ?? []),
    });
    return {
      groupNames: access.visible.flatMap((t) => t.groupName ?? []),
      students: list.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        code: s.code,
        absent: absent.has(s.id),
      })),
    };
  }
}
