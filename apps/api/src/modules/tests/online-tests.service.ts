import type {
  CreateOnlineTestRequest,
  ExpectedAnswer,
  OnlineTestSettings,
  OnlineTestView,
  SaveOnlineTestRequest,
  SetAnswerKeyRequest,
  StoredTestSettings,
  UpdateOnlineTestRequest,
} from '@lg/contracts';
import type { TestRow, Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { OnlineTestViewService } from './online-test-view.service.js';
import {
  defaultSections,
  keyFromRequest,
  maxScoreOf,
  resizedSections,
  sectionErrors,
  stateOf,
} from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestAccessService } from './test-access.service.js';
import { invalid } from './test-key.service.js';
import { TestSendingService } from './test-sending.service.js';
import { TestsRepository } from './tests.repository.js';

type Fields = Omit<SaveOnlineTestRequest, 'targets'>;

/** Yuborilmagan testda boshlanish vaqti — reja: `opensAt` faqat yuborilganda yoziladi (T-535). */
const draftSettings = (s: OnlineTestSettings | undefined): StoredTestSettings => {
  const { opensAt, ...rest } = s ?? {};
  return opensAt ? { ...rest, plannedAt: opensAt } : rest;
};

/**
 * T-272 (FR-TST-1, ADR 0013), T-535: ustoz onlayn testni yaratadi va saqlaydi. Nom, fayl, kalit, oluvchilar va
 * yuborish — bitta soʻrov va bitta tranzaksiya. Hamma amal `test.manage` + `TestAccessService` doirasi.
 */
