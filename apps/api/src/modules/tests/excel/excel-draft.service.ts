import {
  DEFAULT_BRANCH_ID,
  type ExcelImportView,
  type ExpectedAnswer,
  type ImportPreviewResponse,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import type { OutsideStudent } from '@lg/domain';
import type { Clock } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { TestAccessService } from '../test-access.service.js';
import { buildPreview, knownStudents } from '../test-import.logic.js';
import { assignGroups } from './assign-groups.js';
import { TestsRepository } from '../tests.repository.js';
import { type Grid, readGrids, type ScoreFile } from '../score-file/index.js';
import type { Remembered } from '../name-memory.logic.js';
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
import { type People, ExcelPeopleService } from './excel-people.service.js';
import { fileProblem } from './file-problem.js';
import type { GroupRef } from './group-cover.js';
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
  /** Natija tushadigan guruhlar (aniq qatorlar boʻyicha). */
  groupIds: string[];
  groups: ExcelImportView['groups'];
  /** `intoTestId`: test guruhsiz, tanlangan oʻquvchilarga berilgan boʻlsa. */
  studentIds: string[];
  /** Avval testda bor yoki xodim tanlagan guruhlar — olib tashlanmaydi. */
  seeds: string[];
  groupsOf: ReadonlyMap<string, readonly GroupRef[]>;
  /** Ismsiz faylda: tanlash uchun guruhlar. */
  votes: GroupVote[];
  preview: ImportPreviewResponse;
  needs: ExcelImportView['needs'];
  /** Shu fayl saqlangan test: yetishmaganlar unga qoʻshiladi. */
  append: string | null;
  /** Shu fayl saqlangan va qoʻshadigan hech kim yoʻq. */
  duplicate: { testId: string; title: string } | null;
}

interface Into extends Pick<ExcelDraft, 'title' | 'date' | 'studentIds'> {
  id: string;
  groupIds: string[];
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

interface Reading {
  people: People;
  first: ScoreFile;
  everyone: CodedStudent[];
  title: string;
  date: string;
}

/** Kimga yoziladi: guruhlar oʻquvchilardan aniqlanadi; ismsiz faylda — koʻpchilikdan yoki xodimdan. */
function scopeOf(mapping: ExcelMapping, into: Into | null, r: Reading) {
  const votes = voteGroups(r.first.rows, r.everyone);
  const nameless = r.first.rows.every((row) => !row.name);
  const chosen = into?.groupIds ?? mapping.choice.groupIds;
  const seeds = chosen ?? (nameless ? majority(votes) : []);
  const core = new Set(nameless ? seeds : [...seeds, ...votes.map((v) => v.id)]);
  return { votes: nameless ? votes : [], seeds, core };
}

/** T-586: Excel fayldan qoralama — bot ham, ilova ham shu yerdan oʻqiydi. Har safar qayta hisoblanadi. */
@Injectable()
export class ExcelDraftService {
  constructor(
    @Inject(ExcelImportRepository) private readonly repo: ExcelImportRepository,
    @Inject(ExcelPeopleService) private readonly people: ExcelPeopleService,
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
    const before = await this.savedBefore(row);
    const own = mapping.testId ?? mapping.intoTestId;
    const append = own || !before ? null : before.id;
    const into = await this.intoTest(actor, own ?? append ?? undefined, append !== null);
    const reading = await this.recognise(actor, mapping, into);
    const scope = scopeOf(mapping, into, reading);
    const studentIds = into?.studentIds ?? [];
    const read = await this.match(actor, mapping, {
      ...reading,
      ...scope,
      studentIds,
      maxScore: into?.maxScore,
    });
    const fresh = append ? await this.unsaved(append, read.preview) : read.preview;
    const assigned = assignGroups(fresh, {
      groupsOf: read.groupsOf,
      base: scope.seeds,
      inTest: inTestOf(into, read.groupsOf),
    });
    const draft = {
      row,
      file: read.file,
      title: reading.title,
      date: reading.date,
      maxScore: read.maxScore,
      studentIds,
      seeds: scope.seeds,
      groupsOf: read.groupsOf,
      votes: scope.votes,
      ...assigned,
      append,
      duplicate: repeatOf(before, append, { all: read.preview, fresh }),
    };
    return { ...draft, needs: needsOf(draft) };
  }

  /** Shu mazmundagi fayldan saqlangan (boshqa) test. */
  private async savedBefore(row: ExcelRow): Promise<TestRow | null> {
    if (row.status !== 'pending' || row.mapping.testId) return null;
    const saved = await this.repo.savedTests(row.mapping.hash);
    return saved.find((t) => t.id !== row.mapping.intoTestId) ?? null;
  }

  /** Shu testda natijasi bor oʻquvchilar qayta yozilmaydi. */
  private async unsaved(testId: string, p: ImportPreviewResponse): Promise<ImportPreviewResponse> {
    const results = await this.tests.findTestResultsWithStudents(testId);
    const has = new Set(results.map((r) => r.studentId));
    return {
      ...p,
      matched: p.matched.filter((m) => !has.has(m.studentId)),
      suggested: p.suggested.filter((s) => !has.has(s.suggestedStudentId)),
      unmatched: p.unmatched.filter((u) => !u.candidates?.every((c) => has.has(c.studentId))),
    };
  }

