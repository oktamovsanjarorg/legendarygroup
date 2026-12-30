import type { ExcelImportView, StoredTestSettings } from '@lg/contracts';
import type { NewTestRow, Transaction } from '@lg/db';
import { type Clock, sectionsFromPoints } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { gradeTest } from '../attempts.logic.js';
import { AttemptsRepository } from '../attempts.repository.js';
import { maxScoreOf } from '../online-tests.logic.js';
import { OnlineTestsRepository } from '../online-tests.repository.js';
import { rowAnswers } from '../paper-answers.service.js';
import type { FileQuestions } from '../score-file/index.js';
import { TestAccessService } from '../test-access.service.js';
import { TestTargetsRepository } from '../test-targets.repository.js';
import { TestsRepository } from '../tests.repository.js';
import { fileIdentity } from '../name-memory.logic.js';
import { type ExcelDraft, ExcelDraftService, expectedOf } from './excel-draft.service.js';
import { kindOfFile } from './excel-import.logic.js';
import { ExcelImportRepository, type ExcelRow } from './excel-import.repository.js';
import { ExcelViewService } from './excel-view.service.js';
import { type NameAnswer, NameMemoryService } from './name-memory.service.js';

interface SaveRow {
  rowNumber: number;
  studentId: string;
  score: number;
  answers: (string | null)[];
  /** Test guruhida emas — xodim tasdiqladi, oluvchilarga qoʻshiladi. */
  added: boolean;
  /** Xodim «Ha, shu bola» dedi — fayldagi ism va kod eslab qolinadi. */
  confirmed: boolean;
}

/** DTM: 90 savol, 189 ball — shkala ham shu (Rasch hisoblanmaydi, BR-53). */
const DTM = { count: 90, milli: 189_000 };

type TestColumns = Pick<
  NewTestRow,
  'title' | 'date' | 'maxScore' | 'mode' | 'questionCount' | 'scale' | 'settings' | 'onlineSections'
>;

function columnsOf(d: ExcelDraft): TestColumns {
  const settings: StoredTestSettings = { paper: kindOfFile(d.file) };
  const base = { title: d.title, date: d.date, settings };
  const q = d.file.questions;
  if (!q)
    return {
      ...base,
      mode: 'offline',
      maxScore: Math.ceil(d.maxScore.value),
      questionCount: null,
      scale: 'percent',
      onlineSections: [],
    };
  const sections = sectionsFromPoints(q.points) ?? [];
  const dtm = q.count === DTM.count && q.points.reduce((a, p) => a + p, 0) === DTM.milli;
  return {
    ...base,
    settings: { ...settings, reveal: 'never', variants: variantsIn(q) },
    mode: 'online',
    maxScore: maxScoreOf(sections),
    questionCount: q.count,
    scale: dtm ? 'dtm189' : 'percent',
    onlineSections: sections,
  };
}

const variantsIn = (q: FileQuestions): number =>
  Math.max(4, ...(q.key ?? []).map((l) => 'abcdef'.indexOf(l) + 1));

function rowsToSave(d: ExcelDraft, accept: ReadonlySet<number>): SaveRow[] {
  const done = new Set(d.row.mapping.savedRows ?? []);
  const answers = new Map(d.file.rows.map((r) => [r.id, r.answers ?? []]));
  const row = (
    from: { rowNumber: number; studentId: string; score: number },
    added: boolean,
    confirmed = false,
  ): SaveRow => ({ ...from, answers: answers.get(from.rowNumber) ?? [], added, confirmed });
  return [
    ...d.preview.matched.map((m) =>
      row({ rowNumber: m.rowNumber, studentId: m.studentId, score: m.score }, m.addToTest === true),
    ),
    ...d.preview.suggested
      .filter((s) => accept.has(s.rowNumber))
      .map((s) =>
        row(
          { rowNumber: s.rowNumber, studentId: s.suggestedStudentId, score: s.score },
          s.why === 'group',
          true,
        ),
      ),
  ].filter((r) => !done.has(r.rowNumber));
}

