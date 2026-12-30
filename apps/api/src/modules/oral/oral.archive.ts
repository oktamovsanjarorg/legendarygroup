import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  type OralCheckMarkRow,
  type OralCheckRow,
  oralCheckMarks,
  oralChecks,
  type Transaction,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { ArchiveService, type RestoreContext } from '../archive/index.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { assertWindow, canWrite } from './oral-window.js';

type Times = { createdAt: string; updatedAt: string };
interface Stored {
  check: Omit<OralCheckRow, keyof Times> & Times;
  marks: (Omit<OralCheckMarkRow, keyof Times> & Times)[];
}

const revive = <T extends Times>(row: T) => ({
  ...row,
  createdAt: new Date(row.createdAt),
  updatedAt: new Date(row.updatedAt),
});

/** T-605: oʻchirilgan savol-javob belgilari bilan arxivda. */
@Injectable()
export class OralArchive implements OnModuleInit {
  constructor(
    @Inject(ArchiveService) private readonly archive: ArchiveService,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.archive.register(
      'oral_check',
      (payload, at) => this.restore(payload as Stored, at),
      (payload, user) => this.visible(payload as Stored, user),
    );
  }

  put(
    tx: Transaction,
    actorId: string | null,
    rows: { check: OralCheckRow; marks: OralCheckMarkRow[] },
    groupName: string,
  ): Promise<void> {
    return this.archive.put(tx, actorId, {
      kind: 'oral_check',
      entityId: rows.check.id,
      summary: { title: rows.check.topic, detail: groupName, date: rows.check.date },
      payload: rows,
    });
  }

  /** Ustoz faqat oʻz guruhini va tahrir oynasi ochiq sanani koʻradi. */
  private async visible({ check }: Stored, user: RequestUser): Promise<boolean> {
    if (!canWrite(user, check.date, this.clock.now())) return false;
    return this.groupScope.assertVisible(user, check.groupId).then(
      () => true,
      () => false,
    );
  }

  private async restore({ check, marks }: Stored, { tx, user }: RestoreContext): Promise<void> {
    await this.groupScope.assertVisible(user, check.groupId);
    assertWindow(user, check.date, this.clock.now());
    await tx.insert(oralChecks).values(revive(check));
    if (marks.length > 0) await tx.insert(oralCheckMarks).values(marks.map(revive));
  }
}
