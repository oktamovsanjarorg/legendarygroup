import type { ExcelImportView, ImportPreviewResponse } from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { scorePercent } from '@lg/domain';
import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { RequestUser } from '../../auth/index.js';
import { GroupScopeService, GroupsQueryService } from '../../org/index.js';
import { OnlineTestsRepository } from '../online-tests.repository.js';
import { TeacherTestsRepository } from '../teacher-tests.repository.js';
import { TestAccessService } from '../test-access.service.js';
import { type ExcelDraft, ExcelDraftService } from './excel-draft.service.js';
import { kindOfFile, notesOf } from './excel-import.logic.js';
import { ExcelImportRepository } from './excel-import.repository.js';

const RECENT = 60;
const MAX_KEY_TESTS = 5;

function percents(p: ImportPreviewResponse, max: number) {
  const list = p.matched.map((m) => scorePercent(m.score, max));
  if (list.length === 0) return { average: null, best: null };
  const average = Math.round(list.reduce((a, x) => a + x, 0) / list.length);
  return { average, best: Math.round(Math.max(...list)) };
}

function withoutSaved(p: ImportPreviewResponse, saved: ReadonlySet<number>): ImportPreviewResponse {
  const left = <T extends { rowNumber: number }>(rows: T[]) =>
    rows.filter((r) => !saved.has(r.rowNumber));
  return {
    ...p,
    matched: left(p.matched),
    suggested: left(p.suggested),
    unmatched: left(p.unmatched),
  };
}

/** T-586: qoralamaning xodimga koʻrinadigan holati (bot xabari va ilova sahifasi — bitta manba). */
@Injectable()
export class ExcelViewService {
  constructor(
    @Inject(ExcelImportRepository) private readonly repo: ExcelImportRepository,
    @Inject(ExcelDraftService) private readonly drafts: ExcelDraftService,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TeacherTestsRepository) private readonly tests: TeacherTestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(GroupScopeService) private readonly scope: GroupScopeService,
  ) {}

  async get(actor: RequestUser, id: string): Promise<ExcelImportView> {
    return this.of(actor, await this.drafts.compute(actor, await this.drafts.own(actor, id)));
  }

  async of(actor: RequestUser, d: ExcelDraft): Promise<ExcelImportView> {
    const { row, file, maxScore, preview } = d;
    const { mapping } = row;
    const names = await this.groups.namesOf(d.groupIds);
    const pending = row.status === 'pending';
    const [duplicate, updates, keyTests] = await Promise.all([
      pending ? this.duplicate(actor, mapping.hash) : null,
      pending && !mapping.intoTestId ? this.updatable(actor, d) : undefined,
      d.needs === 'key' ? this.keyTests(actor, file.questions?.count ?? 0) : [],
    ]);
    return {
      id: row.id,
      status: row.status,
      kind: kindOfFile(file),
      fileName: mapping.fileName,
      rowCount: file.rows.length,
      title: d.title,
      date: d.date,
      questionCount: file.questions?.count ?? null,
      maxScore: maxScore.value,
      groups: d.groupIds.map((id) => ({ id, name: names.get(id) ?? '' })),
      groupOptions: d.votes,
      needs: d.needs,
      keyTests,
      notes: notesOf(file, { guessed: maxScore.guessed, updates: updates !== undefined }),
      ...percents(preview, maxScore.value),
      preview: withoutSaved(preview, new Set(mapping.savedRows)),
      testId: mapping.testId ?? null,
      duplicateOf: duplicate && { testId: duplicate.id, title: duplicate.title },
    };
  }

  /** Shu fayldan ochilgan va xodim koʻra oladigan test. */
  async duplicate(actor: RequestUser, hash: string): Promise<TestRow | null> {
    for (const t of await this.repo.savedTests(hash)) if (await this.sees(actor, t.id)) return t;
    return null;
  }

  /**
   * Tuzatilgan fayl qayta yuborildi: oʻsha guruh(lar), nom, sana va tuzilishdagi, hali ota-onaga yuborilmagan
   * Excel testi — yangisi ochilmaydi, natijalari yangilanadi.
   */
  async updatable(actor: RequestUser, d: ExcelDraft): Promise<TestRow | undefined> {
    const kind = kindOfFile(d.file);
    const count = d.file.questions?.count ?? null;
    for (const t of await this.repo.sameNamed(d.title, d.date)) {
      if (t.settings.paper !== kind || (t.questionCount ?? null) !== count) continue;
      const found = await this.access.load(actor, t.id).catch(() => null);
      const ids = found?.visible.flatMap((x) => x.groupId ?? []) ?? [];
      if (
        ids.length > 0 &&
        ids.length === d.groupIds.length &&
        ids.every((g) => d.groupIds.includes(g))
      )
        return t;
    }
    return undefined;
  }

  /** Kaliti toʻliq (hamma savol — bitta variant harfi) va savollar soni mos testlar, yangisi birinchi. */
  private async keyTests(actor: RequestUser, count: number): Promise<ExcelImportView['keyTests']> {
    const scope = this.scope.scopeFor(actor);
    const own =
      scope.kind === 'all'
        ? undefined
        : { id: actor.id, groups: sql`${this.scope.activeAssignments(actor.id)}` };
    const list = await this.tests.list(RECENT, undefined, own);
    const out: ExcelImportView['keyTests'] = [];
    for (const t of list.filter((x) => x.mode === 'online' && x.questionCount === count)) {
      if (out.length === MAX_KEY_TESTS) break;
      if (await this.lettersOf(t)) out.push({ id: t.id, title: t.title, date: t.date });
    }
    return out;
  }

  async lettersOf(t: Pick<TestRow, 'id' | 'questionCount'>): Promise<string[] | null> {
    const key = await this.keys.findKey(t.id);
    const letters = key.flatMap(({ expected: e }) => (e.t === 'choice' && 'v' in e ? [e.v] : []));
    return letters.length > 0 && letters.length === t.questionCount ? letters : null;
  }

  private sees(actor: RequestUser, testId: string): Promise<boolean> {
    return this.access.load(actor, testId).then(
      () => true,
      () => false,
    );
  }
}
