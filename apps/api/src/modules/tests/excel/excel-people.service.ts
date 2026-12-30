import type { OutsideStudent } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../../auth/index.js';
import { GroupScopeService, GroupsQueryService } from '../../org/index.js';
import { TeacherCodesService } from '../../students/index.js';
import type { DirectoryStudent } from '../import-students.repository.js';
import { TestTargetsRepository } from '../test-targets.repository.js';
import type { CodedStudent } from './excel-import.logic.js';
import { ImportDirectoryService } from './import-directory.service.js';

export interface People {
  /** Xodim saqlay oladiganlar va arxivdagilar; ustozga faqat oʻz guruhlari bilan. */
  all: DirectoryStudent[];
  /** Guruh → asosiy ustozi. */
  mains: Map<string, string>;
  /** Boshqa ustozning oʻquvchilari (faqat ustozga). */
  foreign: (OutsideStudent & { code: number })[];
}

/** Excel importi: kimlar bor va ularning titul kodlari. */
@Injectable()
export class ExcelPeopleService {
  constructor(
    @Inject(ImportDirectoryService) private readonly students: ImportDirectoryService,
    @Inject(TeacherCodesService) private readonly codes: TeacherCodesService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(GroupScopeService) private readonly scope: GroupScopeService,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
  ) {}

  async load(actor: RequestUser, test: { id: string; date: string }): Promise<People> {
    const [all, others, mains] = await Promise.all([
      this.students.load(actor, test).then((list) => this.visibleOnly(actor, list)),
      this.students.foreign(actor, test),
      this.groups.mainTeachers(),
    ]);
    const hidden = { codes: [], code: 0, groups: [], archived: false, canAdd: false };
    return { all, mains, foreign: others.map((s) => ({ ...s, ...hidden, foreign: true })) };
  }

  /** `groupIds` asosiy ustozlarining (va `also`) titul kodlari bilan. */
  async coded(
    people: People,
    groupIds: Iterable<string>,
    also: readonly string[] = [],
  ): Promise<CodedStudent[]> {
    const teachers = [...groupIds].flatMap((g) => people.mains.get(g) ?? []);
    const own = await this.codes.codesOfTeachers([...new Set([...teachers, ...also])]);
    return people.all.map((s) => {
      const extra = own.get(s.id) ?? [];
      return { ...s, code: extra[0] ?? s.code, codes: [...new Set([...extra, s.code])] };
    });
  }

  /** Ustozga oʻquvchining boshqa ustozdagi guruhi koʻrsatilmaydi. */
  private async visibleOnly(actor: RequestUser, list: DirectoryStudent[]) {
    const scope = this.scope.scopeFor(actor);
    if (scope.kind === 'all') return list;
    const ids = [...new Set(list.flatMap((s) => s.groups.map((g) => g.id)))];
    const mine = new Set(await this.targets.visibleGroupIds(ids, scope.where));
    return list.map((s) => ({ ...s, groups: s.groups.filter((g) => mine.has(g.id)) }));
  }
}