/** Tasdiqlangan qatorlarning fayldagi ismi va kodi. */
function answersOf(d: ExcelDraft, rows: readonly SaveRow[]): NameAnswer[] {
  const file = new Map(d.file.rows.map((r) => [r.id, r]));
  return rows.flatMap((r) => {
    const from = file.get(r.rowNumber);
    return r.confirmed && from ? [{ file: fileIdentity(from), studentId: r.studentId }] : [];
  });
}

/**
 * T-586: qoralama → test va natijalar, bitta tranzaksiyada. Test ID = qoralama ID va fayl mazmuni boʻyicha qulf:
 * ikki marta bosilsa ham, fayl ikki marta kelsa ham bitta test. Ota-ona va oʻquvchiga hech narsa ketmaydi — test
 * eʼlon qilinmagan holda qoladi (BR-53, FR-GRD-5).
 */
@Injectable()
export class ExcelSaveService {
  constructor(
    @Inject(ExcelImportRepository) private readonly repo: ExcelImportRepository,
    @Inject(ExcelDraftService) private readonly drafts: ExcelDraftService,
    @Inject(ExcelViewService) private readonly views: ExcelViewService,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(NameMemoryService) private readonly memory: NameMemoryService,
  ) {}

  async save(
    actor: RequestUser,
    id: string,
    accept: readonly number[],
    ctx: AuditContext,
  ): Promise<ExcelImportView> {
    const row = await this.drafts.own(actor, id);
    const draft = await this.drafts.compute(actor, row);
    if (draft.needs === 'key' || draft.needs === 'group')
      throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_NOT_READY');
    const rows = rowsToSave(draft, new Set(accept));
    if (rows.length > 0) await this.write(actor, { draft, rows, ctx });
    else if (row.status === 'pending')
      throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_EMPTY');
    return this.views.get(actor, id);
  }

  private async write(
    actor: RequestUser,
    { draft, rows, ctx }: { draft: ExcelDraft; rows: SaveRow[]; ctx: AuditContext },
  ): Promise<void> {
    const { id, mapping } = draft.row;
    const target = await this.targetTest(actor, draft);
    const added = rows.filter((r) => r.added).map((r) => r.studentId);
    const access = target ? await this.access.load(actor, target) : undefined;
    const targets = await this.access.resolveTargets(
      actor,
      { groupIds: draft.groupIds, studentIds: [...draft.studentIds, ...added] },
      access,
    );
    if (access?.test.status === 'published' && access.test.mode === 'offline')
      throw new AppException(HttpStatus.BAD_REQUEST, 'TEST_ALREADY_PUBLISHED');
    await this.tests.transaction(async (tx) => {
      const fresh = await this.repo.lock(tx, id, mapping.hash);
      // Shu orada boshqa bosish (yoki shu faylning ikkinchi nusxasi) saqlab boʻldi.
      if (!fresh || String(fresh.mapping.savedRows) !== String(mapping.savedRows)) return;
      if (fresh.status === 'pending' && (await this.savedMeanwhile(tx, draft, access?.test.id)))
        throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_DUPLICATE');
      const testId = await this.writeTest(tx, actor, { draft, target, targets });
      await this.writeResults(tx, testId, { draft, rows });
      await this.close(tx, { draft, testId, rows });
      const scope = { actor, groupIds: draft.groupIds };
      await this.memory.remember(tx, scope, answersOf(draft, rows), ctx);
      await this.audit.record(
        ctx,
        {
          action: 'test.excel_import',
          entity: 'test',
          entityId: testId,
          after: { rows: rows.length, added: added.length, kind: kindOfFile(draft.file) },
        },
        tx,
      );
    });
  }

