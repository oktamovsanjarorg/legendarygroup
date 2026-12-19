import { Inject, Injectable } from '@nestjs/common';
import { GUARDIAN_INVITE_TTL_DAYS } from '@lg/contracts';
import { students, type Database } from '@lg/db';
import { inArray } from 'drizzle-orm';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import QRCode from 'qrcode';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { pdfText } from '../../common/pdf/pdf-text.js';
import type { RequestUser } from '../auth/index.js';
import { GroupsQueryService } from '../org/index.js';
import { GuardianCoverageService } from './guardian-coverage.service.js';
import { GuardianInvitesService } from './guardian-invites.service.js';

const COLS = 2;
const ROWS = 3;
const PAGE = { w: 595, h: 842 };
const CELL = { w: 260, h: 240, gap: 15 };

interface Card {
  name: string;
  url: string;
}

/**
 * F-01 (Q-9 a): guruh uchun chop etiladigan QR varaq — ota-onasi botda yoʻq har oʻquvchiga bitta
 * karta (oʻz bir martalik havolasi, 7 kun). Varaq har soʻralganda yangi havolalar yaratadi.
 */
@Injectable()
export class GuardianSheetService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(GuardianCoverageService) private readonly coverage: GuardianCoverageService,
    @Inject(GuardianInvitesService) private readonly invites: GuardianInvitesService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
  ) {}

  /** Guruhda ota-onasiz oʻquvchi boʻlmasa — `null` (varaq kerak emas). */
  async build(
    ctx: AuditContext,
    user: RequestUser,
    groupId: string,
  ): Promise<{ pdf: Buffer; count: number; groupName: string } | null> {
    const ids = await this.coverage.missingInGroup(groupId);
    if (ids.length === 0) return null;
    const rows = await this.db
      .select({ id: students.id, fullName: students.fullName })
      .from(students)
      .where(inArray(students.id, ids));
    const names = await this.groups.namesOf([groupId]);
    const groupName = names.get(groupId) ?? '';
    const cards: Card[] = [];
    for (const r of rows.sort((a, b) => a.fullName.localeCompare(b.fullName))) {
      const invite = await this.invites.create(ctx, user, r.id);
      cards.push({ name: r.fullName, url: invite.url });
    }
    return { pdf: await this.render(groupName, cards), count: cards.length, groupName };
  }

  private async render(groupName: string, cards: Card[]): Promise<Buffer> {
    const doc = await PDFDocument.create();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const reg = await doc.embedFont(StandardFonts.Helvetica);
    const perPage = COLS * ROWS;
    for (let i = 0; i < cards.length; i += perPage) {
      const page = doc.addPage([PAGE.w, PAGE.h]);
      page.drawText(pdfText(`${groupName} - ota-onalarni ulash`), {
        x: 40,
        y: PAGE.h - 36,
        size: 14,
        font: bold,
      });
      for (const [k, card] of cards.slice(i, i + perPage).entries()) {
        const x = 30 + (k % COLS) * (CELL.w + CELL.gap);
        const y = PAGE.h - 60 - (Math.floor(k / COLS) + 1) * (CELL.h + CELL.gap) + CELL.gap;
        page.drawRectangle({
          x,
          y,
          width: CELL.w,
          height: CELL.h,
          borderColor: rgb(0.75, 0.75, 0.75),
          borderWidth: 1,
        });
        const qr = await doc.embedPng(
          await QRCode.toBuffer(card.url, { type: 'png', width: 360, margin: 1 }),
        );
        page.drawImage(qr, { x: x + 55, y: y + 58, width: 150, height: 150 });
        page.drawText(pdfText(card.name).slice(0, 34), {
          x: x + 12,
          y: y + 38,
          size: 12,
          font: bold,
        });
        page.drawText(pdfText(`Ota-ona: Telegramda skanerlang (${GUARDIAN_INVITE_TTL_DAYS} kun)`), {
          x: x + 12,
          y: y + 18,
          size: 9,
          font: reg,
        });
      }
    }
    return Buffer.from(await doc.save());
  }
}
