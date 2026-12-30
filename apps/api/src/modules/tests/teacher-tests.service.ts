import type { OnlineTestState, TeacherTestItem, TestAudienceOptions } from '@lg/contracts';
import type { TestRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { stateOf } from './online-tests.logic.js';
import { TeacherTestsRepository, type TestStats } from './teacher-tests.repository.js';
import { TestAccessService } from './test-access.service.js';
import { type TargetRow, targetsView, TestTargetsRepository } from './test-targets.repository.js';

/** Roʻyxat uzunligi: eng yangi testlar; eskisi — «Natijalar» hisobotida. */
const LIST_LIMIT = 200;

/** Qogʻoz test (oddiy yoki Exceldan kelgan) ochilmaydi: natijasi yuborilgan yoki yuborilmagan. */
function listState(t: TestRow, now: Date): OnlineTestState {
  if (t.mode === 'online' && !t.settings.paper) return stateOf(t.settings, now);
  return t.status === 'published' ? 'closed' : 'draft';
}

/** T-535: «Testlar» boʻlimi — guruhga kirmasdan hamma testlar va «Kimga» ekrani uchun tanlov. */
@Injectable()
export class TeacherTestsService {
  constructor(
    @Inject(TeacherTestsRepository) private readonly repo: TeacherTestsRepository,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(GroupScopeService) private readonly groups: GroupScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async list(actor: RequestUser, groupId?: string): Promise<TeacherTestItem[]> {
    if (groupId) await this.groups.assertVisible(actor, groupId);
    const teacher =
      actor.role === 'teacher'
        ? { id: actor.id, groups: sql`${this.groups.activeAssignments(actor.id)}` }
        : undefined;
    const rows = await this.repo.list(LIST_LIMIT, groupId, teacher);
    const ids = rows.map((t) => t.id);
    const today = this.clock.today();
    const limit = this.access.limitFor(
      actor,
      sql`exists (select 1 from tests o_ where o_.id = tt_.test_id and o_.created_by = ${actor.id})`,
    );
    const [roles, targets, audience, stats] = await Promise.all([
      this.repo.rolesOf(actor.id, today),
      this.targets.list(ids),
      this.targets.audienceCounts(ids, { from: today, to: today }, limit),
      this.repo.stats(ids, limit),
    ]);
    const sees = (t: TargetRow, test: TestRow) =>
      !teacher || (t.groupId ? roles.has(t.groupId) : test.createdBy === actor.id);
    return rows.map((test) =>
      this.item(
        test,
        targets.filter((t) => t.testId === test.id && sees(t, test)),
        audience.get(test.id) ?? 0,
        stats.get(test.id),
      ),
    );
  }

  /** «Kimga»: ustozga — bugun biriktirilgan guruhlari, Direktor/Administratorga — hammasi. */
  async options(actor: RequestUser): Promise<TestAudienceOptions> {
    const scope = this.groups.scopeFor(actor);
    const today = this.clock.today();
    const [groups, roles] = await Promise.all([
      this.repo.groups(scope.kind === 'all' ? undefined : scope.where),
      this.repo.rolesOf(actor.id, today),
    ]);
    return {
      groups: groups.map((g) => ({ ...g, role: roles.get(g.id) ?? null })),
      students: await this.targets.membersOf(
        groups.map((g) => g.id),
        today,
      ),
    };
  }

  private item(
    t: TestRow,
    targets: readonly TargetRow[],
    audience: number,
    stats: TestStats | undefined,
  ): TeacherTestItem {
    const view = targetsView(targets);
    return {
      id: t.id,
      title: t.title,
      date: t.date,
      mode: t.mode,
      state: listState(t, this.clock.now()),
      opensAt: t.settings.opensAt ?? null,
      closesAt: t.settings.closesAt ?? null,
      questionCount: t.mode === 'online' ? (t.questionCount ?? 0) : null,
      ...(t.settings.paper ? { paper: true } : {}),
      groups: view.groups,
      students: view.students.length,
      audience,
      submitted: stats?.submitted ?? 0,
      averagePercent: stats?.averagePercent ?? null,
    };
  }
}