  /** Ikkinchi oʻqish: fayldagi guruhlarning titul kodlari bilan solishtirish. */
  private async match(
    actor: RequestUser,
    mapping: ExcelMapping,
    o: Reading & {
      core: Set<string>;
      seeds: string[];
      studentIds: string[];
      maxScore: number | undefined;
    },
  ) {
    const coded = await this.people.coded(o.people, o.core, teacherSelf(actor));
    const file = await readAs(mapping, coded, o.title);
    const maxScore = maxScoreFor(file, o.maxScore ?? mapping.choice.maxScore);
    const { roster, outside } = split(coded, o.core, new Set(o.studentIds));
    const remembered: Remembered = await this.memory.recall({ actor, groupIds: [...o.core] });
    const test = { date: o.date, maxScore: maxScore.value, sections: [], remembered };
    const all = [...outside, ...o.people.foreign];
    const { exam: _exam, ...preview } = buildPreview(file, test, roster, all);
    const groupsOf = new Map(coded.map((s) => [s.id, s.groups]));
    return { file, maxScore, preview, groupsOf };
  }

  /** Birinchi oʻqish: hamma koʻrinadigan oʻquvchi bilan — guruh, nom va sana shundan bilinadi. */
  private async recognise(
    actor: RequestUser,
    mapping: ExcelMapping,
    into: Into | null,
  ): Promise<Reading> {
    // Ilovada ochiq turgan testning nomi va sanasi — oʻziniki, xodim tanlagani — undan keyin.
    const fixed: { id: string; title?: string; date?: string } = {
      id: NO_TEST,
      ...mapping.choice,
      ...into,
    };
    const today = this.clock.today();
    const day = fixed.date ?? today;
    const load = async (date: string) => {
      const people = await this.people.load(actor, { id: fixed.id, date });
      const groups = people.all.flatMap((s) => s.groups.map((g) => g.id));
      const everyone = await this.people.coded(people, new Set(groups), teacherSelf(actor));
      return { people, everyone };
    };
    const now = await load(day);
    const first = await readAs(mapping, now.everyone, fixed.title ?? '');
    const own = nameOf(first, mapping.fileName, today);
    const named = { title: fixed.title ?? own.title, date: fixed.date ?? own.date };
    // Test kuni oʻqigan, keyin guruhdan ketganlar ham topilsin.
    return { ...(named.date === day ? now : await load(named.date)), first, ...named };
  }

  /** `shared` — boshqa xodim shu fayldan ochgan test; aks holda odatdagi koʻrish ruxsati. */
  private async intoTest(
    actor: RequestUser,
    id: string | undefined,
    shared: boolean,
  ): Promise<Into | null> {
    if (!id) return null;
    const { test, visible } = await (shared
      ? this.access.shared(actor, id)
      : this.access.load(actor, id));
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
}

const teacherSelf = (actor: RequestUser): string[] => (actor.role === 'teacher' ? [actor.id] : []);

/** Kimdir topilgan yoki taklif qilingan qatorlar soni. */
const people = (p: ImportPreviewResponse): number =>
  p.matched.length + p.suggested.length + p.unmatched.filter((u) => u.candidates).length;

/** Testga hozir berilgan oʻquvchi: oʻzi tanlangan yoki guruhi testda. */
const inTestOf =
  (into: Into | null, groupsOf: ReadonlyMap<string, readonly GroupRef[]>) => (id: string) =>
    into !== null &&
    (into.studentIds.includes(id) ||
      (groupsOf.get(id) ?? []).some((g) => into.groupIds.includes(g.id)));

/**
 * Takror fayl: ilovada boshqa test ochiq turgan boʻlsa — har doim; saqlangan testga qoʻshishda — faylda topilgan,
 * lekin natijasi yozilmagan hech kim qolmagan boʻlsa.
 */
function repeatOf(
  before: TestRow | null,
  append: string | null,
  p: { all: ImportPreviewResponse; fresh: ImportPreviewResponse },
): ExcelDraft['duplicate'] {
  if (!before) return null;
  const left = append !== null && people(p.all) > 0 && people(p.fresh) === 0;
  return append === null || left ? { testId: before.id, title: before.title } : null;
}

/** Saqlasa boʻladiganlar — test guruhlari (va tanlangan) oʻquvchilari; qolgani — tashqarida. */
function split(list: CodedStudent[], groupIds: Set<string>, studentIds: Set<string>) {
  const inside = (s: CodedStudent) =>
    !s.archived && (studentIds.has(s.id) || s.groups.some((g) => groupIds.has(g.id)));
  return {
    roster: list.filter(inside),
    outside: list
      .filter((s) => !inside(s))
      .map((s): OutsideStudent & { code: number } => ({
        ...s,
        groups: s.groups.map((g) => g.name),
        canAdd: !s.archived,
      })),
  };
}

function needsOf(d: Omit<ExcelDraft, 'needs'>): ExcelImportView['needs'] {
  const { seeds, studentIds, votes, preview, file } = d;
  if (seeds.length + studentIds.length === 0 && votes.length > 0) return 'group';
  if (people(preview) === 0 && !d.duplicate) return 'students';
  return file.questions?.kind === 'answers' && !file.questions.key ? 'key' : null;
}

/** Fayldagi kalit → `test_answer_keys`; 0/1 faylda har savolning «javobi» — 1. */
export const expectedOf = (q: NonNullable<ScoreFile['questions']>): ExpectedAnswer[] =>
  q.points.map((_, i) =>
    q.kind === 'marks' ? { t: 'numeric', v: 1 } : { t: 'choice', v: q.key?.[i] ?? '' },
  );
