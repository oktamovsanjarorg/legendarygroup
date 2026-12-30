import { type Clock } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { students } from '@lg/db';
import { and, isNull, not, or, type SQL } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import type { RequestUser } from '../../auth/index.js';
import { GroupScopeService } from '../../org/index.js';
import { StudentScopeService } from '../../students/index.js';
import { type DirectoryStudent, ImportStudentsRepository } from '../import-students.repository.js';

/** Excel importi: xodim koʻra oladigan oʻquvchilar (ustozga — oʻziniki va oʻz guruhidan arxivga oʻtganlar). */
@Injectable()
export class ImportDirectoryService {
  constructor(
    @Inject(ImportStudentsRepository) private readonly repo: ImportStudentsRepository,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(GroupScopeService) private readonly groups: GroupScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  load(actor: RequestUser, test: { id: string; date: string }): Promise<DirectoryStudent[]> {
    return this.repo.directory(test, this.clock.today(), this.knownTo(actor));
  }

  /**
   * Ustoz saqlay olmaydigan (boshqa ustozning) oʻquvchilari — faqat ismi solishtiriladi: fayldagi qatorga
   * «boshqa ustozning guruhida» deyish uchun. Guruhi va kodi olinmaydi.
   */
  async foreign(actor: RequestUser, test: { id: string; date: string }) {
    const known = this.knownTo(actor);
    if (!known) return [];
    const where = and(not(known), isNull(students.archivedAt));
    const list = await this.repo.directory(test, this.clock.today(), where);
    return list.map(({ id, fullName }) => ({ id, fullName }));
  }

  /** Cheklovsiz boʻlsa — `undefined`. */
  private knownTo(actor: RequestUser): SQL | undefined {
    const scope = this.scope.scopeFor(actor);
    if (scope.kind === 'all') return undefined;
    return or(scope.where, this.repo.archivedOf(this.groups.activeAssignments(actor.id)));
  }
}
