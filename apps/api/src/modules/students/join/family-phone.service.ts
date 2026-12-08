import { Inject, Injectable } from '@nestjs/common';
import type { BotJoinResult } from '@lg/contracts';
import { type Database, students, studentGuardians, type Transaction } from '@lg/db';
import { and, eq, isNull } from 'drizzle-orm';
import { AuditService } from '../../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { claimGuardianTelegram } from '../../rbac/index.js';
import { ensurePrimary, findOrCreateGuardian } from '../guardian-links.js';
import { closestByName } from './family-phone.js';

type StudentRow = typeof students.$inferSelect;

export interface FamilyInput {
  telegramId: bigint;
  username?: string;
  fullName: string;
  /** Telegram tasdiqlagan, normallashtirilgan. */
  phone: string;
}

/** Qaror: oʻquvchining oʻzi (`student`) yoki farzand(lar)ning ota-onasi (`guardian`). */
export type FamilyMatch =
  | { kind: 'none' }
  | { kind: 'student'; studentId: string }
  | { kind: 'guardian'; children: StudentRow[] };

/**
 * T-231 (Q-133): farzandlarga koʻpincha ota-ona raqami yoziladi; aka-uka bitta guruhda boʻlsa
 * ham raqam bitta. Telegram raqami faol oʻquvchi(lar)ga mos kelsa: ism oʻquvchinikiga mos —
 * oʻquvchi; aks holda — ota-ona, shu raqamdagi barcha farzandlarga birdan ulanadi.
 */
@Injectable()
export class FamilyPhoneService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async match(phone: string, fullName: string): Promise<FamilyMatch> {
    const found = await this.db
      .select()
      .from(students)
      .where(and(eq(students.phone, phone), isNull(students.archivedAt)));
    if (found.length === 0) return { kind: 'none' };
    const me = closestByName(fullName, found);
    if (me) return { kind: 'student', studentId: me.id };
    return { kind: 'guardian', children: found };
  }

  /** Ota-ona yozuvi (raqam boʻyicha topiladi/yaratiladi) → Telegram → har farzandga bogʻlanadi. */
  async linkGuardian(
    input: FamilyInput,
    children: StudentRow[],
  ): Promise<{ res: BotJoinResult; guardianId: string | null }> {
    const names = children.map((c) => c.fullName);
    const linked = await this.db.transaction(async (tx) => {
      const { guardian } = await findOrCreateGuardian(tx, input);
      const id = await claimGuardianTelegram(tx, {
        guardian,
        telegramId: input.telegramId,
        username: input.username ?? null,
        verifiedPhone: input.phone,
      });
      if (!id) return null;
      for (const c of children) await this.attach(tx, c.id, guardian.id);
      await this.audit.record(
        { actorId: id, actorRole: 'guardian', ip: null, userAgent: null, requestId: null },
        {
          action: 'guardian.family_phone_linked',
          entity: 'guardian',
          entityId: guardian.id,
          after: { studentIds: children.map((c) => c.id) },
        },
        tx,
      );
      return guardian.id;
    });
    return linked
      ? { res: { result: 'guardian_linked', children: names }, guardianId: linked }
      : { res: { result: 'in_use' }, guardianId: null };
  }

  private async attach(tx: Transaction, studentId: string, guardianId: string): Promise<void> {
    await tx
      .insert(studentGuardians)
      .values({ studentId, guardianId, relation: 'guardian' })
      .onConflictDoNothing();
    await ensurePrimary(tx, studentId);
  }
}
