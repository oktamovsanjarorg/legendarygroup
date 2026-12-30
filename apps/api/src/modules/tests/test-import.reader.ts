import type { ImportPreviewResponse } from '@lg/contracts';
import { exactMaxScore, type OutsideStudent } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { TeacherCodesService } from '../students/index.js';
import { assignGroups } from './excel/assign-groups.js';
import { type CodedStudent, voteGroups } from './excel/excel-import.logic.js';
import { ExcelPeopleService, type People } from './excel/excel-people.service.js';
import { fileProblem } from './excel/file-problem.js';
import { NameMemoryService } from './excel/name-memory.service.js';
import { ImportStudentsRepository } from './import-students.repository.js';
import { type Grid, readGrids, type ScoreFile } from './score-file/index.js';
import type { TestAccess } from './test-access.service.js';
import { buildPreview, knownStudents, type RosterStudent } from './test-import.logic.js';
import { TestRosterService } from './test-roster.service.js';

type Listed = Awaited<ReturnType<TestRosterService['withCodes']>>;

/** FR-GRD-4: ilovada ochiq turgan testga yuklangan fayl — kim testda bor, kim guruhi bilan qoʻshiladi. */
@Injectable()
export class TestImportReader {
  constructor(
    @Inject(TestRosterService) private readonly roster: TestRosterService,
    @Inject(ImportStudentsRepository) private readonly directory: ImportStudentsRepository,
    @Inject(TeacherCodesService) private readonly codes: TeacherCodesService,
    @Inject(ExcelPeopleService) private readonly directoryOf: ExcelPeopleService,
    @Inject(NameMemoryService) private readonly memory: NameMemoryService,
  ) {}

  /** Koʻrinadigan oʻquvchilar, testni yaratgan va test guruhlari ustozlarining kodlari bilan. */
  async people(actor: RequestUser, test: TestAccess['test']) {
    const people = await this.directoryOf.load(actor, test);
    const owners = await this.directory.codeOwners(test);
    const groups = people.all.flatMap((s) => s.groups.map((g) => g.id));
    const coded = await this.directoryOf.coded(people, new Set(groups), owners);
    return { people, coded, owners };
  }

  async read(
    actor: RequestUser,
    access: TestAccess,
    grids: readonly Grid[],
  ): Promise<{ preview: ImportPreviewResponse; file: ScoreFile }> {
    const { test } = access;
    const [list, found] = await Promise.all([
      this.roster.withCodes(access),
      this.people(actor, test),
    ]);
    const sections = test.sections.map((s) => s.name);
    const read = (known: readonly CodedStudent[]) =>
      fileProblem(() =>
        readGrids(grids, { sections, title: test.title, known: knownStudents(known) }),
      );
    const votes = voteGroups((await read(found.coded)).rows, found.coded);
    const testGroups = access.visible.flatMap((t) => t.groupId ?? []);
    const core = new Set([...testGroups, ...votes.map((v) => v.id)]);
    const { roster, outside } = await this.split(found, list, core);
    const file = await read(found.coded);
    const remembered = await this.memory.recall({ actor, groupIds: [...core] });
    const rules = { date: test.date, maxScore: exactMaxScore(test), sections: test.sections };
    const preview = buildPreview(file, { ...rules, remembered }, roster, outside);
    const groupsOf = new Map(found.people.all.map((s) => [s.id, s.groups]));
    const inTest = new Set(list.map((s) => s.id));
    const assigned = assignGroups(preview, {
      groupsOf,
      base: testGroups,
      inTest: (id) => inTest.has(id),
    });
    return { preview: assigned.preview, file };
  }

  /** Test roʻyxati va fayldagi guruhlarning oʻquvchilari — saqlasa boʻladi; qolgani — tashqarida. */
  private async split(
    { people, coded, owners }: { people: People; coded: CodedStudent[]; owners: string[] },
    list: Listed,
    core: ReadonlySet<string>,
  ) {
    const own = await this.codes.codesOfTeachers(owners);
    const general = new Map(people.all.map((s) => [s.id, s.code]));
    const listed: RosterStudent[] = list.map(({ id, fullName, code }) => ({
      id,
      fullName,
      code,
      codes: [...new Set([code, general.get(id) ?? code, ...(own.get(id) ?? [])])],
    }));
    const inTest = new Set(list.map((s) => s.id));
    const rest = coded.filter((s) => !inTest.has(s.id));
    const joins = (s: CodedStudent) => !s.archived && s.groups.some((g) => core.has(g.id));
    const outside = rest
      .filter((s) => !joins(s))
      .map((s): OutsideStudent & { code: number } => ({
        ...s,
        groups: s.groups.map((g) => g.name),
        canAdd: !s.archived,
      }));
    return {
      roster: [...listed, ...rest.filter(joins)],
      outside: [...outside, ...people.foreign],
    };
  }
}