@Injectable()
export class OnlineTestsService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly repo: OnlineTestsRepository,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestSendingService) private readonly sending: TestSendingService,
    @Inject(OnlineTestViewService) private readonly views: OnlineTestViewService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(FilesService) private readonly files: FilesService,
  ) {}

  /** Klient `id` bergan boʻlsa — qayta yuborilgan soʻrov oʻsha testni qaytaradi (idempotent). */
  async create(
    actor: RequestUser,
    branchId: string,
    req: CreateOnlineTestRequest,
    ctx: AuditContext,
  ): Promise<OnlineTestView> {
    const targets = await this.access.resolveTargets(
      actor,
      req.targets ?? { groupIds: req.groupId ? [req.groupId] : [], studentIds: [] },
    );
    const { columns, key } = await this.prepare(req);
    const id = await this.tests.transaction(async (tx) => {
      const row = await this.tests.createTest(
        tx,
        {
          ...(req.id ? { id: req.id } : {}),
          ...columns,
          branchId,
          sections: [],
          status: 'draft',
          createdBy: actor.id,
          mode: 'online',
        },
        targets,
      );
      if (!row) return req.id;
      if (key) await this.repo.replaceKey(row.id, key, tx);
      if (req.send) await this.sending.send(tx, row, ctx);
      return row.id;
    });
    if (!id) throw new Error('TEST_CREATE_FAILED');
    return this.views.get(actor, id);
  }

  /** «Yangi test» formasidan qoralamani toʻliq saqlash; yuborilgan testda — 409. */
  async save(
    actor: RequestUser,
    id: string,
    req: SaveOnlineTestRequest,
    ctx: AuditContext,
  ): Promise<OnlineTestView> {
    const access = await this.access.loadOnline(actor, id);
    const targets = await this.access.resolveTargets(actor, req.targets, access);
    const { columns, key } = await this.prepare(req);
    await this.tests.transaction(async (tx) => {
      const test = await this.tests.lockTest(tx, id);
      if (!test) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
      if (stateOf(test.settings, this.clock.now()) !== 'draft')
        throw new ConflictException({ code: 'TEST_ALREADY_SENT' });
      if (await this.repo.hasAttempts(id, tx))
        throw new ConflictException({ code: 'TEST_HAS_ATTEMPTS' });
      const text = test.questions.length;
      if (text > 0 && req.questionCount !== text)
        throw invalid('SECTIONS_INVALID', [`Testda ${text} ta savol matni bor.`]);
      await this.sending.replaceTargets(tx, id, targets);
      await this.repo.replaceKey(id, key ?? [], tx);
      const row = await this.tests.updateTest(id, { ...columns, fileId: req.fileId ?? null }, tx);
      if (row && req.send) await this.sending.send(tx, row, ctx);
    });
    return this.views.get(actor, id);
  }

  get(actor: RequestUser, id: string): Promise<OnlineTestView> {
    return this.views.get(actor, id);
  }

  async update(actor: RequestUser, id: string, req: UpdateOnlineTestRequest) {
    const { test } = await this.access.loadOnline(actor, id);
    const count = req.questionCount ?? test.questionCount ?? 1;
    const shape = req.questionCount !== undefined || req.sections !== undefined;
    if (shape && (await this.repo.hasAttempts(id)))
      throw new ConflictException({ code: 'TEST_HAS_ATTEMPTS' });
    if (req.fileId) await this.assertTestPaper(req.fileId);
    const sent = test.settings.opensAt !== undefined;
    if (sent && req.fileId === null && test.questions.length === 0)
      throw new ConflictException({ code: 'TEST_FILE_REQUIRED' });
    const sections = req.sections ?? resizedSections(test.onlineSections, count);
    const errors = sectionErrors(sections, count);
    if (errors.length) throw invalid('SECTIONS_INVALID', errors);
    await this.tests.transaction(async (tx: Transaction) => {
      await this.tests.updateTest(
        id,
        {
          title: req.title,
          date: req.date,
          questionCount: count,
          scale: req.scale,
          settings: req.settings && this.mergedSettings(test, req.settings),
          onlineSections: sections,
          maxScore: maxScoreOf(sections),
          fileId: req.fileId,
        },
        tx,
      );
      if (count < (test.questionCount ?? count)) await this.repo.trimKey(id, count, tx);
    });
    return this.views.get(actor, id);
  }

  /** Yuborilgan testning boshlanish vaqti va xabar belgisi tahrirda yoʻqolmaydi. */
  private mergedSettings(test: TestRow, next: OnlineTestSettings): StoredTestSettings {
    const { opensAt, notifiedAt, closesAt, paper } = test.settings;
    if (!opensAt) return { ...draftSettings(next), ...(paper ? { paper } : {}) };
    return {
      ...next,
      opensAt,
      ...(notifiedAt ? { notifiedAt } : {}),
      ...(!next.closesAt && closesAt ? { closesAt } : {}),
    };
  }

  /** Soʻrov → ustunlar va tekshirilgan kalit; fayl faqat `test_paper` maqsadidagi. */
  private async prepare(
    req: Fields,
  ): Promise<{ columns: ReturnType<typeof columnsOf>; key: (ExpectedAnswer | null)[] | null }> {
    if (req.fileId) await this.assertTestPaper(req.fileId);
    const columns = columnsOf(req);
    const errors = sectionErrors(columns.onlineSections, req.questionCount);
    if (errors.length) throw invalid('SECTIONS_INVALID', errors);
    return { columns, key: req.key ? this.keyOf(req, req.key) : null };
  }

  private keyOf(req: Fields, key: SetAnswerKeyRequest): (ExpectedAnswer | null)[] {
    const { variants = 4, writtenCount = 0 } = req.settings ?? {};
    const parsed = keyFromRequest(key, req.questionCount, variants, writtenCount);
    if ('errors' in parsed) throw invalid('KEY_INVALID', parsed.errors);
    return parsed.answers;
  }

  /** Testga faqat `test_paper` fayli biriktiriladi (boshqa maqsaddagi fayl oʻquvchiga ochilib qolmasin). */
  private async assertTestPaper(fileId: string): Promise<void> {
    const file = await this.files.ownership(fileId);
    if (file?.purpose !== 'test_paper') throw new BadRequestException({ code: 'FILE_INVALID' });
  }
}

function columnsOf(req: Fields) {
  const onlineSections = req.sections ?? defaultSections(req.questionCount);
  return {
    title: req.title,
    date: req.date,
    questionCount: req.questionCount,
    scale: req.scale,
    settings: draftSettings(req.settings),
    onlineSections,
    maxScore: maxScoreOf(onlineSections),
    fileId: req.fileId,
  };
}
