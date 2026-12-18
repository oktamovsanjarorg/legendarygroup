import type {
  CreateQuestionTestRequest,
  ExpectedAnswer,
  OnlineSection,
  OnlineTestView,
  QuestionImportPreview,
  QuestionImportRequest,
  QuestionInput,
  ReplaceQuestionsRequest,
  TeacherQuestionsView,
} from '@lg/contracts';
import { sectionsFromPoints } from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { GroupScopeService } from '../org/index.js';
import { maxScoreOf } from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { OnlineTestsService } from './online-tests.service.js';
import { MAX_IMPORT_BYTES, parseQuestionFile } from './question-file.js';
import { TestsRepository } from './tests.repository.js';

interface Shape {
  sections: OnlineSection[];
  key: ExpectedAnswer[];
  variants: number;
}

/** Savollar → bo'limlar (ketma-ket bir xil ball), kalit va variantlar soni. */
function shapeOf(questions: readonly QuestionInput[]): Shape {
  const sections = sectionsFromPoints(questions.map((q) => q.pointsMilli));
  if (!sections)
    throw new BadRequestException({
      code: 'SECTIONS_INVALID',
      details: [
        'Turli ballar 12 tadan ortiq guruh hosil qildi: ballarni tartiblab, bir xil qiling.',
      ],
    });
  return {
    sections,
    key: questions.map((q) => ({ t: 'choice' as const, v: q.correct })),
    variants: Math.max(2, ...questions.map((q) => q.options.length)),
  };
}

const toStored = (q: QuestionInput) => ({
  text: q.text,
  options: q.options,
  ...(q.imageFileId ? { imageFileId: q.imageFileId } : {}),
});

/**
 * F-07: savol matni va variantlari bilan onlayn test — import (Excel/CSV/Word), yaratish, bir necha guruhga
 * biriktirish. To'g'ri javob `test_answer_keys`ga yoziladi (baholash dvigateli o'zgarmagan); `tests.questions`
 * da faqat o'quvchiga ko'rinadigan qism.
 */
@Injectable()
export class QuestionTestsService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(OnlineTestsService) private readonly online: OnlineTestsService,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(FilesService) private readonly files: FilesService,
  ) {}

  async preview(req: QuestionImportRequest): Promise<QuestionImportPreview> {
    const buf = Buffer.from(req.fileBase64, 'base64');
    if (buf.length > MAX_IMPORT_BYTES)
      throw new PayloadTooLargeException({ code: 'FILE_TOO_LARGE' });
    const parsed = await parseQuestionFile(req.fileName, buf);
    const questions: QuestionInput[] = parsed.questions;
    const total = questions.reduce((a, q) => a + q.pointsMilli, 0);
    const sectionsOk = sectionsFromPoints(questions.map((q) => q.pointsMilli)) !== null;
    return {
      questions,
      errors: sectionsOk
        ? parsed.errors
        : [
            ...parsed.errors,
            {
              line: 0,
              message: 'Turli ballar 12 tadan ortiq guruh hosil qiladi: ballarni bir xil qiling.',
            },
          ],
      sectionsOk,
      totalPointsMilli: String(total),
    };
  }

  /** Har guruhga alohida test (o'quvchilar natijasi guruh bo'yicha ajralib turadi). */
  async createMany(
    actor: RequestUser,
    branchId: string,
    req: CreateQuestionTestRequest,
  ): Promise<OnlineTestView[]> {
    const groupIds = [...new Set(req.groupIds)];
    for (const g of groupIds) await this.groupScope.assertCanManage(actor, g);
    await this.assertImages(req.questions);
    const shape = shapeOf(req.questions);
    const out: OnlineTestView[] = [];
    for (const groupId of groupIds) {
      const row = await this.tests.createTest({
        branchId,
        groupId,
        title: req.title,
        date: req.date,
        maxScore: maxScoreOf(shape.sections),
        sections: [],
        status: 'draft',
        createdBy: actor.id,
        mode: 'online',
        questionCount: req.questions.length,
        scale: req.scale,
        settings: { ...req.settings, variants: shape.variants },
        onlineSections: shape.sections,
        questions: req.questions.map(toStored),
      });
      await this.keys.replaceKey(row.id, shape.key);
      out.push(await this.online.get(actor, row.id));
    }
    return out;
  }

  async list(actor: RequestUser, id: string): Promise<TeacherQuestionsView> {
    const test = await this.load(actor, id);
    const key = await this.keys.findKey(id);
    const points = (q: number) =>
      Number(test.onlineSections.find((s) => q >= s.from && q <= s.to)?.pointsMilli ?? 1000);
    const questions = test.questions.map((s, i) => {
      const e = key.find((k) => k.q === i + 1)?.expected;
      return {
        ...s,
        correct: e?.t === 'choice' && 'v' in e ? e.v : 'a',
        pointsMilli: points(i + 1),
      };
    });
    return { testId: id, questions, locked: await this.keys.hasAttempts(id) };
  }

  async replace(
    actor: RequestUser,
    id: string,
    req: ReplaceQuestionsRequest,
  ): Promise<OnlineTestView> {
    await this.load(actor, id);
    if (await this.keys.hasAttempts(id)) throw new ConflictException({ code: 'TEST_HAS_ATTEMPTS' });
    await this.assertImages(req.questions);
    const shape = shapeOf(req.questions);
    const row = await this.tests.findTestById(id);
    await this.tests.updateTest(id, {
      questionCount: req.questions.length,
      onlineSections: shape.sections,
      maxScore: maxScoreOf(shape.sections),
      settings: { ...row?.settings, variants: shape.variants },
      questions: req.questions.map(toStored),
    });
    await this.keys.replaceKey(id, shape.key);
    return this.online.get(actor, id);
  }

  private async load(actor: RequestUser, id: string) {
    const test = await this.tests.findTestById(id);
    if (!test || test.mode !== 'online') throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    await this.groupScope.assertCanManage(actor, test.groupId);
    return test;
  }

  /** Savol rasmi faqat `test_paper` maqsadidagi fayl bo'lsin (boshqa fayl o'quvchiga ochilib qolmasin). */
  private async assertImages(questions: readonly QuestionInput[]): Promise<void> {
    for (const id of new Set(questions.flatMap((q) => (q.imageFileId ? [q.imageFileId] : [])))) {
      const f = await this.files.ownership(id);
      if (f?.purpose !== 'test_paper') throw new BadRequestException({ code: 'FILE_INVALID' });
    }
  }
}
