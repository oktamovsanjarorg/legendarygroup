import type {
  AnswerKeyView,
  CreateOnlineTestRequest,
  OnlineSection,
  OnlineTestSettings,
  OnlineTestView,
  SetAnswerKeyRequest,
  UpdateOnlineTestRequest,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { GroupScopeService } from '../org/index.js';
import { OutboxService } from '../outbox/index.js';
import {
  defaultSections,
  keyFromRequest,
  maxScoreOf,
  sectionErrors,
  stateOf,
} from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestsRepository } from './tests.repository.js';

/** Aniq xatolar (qaysi savol/bo'lim) — javobning `details` maydonida. */
const invalid = (code: string, errors: string[]) =>
  new BadRequestException({ code, details: errors });

/**
 * T-272 (FR-TST-1, ADR 0013): ustoz onlayn testni yaratadi, kalitni kiritadi, ochadi va yopadi. Hamma amal
 * `test.manage` + guruh doirasi (assertCanManage). Kalit faqat shu yerdan va faqat xodimga qaytadi.
 */
@Injectable()
export class OnlineTestsService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly repo: OnlineTestsRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(FilesService) private readonly files: FilesService,
  ) {}

  async create(
    actor: RequestUser,
    branchId: string,
    req: CreateOnlineTestRequest,
  ): Promise<OnlineTestView> {
    await this.groupScope.assertCanManage(actor, req.groupId);
    const sections = req.sections ?? defaultSections(req.questionCount);
    const errors = sectionErrors(sections, req.questionCount);
    if (errors.length) throw invalid('SECTIONS_INVALID', errors);
    const row = await this.tests.createTest({
      branchId,
      groupId: req.groupId,
      title: req.title,
      date: req.date,
      maxScore: maxScoreOf(sections),
      sections: [],
      status: 'draft',
      createdBy: actor.id,
      mode: 'online',
      questionCount: req.questionCount,
      scale: req.scale,
      settings: req.settings ?? {},
      onlineSections: sections,
    });
    return this.view(row, 0);
  }

  async get(actor: RequestUser, id: string): Promise<OnlineTestView> {
    const test = await this.load(actor, id);
    return this.view(test, await this.repo.keyCount(id));
  }

  async update(actor: RequestUser, id: string, req: UpdateOnlineTestRequest) {
    const test = await this.load(actor, id);
    const count = req.questionCount ?? test.questionCount ?? 1;
    const shape = req.questionCount !== undefined || req.sections !== undefined;
    if (shape && (await this.repo.hasAttempts(id)))
      throw new ConflictException({ code: 'TEST_HAS_ATTEMPTS' });
    if (req.fileId) await this.assertTestPaper(req.fileId);
    const sections = req.sections ?? this.resized(test.onlineSections, count);
    const errors = sectionErrors(sections, count);
    if (errors.length) throw invalid('SECTIONS_INVALID', errors);
    const row = await this.tests.updateTest(id, {
      title: req.title,
      date: req.date,
      questionCount: count,
      scale: req.scale,
      settings: req.settings,
      onlineSections: sections,
      maxScore: maxScoreOf(sections),
      fileId: req.fileId,
    });
    if (!row) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    if (count < (test.questionCount ?? count)) await this.repo.trimKey(id, count);
    return this.view(row, await this.repo.keyCount(id));
  }

  /** BR-44: noto'g'ri kalit saqlanmaydi; audit'da kalitning o'zi emas, faqat versiya va soni. */
  async setKey(actor: RequestUser, id: string, req: SetAnswerKeyRequest, ctx: AuditContext) {
    const test = await this.load(actor, id);
    const count = test.questionCount ?? 0;
    const parsed = keyFromRequest(
      req,
      count,
      test.settings.variants ?? 4,
      test.settings.writtenCount ?? 0,
    );
    if ('errors' in parsed) throw invalid('KEY_INVALID', parsed.errors);
    const keyVersion = await this.repo.replaceKey(id, parsed.answers);
    const filled = parsed.answers.filter(Boolean).length;
    await this.audit.record(ctx, {
      action: 'test.key.set',
      entity: 'test',
      entityId: id,
      before: { keyVersion: test.keyVersion },
      after: { keyVersion, filled, questionCount: count },
    });
    await this.keyChanged(id, test.keyVersion, keyVersion);
    return this.view({ ...test, keyVersion }, filled);
  }

  /** T-277 (BR-42): savol bekor qilinadi — hammaga to'liq ball; topshirilganlar qayta baholanadi. */
  async voidQuestion(actor: RequestUser, id: string, q: number, ctx: AuditContext) {
    const test = await this.load(actor, id);
    const count = test.questionCount ?? 0;
    if (q < 1 || q > count)
      throw invalid('KEY_INVALID', [`Savol raqami 1..${count} oraligʻida boʻlsin.`]);
    const rows = await this.repo.findKey(id);
    const answers = Array.from({ length: count }, (_, i) =>
      i + 1 === q ? ({ t: 'void' } as const) : (rows.find((r) => r.q === i + 1)?.expected ?? null),
    );
    const keyVersion = await this.repo.replaceKey(id, answers);
    await this.audit.record(ctx, {
      action: 'test.question.void',
      entity: 'test',
      entityId: id,
      before: {
        keyVersion: test.keyVersion,
        q,
        expected: rows.find((r) => r.q === q)?.expected ?? null,
      },
      after: { keyVersion, q },
    });
    await this.keyChanged(id, test.keyVersion, keyVersion);
    return this.view({ ...test, keyVersion }, answers.filter(Boolean).length);
  }

  /** BR-46: kalit versiyasi oshgan bo'lsa — qayta baholash (worker, idempotent). */
  private async keyChanged(testId: string, before: number, keyVersion: number) {
    if (keyVersion > before)
      await this.outbox.publish('OnlineTestKeyChanged', { testId, keyVersion });
  }

  async getKey(actor: RequestUser, id: string): Promise<AnswerKeyView> {
    const test = await this.load(actor, id);
    const rows = await this.repo.findKey(id);
    const answers = Array.from(
      { length: test.questionCount ?? 0 },
      (_, i) => rows.find((r) => r.q === i + 1)?.expected ?? null,
    );
    return { testId: id, keyVersion: test.keyVersion, answers };
  }

  /** Kalit to'liq bo'lmasa ochilmaydi. Ochiq testni qayta ochish — o'zgarishsiz (event takrorlanmaydi). */
  async open(actor: RequestUser, id: string): Promise<OnlineTestView> {
    const test = await this.load(actor, id);
    const keyCount = await this.repo.keyCount(id);
    if (keyCount !== test.questionCount)
      throw new ConflictException({ code: 'KEY_INCOMPLETE', details: { keyCount } });
    const now = this.clock.now();
    if (stateOf(test.settings, now) === 'open') return this.view(test, keyCount);
    const { closesAt } = test.settings;
    const stillOpen = closesAt && Date.parse(closesAt) > now.getTime() ? { closesAt } : {};
    const settings = {
      ...test.settings,
      closesAt: undefined,
      ...stillOpen,
      opensAt: now.toISOString(),
    };
    const row = await this.save(id, settings);
    await this.outbox.publish('OnlineTestOpened', {
      testId: id,
      groupId: row.groupId,
      title: row.title,
      closesAt: settings.closesAt ?? null,
    });
    return this.view(row, keyCount);
  }

  async close(actor: RequestUser, id: string): Promise<OnlineTestView> {
    const test = await this.load(actor, id);
    const now = this.clock.now();
    const state = stateOf(test.settings, now);
    if (state === 'draft') throw new ConflictException({ code: 'TEST_NOT_OPEN' });
    const keyCount = await this.repo.keyCount(id);
    if (state === 'closed') return this.view(test, keyCount);
    return this.view(
      await this.save(id, { ...test.settings, closesAt: now.toISOString() }),
      keyCount,
    );
  }

  private async save(id: string, settings: Partial<OnlineTestSettings>): Promise<TestRow> {
    const row = await this.tests.updateTest(id, { settings });
    if (!row) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    return row;
  }

  /** Savollar soni o'zgarsa: bitta bo'limli test o'z-o'zidan kengayadi; bir nechta bo'lim — ustoz beradi. */
  private resized(sections: OnlineSection[], count: number): OnlineSection[] {
    const [only] = sections;
    return sections.length === 1 && only ? [{ ...only, from: 1, to: count }] : sections;
  }

  private async load(actor: RequestUser, id: string): Promise<TestRow> {
    const test = await this.tests.findTestById(id);
    if (!test || test.mode !== 'online') throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    await this.groupScope.assertCanManage(actor, test.groupId);
    return test;
  }

  private view(t: TestRow, keyCount: number): OnlineTestView {
    return {
      id: t.id,
      groupId: t.groupId,
      title: t.title,
      date: t.date,
      mode: 'online',
      questionCount: t.questionCount ?? 0,
      scale: t.scale,
      settings: t.settings,
      sections: t.onlineSections,
      fileId: t.fileId,
      keyVersion: t.keyVersion,
      keyCount,
      state: stateOf(t.settings, this.clock.now()),
    };
  }

  /** Testga faqat `test_paper` fayli biriktiriladi (boshqa maqsaddagi fayl oʻquvchiga ochilib qolmasin). */
  private async assertTestPaper(fileId: string): Promise<void> {
    const file = await this.files.ownership(fileId);
    if (file?.purpose !== 'test_paper') throw new BadRequestException({ code: 'FILE_INVALID' });
  }
}
