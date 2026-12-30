import {
  type BotExcelActionRequest,
  type BotExcelAsk,
  type BotExcelButton,
  type BotExcelFileRequest,
  type BotExcelReply,
  EXCEL_IMPORT_MAX_BYTES,
  type ExcelImportView,
  type RoleCode,
  type UpdateExcelImportRequest,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { errorMessages, testExcelMessages as t } from '@lg/i18n';
import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { type AuditContext, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { EnvService } from '../../config/env.service.js';
import type { RequestUser } from '../auth/index.js';
import { appUrl } from '../notifications/index.js';
import { PermissionsService, StaffDirectoryService } from '../rbac/index.js';
import { ResultsDeliveryService, ResultsService } from '../results/index.js';
import { TelegramFilesService } from '../telegram/index.js';
import { ExcelImportService, PaperReportService, TestAccessService } from '../tests/index.js';
import {
  callback,
  fill,
  leftovers,
  savedTexts,
  short,
  summaryButtons,
  summaryText,
} from './bot-text.js';
import { parseTyped } from './typed-value.js';

/** Kuchlisi birinchi: ruxsat va koʻrish doirasi shu roldan. */
const STAFF: readonly RoleCode[] = ['director', 'admin', 'teacher'];
const MAX_GROUPS = 8;

const reply = (
  text: string | string[],
  buttons: BotExcelButton[][] = [],
  ask?: BotExcelReply['ask'],
): BotExcelReply => ({
  status: 'reply',
  texts: Array.isArray(text) ? text : [text],
  buttons,
  ...(ask ? { ask } : {}),
});

const codeOf = (e: HttpException): string => {
  const body = e.getResponse();
  return typeof body === 'object' && 'code' in body ? String(body.code) : '';
};
const errorText = (e: HttpException): string => {
  const texts: Record<string, string> = { ...errorMessages, ...t.problems };
  return texts[codeOf(e)] ?? errorMessages.INTERNAL_SERVER_ERROR;
};

/**
 * T-586: xodim botga tashlagan Excel fayl. Bot faqat uzatadi (03 §2) — kim ekani, ruxsati, matn va tugmalar shu
 * yerda. Ota-ona va oʻquvchiga bu yerdan hech narsa ketmaydi.
 */
@Injectable()
export class TestExcelBotService {
  private readonly logger = new Logger(TestExcelBotService.name);

  constructor(
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
    @Inject(TelegramFilesService) private readonly telegram: TelegramFilesService,
    @Inject(ExcelImportService) private readonly imports: ExcelImportService,
    @Inject(TestAccessService) private readonly tests: TestAccessService,
    @Inject(ResultsService) private readonly results: ResultsService,
    @Inject(PaperReportService) private readonly paper: PaperReportService,
    @Inject(ResultsDeliveryService) private readonly delivery: ResultsDeliveryService,
    @Inject(EnvService) private readonly env: EnvService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async file(b: BotExcelFileRequest): Promise<BotExcelReply> {
    const actor = await this.actorOf(b.telegramId);
    if (!actor) return { status: 'skip', texts: [], buttons: [] };
    if (/\.xls$/i.test(b.fileName)) return reply(t.oldFormat);
    if (!/\.xlsx$/i.test(b.fileName)) return reply(t.notXlsx);
    if ((b.fileSize ?? 0) > EXCEL_IMPORT_MAX_BYTES) return reply(t.tooBig);
    const buffer = await this.telegram.download(b.fileId);
    if (!buffer) return reply(t.notLoaded);
    if (buffer.length > EXCEL_IMPORT_MAX_BYTES) return reply(t.tooBig);
    return this.guarded(async () =>
      this.show(await this.imports.upload(actor, buffer, b.fileName)),
    );
  }

  async action(b: BotExcelActionRequest): Promise<BotExcelReply> {
    const actor = await this.actorOf(b.telegramId);
    if (!actor) return reply(t.gone);
    return this.guarded(async () => {
      const view = await this.imports.get(actor, b.importId);
      if (view.status === 'saved')
        return b.action === 'files'
          ? reply(await this.sendFiles(actor, view.testId ?? ''))
          : this.saved(actor, view, false);
      return this.pending(actor, view, b);
    });
  }

  private async pending(
    actor: RequestUser,
    v: ExcelImportView,
    b: BotExcelActionRequest,
  ): Promise<BotExcelReply> {
    switch (b.action) {
      case 'cancel':
        await this.imports.cancel(actor, v.id);
        return reply(t.cancelled);
      case 'save': {
        const saved = await this.imports.confirm(actor, v.id, { accept: [] }, this.audit(actor));
        return this.saved(actor, saved, true);
      }
      case 'group':
        return this.group(actor, v, b.arg);
      case 'keytest': {
        const keyTestId = v.keyTests[Number(b.arg)]?.id;
        return keyTestId ? this.update(actor, v.id, { keyTestId }) : this.show(v);
      }
      case 'ask':
        return this.ask(v, b.arg);
      case 'text':
        return this.typed(actor, v, b);
      default:
        return this.show(v);
    }
  }

  private group(actor: RequestUser, v: ExcelImportView, arg = ''): Promise<BotExcelReply> {
    if (arg === 'menu') return Promise.resolve(this.askGroup(v));
    const options = v.groupOptions.slice(0, MAX_GROUPS);
    const chosen = arg === 'all' ? options : options.filter((_, i) => String(i) === arg);
    if (chosen.length === 0) return Promise.resolve(this.show(v));
    return this.update(actor, v.id, { groupIds: chosen.map((g) => g.id) });
  }

  private ask(v: ExcelImportView, arg: string | undefined): BotExcelReply {
    const field: BotExcelAsk = arg === 'max' ? 'max' : 'date';
    return reply(field === 'max' ? t.askMax : t.askDate, [], { importId: v.id, field });
  }

  /** Soʻralgan matn: tushunarsiz boʻlsa — sababi va yana shu savol. */
  private async typed(
    actor: RequestUser,
    v: ExcelImportView,
    b: BotExcelActionRequest,
  ): Promise<BotExcelReply> {
    const field = (b.arg ?? 'date') as BotExcelAsk;
    const again = { importId: v.id, field };
    const value = parseTyped(field, b.text ?? '', this.clock.today());
    if ('error' in value) return reply(value.error, [], again);
    try {
      return this.show(await this.imports.update(actor, v.id, value.patch));
    } catch (e) {
      if (!(e instanceof HttpException) || codeOf(e) !== 'KEY_INVALID') throw e;
      return reply(fill(t.badKey, { n: v.questionCount ?? 0 }), [], again);
    }
  }

  private async update(
    actor: RequestUser,
    id: string,
    patch: UpdateExcelImportRequest,
  ): Promise<BotExcelReply> {
    return this.show(await this.imports.update(actor, id, patch));
  }

  private show(v: ExcelImportView): BotExcelReply {
    const app = [{ text: t.buttons.app, url: this.link(v.id) }];
    if (v.duplicateOf) return reply(fill(t.duplicate, { title: v.duplicateOf.title }), [app]);
    if (v.needs === 'group') return this.askGroup(v);
    if (v.needs === 'key') return this.askKey(v);
    if (v.needs === 'students') return reply(t.noStudents);
    return reply(summaryText(v), summaryButtons(v, this.link(v.id)));
  }

  private askGroup(v: ExcelImportView): BotExcelReply {
    const options = v.groupOptions.slice(0, MAX_GROUPS);
    return reply(fill(t.askGroup, { title: v.title }), [
      ...options.map((g, i) => [
        { text: `${short(g.name)} (${g.count})`, data: callback('group', v.id, i) },
      ]),
      ...(options.length > 1
        ? [[{ text: t.buttons.allGroups, data: callback('group', v.id, 'all') }]]
        : []),
      [{ text: t.buttons.cancel, data: callback('cancel', v.id) }],
    ]);
  }

  private askKey(v: ExcelImportView): BotExcelReply {
    const text = fill(t.askKey, { title: v.title, n: v.questionCount ?? 0 });
    return reply(
      v.keyTests.length > 0 ? `${text}\n${t.askKeyOrTest}` : text,
      [
        ...v.keyTests.map((k, i) => [{ text: short(k.title), data: callback('keytest', v.id, i) }]),
        [{ text: t.buttons.cancel, data: callback('cancel', v.id) }],
      ],
      { importId: v.id, field: 'key' },
    );
  }

  /** Natija jadvali va (saqlanganda) PDF/Excel kartochkasi — ilovadagi «Natijalar» bilan bitta manba. */
  private async saved(
    actor: RequestUser,
    v: ExcelImportView,
    withFiles: boolean,
  ): Promise<BotExcelReply> {
    const testId = v.testId ?? '';
    const { test } = await this.tests.load(actor, testId);
    const [results, report] = await Promise.all([
      this.results.test(actor, { testId }),
      this.paper.of(actor, test),
    ]);
    const left = leftovers(v.preview);
    const texts = savedTexts(results, report, left.unknown.length + left.elsewhere.length);
    const files = withFiles ? [await this.sendFiles(actor, testId)] : [];
    const last = texts.at(-1) ?? '';
    return reply(
      [...texts.slice(0, -1), [last, ...files].join('\n')],
      [
        [{ text: t.buttons.app, url: this.link(v.id) }],
        [{ text: t.buttons.files, data: callback('files', v.id) }],
      ],
    );
  }

  /** Natija saqlanib boʻlgan: fayl ketmasa ham xodim «Saqlandi» ni koʻradi. */
  private async sendFiles(actor: RequestUser, testId: string): Promise<string> {
    try {
      const request = { report: 'test' as const, query: { testId } };
      const { status } = await this.delivery.send(actor, request, this.audit(actor));
      return status === 'queued' ? t.filesSoon : t.filesAlready;
    } catch (err) {
      this.logger.error({ err, testId }, 'Test natijasi fayllari yuborilmadi');
      return t.filesFailed;
    }
  }

  /** Kutilgan xato (fayl buzuq, ruxsat yoʻq, takror) — oʻz matni bilan; qolgani yuqoriga. */
  private async guarded(run: () => Promise<BotExcelReply>): Promise<BotExcelReply> {
    try {
      return await run();
    } catch (e) {
      if (!(e instanceof HttpException) || e.getStatus() >= HttpStatus.INTERNAL_SERVER_ERROR)
        throw e;
      return reply(errorText(e));
    }
  }

  private async actorOf(telegramId: bigint): Promise<RequestUser | null> {
    const user = await this.staff.byTelegram(telegramId);
    const role = user && STAFF.find((r) => user.roles.includes(r));
    if (!user || !role) return null;
    const granted = await this.permissions.forUser(user.id, role, user.pv);
    return granted.has('test.manage') ? { id: user.id, role, sessionId: null, pv: user.pv } : null;
  }

  private audit(actor: RequestUser): AuditContext {
    return { ...SYSTEM_ACTOR, actorId: actor.id, actorRole: actor.role };
  }

  private link(id: string): string {
    return appUrl(this.env.get('TELEGRAM_MINIAPP_URL'), `imp_${id}`);
  }
}
