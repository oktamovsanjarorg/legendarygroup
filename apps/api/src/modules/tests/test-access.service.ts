import type { TestTargets } from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { type Clock, formatDateToYmd } from '@lg/domain';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type SQL, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { StudentScopeService } from '../students/index.js';
import { stateOf } from './online-tests.logic.js';
import {
  type AudienceStudent,
  receiveWindow,
  type TargetRow,
  TestTargetsRepository,
  type Window,
} from './test-targets.repository.js';
import { TestsRepository } from './tests.repository.js';

export interface TestAccess {
  test: TestRow;
  /** Xodim koʻra oladigan oluvchilar; qolgani — `hidden` (oluvchilar oʻzgarganda saqlanib qoladi). */
  visible: TargetRow[];
  hidden: TargetRow[];
  /** Ustozga: `test_targets` qatorlaridan faqat oʻzinikilari; Direktor/Administratorda yoʻq. */
  limit?: SQL;
}

const notFound = () => new NotFoundException({ code: 'TEST_NOT_FOUND' });
const seesAll = (u: RequestUser) => u.role === 'director' || u.role === 'admin';

/**
 * T-535 (Q-62): testni kim koʻradi va boshqaradi.
 * - Direktor/Administrator — hammasi;
 * - ustoz — test guruhlaridan biriga **bugun** biriktirilgan (asosiy yoki yordamchi), yoki testni oʻzi yaratgan va
 *   test hech qaysi guruhga berilmagan («tanlangan oʻquvchilar» yoki «hozircha hech kim»);
 * - boshqalar — 404 (test borligi oshkor qilinmaydi).
 * Test bir nechta ustozning guruhiga berilgan boʻlsa, har biri faqat oʻz guruhi oʻquvchilarini koʻradi.
 */
@Injectable()
export class TestAccessService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(GroupScopeService) private readonly groups: GroupScopeService,
    @Inject(StudentScopeService) private readonly students: StudentScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async load(actor: RequestUser, id: string): Promise<TestAccess> {
    const access = await this.shared(actor, id);
    if (seesAll(actor)) return access;
    const ownAlone =
      access.test.createdBy === actor.id && !access.hidden.some((t) => t.groupId !== null);
    if (!access.visible.some((t) => t.groupId !== null) && !ownAlone) throw notFound();
    return access;
  }

  /**
   * Shu Excel fayldan boshqa xodim ochgan test (T-591): ustozning guruhi hali biriktirilmagan boʻlsa ham, yangi
   * test ochmasdan shunga qoʻshadi. Faqat importda; koʻrish va boshqarish — `load`.
   */
  async shared(actor: RequestUser, id: string): Promise<TestAccess> {
    const test = await this.tests.findTestById(id);
    if (!test) throw notFound();
    const all = await this.targets.list([id]);
    if (seesAll(actor)) return { test, visible: all, hidden: [] };
    if (actor.role !== 'teacher') throw notFound();
    const own = test.createdBy === actor.id;
    const groupIds = all.flatMap((t) => t.groupId ?? []);
    const mine = new Set(await this.visibleGroups(actor, groupIds));
    const sees = (t: TargetRow) => (t.groupId ? mine.has(t.groupId) : own);
    return {
      test,
      visible: all.filter(sees),
      hidden: all.filter((t) => !sees(t)),
      limit: this.limitFor(actor, sql`${own}::boolean`),
    };
  }

  async loadOnline(actor: RequestUser, id: string): Promise<TestAccess> {
    const access = await this.load(actor, id);
    if (access.test.mode !== 'online') throw notFound();
    return access;
  }

  /** `tt_` (test_targets) qatoriga ustoz sharti; `own` — testni shu ustoz yaratganmi. */
  limitFor(actor: RequestUser, own: SQL): SQL | undefined {
    if (seesAll(actor)) return undefined;
    return sql`(tt_.group_id in ${this.groups.activeAssignments(actor.id)}
      or (tt_.student_id is not null and ${own}))`;
  }

  /**
   * Yangi oluvchilar: ustoz faqat bugun biriktirilgan guruhiga va shu guruhlar oʻquvchisiga bera oladi; arxivdagi
   * oʻquvchi — hech kimga. Testda avvaldan bor oluvchi qayta tekshirilmaydi (oʻquvchi guruhdan ketgan boʻlishi mumkin).
   */
  async resolveTargets(
    actor: RequestUser,
    req: TestTargets,
    access?: Pick<TestAccess, 'visible' | 'hidden'>,
  ): Promise<TestTargets> {
    const old = access?.visible ?? [];
    const hidden = access?.hidden ?? [];
    const oldGroups = new Set(old.flatMap((t) => t.groupId ?? []));
    const oldStudents = new Set(old.flatMap((t) => t.studentId ?? []));
    const newGroups = [...new Set(req.groupIds)].filter((g) => !oldGroups.has(g));
    const newStudents = [...new Set(req.studentIds)].filter((s) => !oldStudents.has(s));
    const scope = this.students.scopeFor(actor);
    const [okGroups, okStudents] = await Promise.all([
      this.visibleGroups(actor, newGroups),
      this.targets.visibleStudentIds(newStudents, scope.kind === 'all' ? undefined : scope.where),
    ]);
    if (okGroups.length !== newGroups.length || okStudents.length !== newStudents.length)
      throw new NotFoundException({ code: 'NOT_FOUND' });
    return {
      groupIds: [...new Set([...req.groupIds, ...hidden.flatMap((t) => t.groupId ?? [])])],
      studentIds: [...new Set([...req.studentIds, ...hidden.flatMap((t) => t.studentId ?? [])])],
    };
  }

  /** Test roʻyxati: oddiy testda — shu kuni guruhdagilar; onlaynda — ochiq turgan kunlarda qoʻshilganlar ham. */
  window(test: TestRow): Window {
    const { closesAt } = test.settings;
    const closed = stateOf(test.settings, this.clock.now()) === 'closed' && closesAt;
    return receiveWindow(
      test,
      closed ? formatDateToYmd(new Date(closed)) : null,
      this.clock.today(),
    );
  }

  /** Xodim koʻradigan oluvchilar roʻyxati (arxivdagilarsiz). */
  roster({ test, limit }: TestAccess): Promise<AudienceStudent[]> {
    return this.targets.audience(test.id, { window: this.window(test), limit });
  }

  private visibleGroups(actor: RequestUser, ids: readonly string[]): Promise<string[]> {
    const scope = this.groups.scopeFor(actor);
    return this.targets.visibleGroupIds(ids, scope.kind === 'all' ? undefined : scope.where);
  }
}
