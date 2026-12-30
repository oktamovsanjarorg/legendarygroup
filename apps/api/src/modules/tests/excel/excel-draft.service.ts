import {
  DEFAULT_BRANCH_ID,
  type ExcelImportView,
  type ExpectedAnswer,
  type ImportPreviewResponse,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { GroupScopeService, GroupsQueryService } from '../../org/index.js';
import { TeacherCodesService } from '../../students/index.js';
import { TestAccessService } from '../test-access.service.js';
import { TestTargetsRepository } from '../test-targets.repository.js';
import { buildPreview, knownStudents } from '../test-import.logic.js';
import { TestsRepository } from '../tests.repository.js';
import { type Grid, readGrids, type ScoreFile } from '../score-file/index.js';
import {
  type CodedStudent,
  type GroupVote,
  majority,
  maxScoreFor,
  nameOf,
  voteGroups,
} from './excel-import.logic.js';
import {
  type ExcelMapping,
  ExcelImportRepository,
  type ExcelRow,
} from './excel-import.repository.js';
import { fileProblem } from './file-problem.js';
import { ImportDirectoryService } from './import-directory.service.js';
import { NameMemoryService } from './name-memory.service.js';
import { contentHash, packGrids, unpackGrids } from './packed-grid.js';

/** Hali mavjud boʻlmagan test: roʻyxatda hech bir guruh «test guruhi» emas. */
const NO_TEST = '00000000-0000-0000-0000-000000000000';

/** Fayl va xodim tanlovidan hisoblangan holat: nima, qaysi testga va kimlarga yoziladi. */
export interface ExcelDraft {
  row: ExcelRow;
  file: ScoreFile;
  title: string;
  date: string;
  maxScore: { value: number; guessed: boolean };
  groupIds: string[];
  /** `intoTestId`: test guruhsiz, tanlangan oʻquvchilarga berilgan boʻlsa. */
  studentIds: string[];
  votes: GroupVote[];
  preview: ImportPreviewResponse;
  needs: ExcelImportView['needs'];
}

interface Into extends Pick<ExcelDraft, 'title' | 'date' | 'groupIds' | 'studentIds'> {
  id: string;
  maxScore: number | undefined;
}

const readAs = (mapping: ExcelMapping, coded: CodedStudent[], title: string): Promise<ScoreFile> =>
  fileProblem(() =>
    readGrids(unpackGrids(mapping.grids), {
      sections: [],
      title,
      known: knownStudents(coded),
      key: mapping.choice.key ?? null,
    }),
  );

/** T-586: Excel fayldan qoralama — bot ham, ilova ham shu yerdan oʻqiydi. Har safar qayta hisoblanadi. */
@Injectable()
export class ExcelDraftService {
  constructor(
    @Inject(ExcelImportRepository) private readonly repo: ExcelImportRepository,
    @Inject(ImportDirectoryService) private readonly students: ImportDirectoryService,
    @Inject(TeacherCodesService) private readonly codes: TeacherCodesService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(GroupScopeService) private readonly scope: GroupScopeService,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(NameMemoryService) private readonly memory: NameMemoryService,
  ) {}

  /** Yangi qoralama; shu xodim xuddi shu faylni qayta yuborgan boʻlsa — avvalgisi davom etadi. */
  async open(
    actor: RequestUser,
    f: { grids: readonly Grid[]; fileName: string; into?: string },
  ): Promise<string> {
    const grids = packGrids(f.grids);
    const hash = contentHash(grids);
    const same = f.into ? undefined : await this.repo.pendingSame(hash, actor.id);
    if (same) return same.id;
    const row = await this.repo.insert({
      branchId: DEFAULT_BRANCH_ID,
      createdBy: actor.id,
      mapping: {
        hash,
        fileName: f.fileName.slice(0, 200),
        grids,
        choice: {},
        ...(f.into ? { intoTestId: f.into } : {}),
      },
    });
    return row.id;
  }

  /** Oddiy test savolli faylni qabul qila oladimi: ball kiritilgan testning shkalasi oʻzgarmaydi. */
  async canHold(test: TestRow): Promise<boolean> {
    if (test.mode !== 'offline' || test.status === 'published') return false;
    return (await this.tests.findTestResultsWithStudents(test.id)).length === 0;
  }

  /** Faqat faylni yuborgan xodimga; boshqaga — 404, bekor qilingani — 409. */
  async own(actor: RequestUser, id: string): Promise<ExcelRow> {
    const row = await this.repo.find(id);
    if (!row || row.createdBy !== actor.id)
      throw new AppException(HttpStatus.NOT_FOUND, 'EXCEL_IMPORT_NOT_FOUND');
    if (row.status === 'cancelled')
      throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_CLOSED');
    return row;
  }

  async compute(actor: RequestUser, row: ExcelRow): Promise<ExcelDraft> {
    const { mapping } = row;
    const { choice } = mapping;
    const into = await this.intoTest(actor, mapping.testId ?? mapping.intoTestId);
    const { people, first, named } = await this.recognise(actor, mapping, into);
    const votes = voteGroups(first.rows, people.everyone);
    const groupIds = into?.groupIds ?? choice.groupIds ?? majority(votes);
    const studentIds = into?.studentIds ?? [];
    // Titul kodi har ustozda oʻziniki: solishtirishda faqat shu guruh ustozining (va yuborganning) kodlari.
    const coded = await this.withCodes(people.all, [
      ...groupIds.flatMap((g) => people.mains.get(g) ?? []),
      ...(actor.role === 'teacher' ? [actor.id] : []),
    ]);
    const file = await readAs(mapping, coded, named.title);
    const maxScore = maxScoreFor(file, into?.maxScore ?? choice.maxScore);
    const { roster, outside } = split(coded, new Set(groupIds), new Set(studentIds));
    const remembered = await this.memory.recall({ actor, groupIds });
    const test = { date: named.date, maxScore: maxScore.value, sections: [], remembered };
    const { exam: _exam, ...preview } = buildPreview(file, test, roster, outside);
    const draft = { row, file, ...named, maxScore, groupIds, studentIds, votes, preview };
    return { ...draft, needs: needsOf(draft) };
  }

  /** Birinchi oʻqish: hamma koʻrinadigan oʻquvchi bilan — guruh, nom va sana shundan bilinadi. */
  private async recognise(actor: RequestUser, mapping: ExcelMapping, into: Into | null) {
    // Ilovada ochiq turgan testning nomi va sanasi — oʻziniki, xodim tanlagani — undan keyin.
    const fixed: { id: string; title?: string; date?: string } = {
      id: NO_TEST,
      ...mapping.choice,
      ...into,
    };
    const today = this.clock.today();
    const day = fixed.date ?? today;
    const people = await this.people(actor, { id: fixed.id, date: day });
    const first = await readAs(mapping, people.everyone, fixed.title ?? '');
    const own = nameOf(first, mapping.fileName, today);
    const named = { title: fixed.title ?? own.title, date: fixed.date ?? own.date };
    // Test kuni oʻqigan, keyin guruhdan ketganlar ham topilsin.
    const onDay =
      named.date === day ? people : await this.people(actor, { id: fixed.id, date: named.date });
    return { people: onDay, first, named };
  }

  private async people(actor: RequestUser, test: { id: string; date: string }) {
    const all = await this.visibleOnly(actor, await this.students.load(actor, test));
    const mains = await this.groups.mainTeachers();
    const ids = new Set(all.flatMap((s) => s.groups.map((g) => g.id)));
    const teachers = [...ids].flatMap((g) => mains.get(g) ?? []);
    return { all, mains, everyone: await this.withCodes(all, teachers) };
  }

  private async intoTest(actor: RequestUser, id: string | undefined): Promise<Into | null> {
    if (!id) return null;
    const { test, visible } = await this.access.load(actor, id);
    return {
      id,
      title: test.title,
      date: test.date,
      groupIds: visible.flatMap((t) => t.groupId ?? []),
      studentIds: visible.flatMap((t) => t.studentId ?? []),
      // Savolli faylda ball savollardan; umumiy ballda — testning oʻz chegarasi.
      maxScore: test.mode === 'offline' ? test.maxScore : undefined,
    };
  }

  /** Ustozga oʻquvchining boshqa ustozdagi guruhi koʻrsatilmaydi. */
  private async visibleOnly(
    actor: RequestUser,
    list: Awaited<ReturnType<ImportDirectoryService['load']>>,
  ) {
    const scope = this.scope.scopeFor(actor);
    if (scope.kind === 'all') return list;
    const ids = [...new Set(list.flatMap((s) => s.groups.map((g) => g.id)))];
    const mine = new Set(await this.targets.visibleGroupIds(ids, scope.where));
    return list.map((s) => ({ ...s, groups: s.groups.filter((g) => mine.has(g.id)) }));
  }

  private async withCodes(
    list: Awaited<ReturnType<ImportDirectoryService['load']>>,
    teacherIds: readonly string[],
  ): Promise<CodedStudent[]> {
    const own = await this.codes.codesOfTeachers(teacherIds);
    return list.map((s) => {
      const extra = own.get(s.id) ?? [];
      return { ...s, code: extra[0] ?? s.code, codes: [...new Set([...extra, s.code])] };
    });
  }
}

function split(list: CodedStudent[], groupIds: Set<string>, studentIds: Set<string>) {
  const inTest = (s: CodedStudent) =>
    !s.archived && (studentIds.has(s.id) || s.groups.some((g) => groupIds.has(g.id)));
  return {
    roster: list.filter(inTest),
    outside: list
      .filter((s) => !inTest(s))
      .map((s) => ({ ...s, groups: s.groups.map((g) => g.name), canAdd: !s.archived })),
  };
}

function needsOf(d: Omit<ExcelDraft, 'needs'>): ExcelImportView['needs'] {
  const { groupIds, studentIds, votes, preview, file } = d;
  if (groupIds.length + studentIds.length === 0) return votes.length > 0 ? 'group' : 'students';
  if (preview.matched.length + preview.suggested.length === 0) return 'students';
  return file.questions?.kind === 'answers' && !file.questions.key ? 'key' : null;
}

/** Fayldagi kalit → `test_answer_keys`; 0/1 faylda har savolning «javobi» — 1. */
export const expectedOf = (q: NonNullable<ScoreFile['questions']>): ExpectedAnswer[] =>
  q.points.map((_, i) =>
    q.kind === 'marks' ? { t: 'numeric', v: 1 } : { t: 'choice', v: q.key?.[i] ?? '' },
  );