  /** Qaysi testga: ilovada ochiq turgan yoki saqlangan; tuzatilgan fayl boʻlsa — avvalgisi; aks holda yangi. */
  private async targetTest(actor: RequestUser, d: ExcelDraft): Promise<string | undefined> {
    const { testId, intoTestId } = d.row.mapping;
    if (testId) return testId;
    if (intoTestId) {
      const { test } = await this.access.load(actor, intoTestId);
      if (!(await this.drafts.canHold(test)))
        throw new AppException(HttpStatus.CONFLICT, 'TEST_HAS_RESULTS');
      return intoTestId;
    }
    if (await this.views.duplicate(actor, d.row.mapping.hash))
      throw new AppException(HttpStatus.CONFLICT, 'EXCEL_IMPORT_DUPLICATE');
    return (await this.views.updatable(actor, d))?.id;
  }

  /** Qulf ichida qayta: shu fayl boshqa qoralamadan aynan shu guruhlarga hozirgina saqlanganmi. */
  private async savedMeanwhile(tx: Transaction, d: ExcelDraft, target?: string): Promise<boolean> {
    const saved = await this.repo.savedTests(d.row.mapping.hash, tx);
    const others = saved.filter((t) => t.id !== target).map((t) => t.id);
    const rows = await this.targets.list(others, tx);
    return rows.some((r) => r.groupId !== null && d.groupIds.includes(r.groupId));
  }

  private async writeTest(
    tx: Transaction,
    actor: RequestUser,
    o: {
      draft: ExcelDraft;
      target: string | undefined;
      targets: Awaited<ReturnType<TestAccessService['resolveTargets']>>;
    },
  ): Promise<string> {
    const { draft, target, targets } = o;
    const { row, file } = draft;
    const columns = columnsOf(draft);
    if (row.status === 'saved' && target) {
      await this.targets.replace(tx, target, targets);
      return target;
    }
    if (target) {
      const { title: _title, date: _date, ...shape } = columns;
      await this.tests.updateTest(target, { ...shape, sections: [] }, tx);
      await this.targets.replace(tx, target, targets);
    } else {
      const base = { id: row.id, branchId: row.branchId, createdBy: actor.id };
      const status = 'draft' as const;
      await this.tests.createTest(tx, { ...base, ...columns, sections: [], status }, targets);
    }
    const testId = target ?? row.id;
    if (file.questions) await this.keys.replaceKey(testId, expectedOf(file.questions), tx);
    return testId;
  }

  /** Savolli faylda — onlayn urinish bilan bir xil baholash (Rasch va tahlil ham shundan); aks holda — ball. */
  private async writeResults(
    tx: Transaction,
    testId: string,
    { draft, rows }: { draft: ExcelDraft; rows: SaveRow[] },
  ): Promise<void> {
    const q = draft.file.questions;
    if (!q) {
      const items = rows.map((r) => ({ ...r, testId, sectionScores: [] }));
      await this.tests.upsertResultsBatch(items, tx);
      return;
    }
    const test = await this.tests.lockTest(tx, testId);
    if (!test) throw new AppException(HttpStatus.NOT_FOUND, 'TEST_NOT_FOUND');
    const key = expectedOf(q).map((expected, i) => ({ q: i + 1, expected }));
    const now = this.clock.now();
    for (const r of rows) {
      const answers = rowAnswers(r.answers);
      const start = { testId, studentId: r.studentId, startedAt: now, deadlineAt: null };
      const attempt = await this.attempts.start(start, tx);
      await this.attempts.finalize(tx, {
        attempt: { ...attempt, answers },
        status: 'submitted',
        submittedAt: now,
        now,
        keyVersion: test.keyVersion,
        graded: gradeTest(test, key, answers),
      });
    }
  }

  private async close(
    tx: Transaction,
    { draft, testId, rows }: { draft: ExcelDraft; testId: string; rows: SaveRow[] },
  ): Promise<void> {
    const row: ExcelRow = draft.row;
    const savedRows = [...(row.mapping.savedRows ?? []), ...rows.map((r) => r.rowNumber)];
    const mapping = { ...row.mapping, testId, savedRows };
    await this.repo.update(
      row.id,
      { status: 'saved', mapping, report: { testId, saved: savedRows.length } },
      tx,
    );
  }
}
