import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  AttentionQueryInput,
  AttentionResponse,
  JournalQueryInput,
  JournalResponse,
  OverviewQueryInput,
  OverviewResponse,
  StudentResultsQueryInput,
  StudentResultsResponse,
  TestResultsQueryInput,
  TestResultsResponse,
} from '@lg/contracts';
import {
  buildAttention,
  buildJournal,
  buildOverview,
  buildTestReport,
  formatDateToYmd,
  mergeSummaries,
  studentPart,
} from '@lg/domain';
import { resultsMessages as t } from '@lg/i18n';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { PermissionsService } from '../rbac/index.js';
import { StudentScopeService } from '../students/index.js';
import { ResultsDetailRepository } from './results-detail.repository.js';
import { ResultsRepository } from './results.repository.js';

const STAFF = new Set(['director', 'admin', 'teacher']);
const notFound = () => new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

/**
 * «Natijalar» hisobotlari (T-211). Ko'rish doirasi:
 * - jurnal, umumiy, test, e'tibor — Director/Admin hammasi, Ustoz o'z guruhlari (`GroupScope`);
 * - o'quvchi hisoboti — `StudentScope` (ota-ona — o'z farzandi, ustoz — o'z guruhidagi);
 *   ota-onaga ichki izohlar chiqmaydi, ustozga faqat o'z guruhlari qismi.
 * Begona obyekt — 404 (mavjudligi oshkor qilinmaydi).
 */
@Injectable()
export class ResultsService {
  constructor(
    @Inject(ResultsRepository) private readonly repo: ResultsRepository,
    @Inject(ResultsDetailRepository) private readonly detail: ResultsDetailRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
  ) {}

  /** Guruh hisobotlari — `group.view` (fayl endpointi `results.view` bilan ham shu yerdan o'tadi). */
  private async assertGroupReports(user: RequestUser): Promise<void> {
    const perms = await this.permissions.forUser(user.id, user.role, user.pv);
    if (!perms.has('group.view')) throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
  }

  async journal(user: RequestUser, q: JournalQueryInput): Promise<JournalResponse> {
    await this.assertGroupReports(user);
    await this.groupScope.assertVisible(user, q.groupId);
    const [raw] = await this.repo.load([q.groupId], q);
    if (!raw) throw notFound();
    return buildJournal(raw, { from: q.from, to: q.to });
  }

  private async journals(user: RequestUser, p: { from: string; to: string }) {
    await this.assertGroupReports(user);
    const ids = await this.repo.activeGroupIds(this.groupScope.scopeFor(user), p);
    const raws = await this.repo.load(ids, p);
    return raws.map((r) => ({
      journal: buildJournal(r, p),
      teacherId: r.teacherId,
      courseId: r.courseId,
    }));
  }

  async overview(user: RequestUser, q: OverviewQueryInput): Promise<OverviewResponse> {
    const items = await this.journals(user, q);
    return buildOverview(items, { ...q, total: t.total, noTeacher: t.noTeacher });
  }

  async attention(user: RequestUser, q: AttentionQueryInput): Promise<AttentionResponse> {
    const items = await this.journals(user, q);
    return buildAttention(
      items.map((x) => x.journal),
      { from: q.from, to: q.to },
    );
  }

  /** Qoralama test — 404: natijasi hali e'lon qilinmagan. */
  async test(user: RequestUser, q: TestResultsQueryInput): Promise<TestResultsResponse> {
    await this.assertGroupReports(user);
    const raw = await this.detail.test(q.testId);
    if (!raw?.published) throw notFound();
    await this.groupScope.assertVisible(user, raw.groupId);
    return buildTestReport(raw);
  }

  async student(user: RequestUser, q: StudentResultsQueryInput): Promise<StudentResultsResponse> {
    await this.studentScope.assertVisible(user, q.studentId);
    const staff = STAFF.has(user.role);
    const scope = staff ? this.groupScope.scopeFor(user) : ({ kind: 'all' } as const);
    const [student, groupIds, comments] = await Promise.all([
      this.detail.student(q.studentId),
      this.detail.groupsOfStudent(q.studentId, q, scope),
      this.detail.comments(q.studentId, q, !staff),
    ]);
    if (!student) throw notFound();
    const raws = await this.repo.load(groupIds, q, q.studentId);
    const groups = raws.flatMap((r) => {
      const own = comments
        .filter((c) => c.groupId === r.group.id)
        .map((c) => ({ date: formatDateToYmd(c.at), text: c.text, author: c.author }));
      const part = studentPart(buildJournal(r, q), q.studentId, own);
      if (!part) return [];
      // Mijoz talabi: ota-ona test boʻyicha oʻrinni (reytingni) koʻrmaydi.
      return [
        user.role === 'guardian'
          ? { ...part, tests: part.tests.map((x) => ({ ...x, rank: null })) }
          : part,
      ];
    });
    return {
      student,
      from: q.from,
      to: q.to,
      groups,
      overall: mergeSummaries(groups.map((g) => g.summary)),
    };
  }
}
