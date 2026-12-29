import {
  ATTEMPT_STATUSES,
  type AttemptAnswers,
  type ExpectedAnswer,
  type OnlineSection,
  type StoredQuestion,
  type StoredTestSettings,
  TEST_MODES,
  TEST_SCALES,
  TEST_STATUSES,
  type TestSection,
  type TestSectionScore,
} from '@lg/contracts';
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, oneOf, primaryUuid, updatedAt } from './common.js';
import { groups } from './groups.js';
import { branches } from './org.js';
import { students } from './students.js';
import { files } from './system.js';
import { users } from './users.js';

export const tests = pgTable(
  'tests',
  {
    id: primaryUuid(),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    /**
     * T-535 (expand): faqat bitta guruhga berilgan test uchun toʻldiriladi (oldingi reliz shuni oʻqiydi);
     * koʻp guruh, tanlangan oʻquvchilar va «hozircha hech kim» — NULL. Kimga ekani — `test_targets`.
     */
    groupId: uuid('group_id').references(() => groups.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    date: date('date').notNull(),
    maxScore: integer('max_score').notNull(),
    sections: jsonb('sections').$type<TestSection[]>().notNull().default([]),
    status: text('status', { enum: TEST_STATUSES }).notNull().default('draft'),
    // T-271 F9 (expand): eski testlar — offline, o'zgarishsiz ishlaydi
    mode: text('mode', { enum: TEST_MODES }).notNull().default('offline'),
    questionCount: integer('question_count'),
    scale: text('scale', { enum: TEST_SCALES }).notNull().default('percent'),
    settings: jsonb('settings').$type<StoredTestSettings>().notNull().default({}),
    /** Onlayn bloklar (savol oralig'i + ball); offline `sections` dan alohida. */
    onlineSections: jsonb('online_sections').$type<OnlineSection[]>().notNull().default([]),
    fileId: uuid('file_id').references(() => files.id, { onDelete: 'set null' }),
    /** F-07: savol matni va variantlari (kalitsiz); to'g'ri javob `test_answer_keys`da. */
    questions: jsonb('questions').$type<StoredQuestion[]>().notNull().default([]),
    keyVersion: integer('key_version').notNull().default(1),
    /** T-541 (BR-53): Rasch hisobi — 1: 50 + 10Z (0070 gacha tugagan testlar, oʻzgarmaydi), 2: hozirgi. */
    raschVersion: smallint('rasch_version').notNull().default(2),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('tests_group_idx').on(t.groupId),
    index('tests_branch_idx').on(t.branchId),
    index('tests_date_idx').on(t.date),
    check('tests_status_check', oneOf(t.status, TEST_STATUSES)),
    check('tests_max_score_check', sql`${t.maxScore} > 0`),
    check('tests_mode_check', oneOf(t.mode, TEST_MODES)),
    check('tests_scale_check', oneOf(t.scale, TEST_SCALES)),
    check(
      'tests_question_count_check',
      sql`${t.questionCount} IS NULL OR ${t.questionCount} BETWEEN 1 AND 200`,
    ),
    check(
      'tests_online_question_count_check',
      sql`${t.mode} <> 'online' OR ${t.questionCount} IS NOT NULL`,
    ),
    check('tests_key_version_check', sql`${t.keyVersion} >= 1`),
    check('tests_rasch_version_check', sql`${t.raschVersion} IN (1, 2)`),
  ],
);

/**
 * T-535: test kimga berilgan — guruh yoki alohida oʻquvchi (aynan bittasi). `tests`ga `group_id` bilan yozilgan
 * qator (oldingi reliz kodi) uchun yozuvni `tests_mirror_group_target` trigger'i qoʻshadi.
 */
export const testTargets = pgTable(
  'test_targets',
  {
    id: primaryUuid(),
    testId: uuid('test_id')
      .notNull()
      .references(() => tests.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id').references(() => groups.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id').references(() => students.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('test_targets_test_group_idx').on(t.testId, t.groupId),
    uniqueIndex('test_targets_test_student_idx').on(t.testId, t.studentId),
    index('test_targets_group_idx').on(t.groupId),
    index('test_targets_student_idx').on(t.studentId),
    check('test_targets_one_check', sql`num_nonnulls(${t.groupId}, ${t.studentId}) = 1`),
  ],
);

export const testResults = pgTable(
  'test_results',
  {
    id: primaryUuid(),
    testId: uuid('test_id')
      .notNull()
      .references(() => tests.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    score: integer('score').notNull(),
    /** T-271 BR-41: onlayn test bali × 1000 (DTM 3.1); `score` — pastga yaxlitlangan butun (eski ekranlar). */
    scoreMilli: bigint('score_milli', { mode: 'bigint' }),
    sectionScores: jsonb('section_scores').$type<TestSectionScore[]>().notNull().default([]),
    version: integer('version').notNull().default(1),
    clientMutationId: uuid('client_mutation_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('test_results_test_student_idx').on(t.testId, t.studentId),
    index('test_results_test_idx').on(t.testId),
    index('test_results_student_idx').on(t.studentId),
    check('test_results_score_check', sql`${t.score} >= 0`),
    check('test_results_score_milli_check', sql`${t.scoreMilli} IS NULL OR ${t.scoreMilli} >= 0`),
  ],
);

/** T-271: savol kaliti. Klientga hech qachon ketmaydi (ADR 0013). */
export const testAnswerKeys = pgTable(
  'test_answer_keys',
  {
    testId: uuid('test_id')
      .notNull()
      .references(() => tests.id, { onDelete: 'cascade' }),
    q: integer('q').notNull(),
    expected: jsonb('expected').$type<ExpectedAnswer>().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.testId, t.q] }),
    check('test_answer_keys_q_check', sql`${t.q} BETWEEN 1 AND 200`),
  ],
);

/** T-271: o'quvchining bitta urinishi (bir test — bir urinish). Vaqtni server hisoblaydi (`deadline_at`). */
export const testAttempts = pgTable(
  'test_attempts',
  {
    id: primaryUuid(),
    testId: uuid('test_id')
      .notNull()
      .references(() => tests.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ATTEMPT_STATUSES }).notNull().default('started'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    deadlineAt: timestamp('deadline_at', { withTimezone: true }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    answers: jsonb('answers').$type<AttemptAnswers>().notNull().default({}),
    /** Avtosaqlash idempotentligi: eskiroq `client_seq` qabul qilinmaydi. */
    clientSeq: integer('client_seq').notNull().default(0),
    keyVersion: integer('key_version'),
    /** `gradeAttempt` natijasi (savollar bo'yicha), topshirilgach. */
    result: jsonb('result'),
    /** T-541 (BR-53): topshirgandagi Rasch bali — keyin kelgan natijalar uni pasaytirmaydi. Kalit oʻzgarsa — qayta. */
    raschScore: numeric('rasch_score', { precision: 3, scale: 1, mode: 'number' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('test_attempts_test_student_idx').on(t.testId, t.studentId),
    index('test_attempts_student_idx').on(t.studentId),
    // Muddat sweeper'i: ochiq urinishlar muddati bo'yicha
    index('test_attempts_open_deadline_idx')
      .on(t.deadlineAt)
      .where(sql`${t.status} = 'started'`),
    check('test_attempts_status_check', oneOf(t.status, ATTEMPT_STATUSES)),
    check('test_attempts_rasch_score_check', sql`${t.raschScore} BETWEEN 0 AND 75`),
    check('test_attempts_client_seq_check', sql`${t.clientSeq} >= 0`),
    check(
      'test_attempts_submitted_check',
      sql`${t.status} = 'started' OR ${t.submittedAt} IS NOT NULL`,
    ),
  ],
);

export const imports = pgTable(
  'imports',
  {
    id: primaryUuid(),
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    kind: text('kind').notNull().default('test_results'),
    fileId: uuid('file_id').references(() => files.id, { onDelete: 'set null' }),
    mapping: jsonb('mapping').notNull().default({}),
    status: text('status').notNull().default('completed'),
    report: jsonb('report').notNull().default({}),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('imports_branch_idx').on(t.branchId),
    index('imports_created_by_idx').on(t.createdBy),
  ],
);

export type TestRow = typeof tests.$inferSelect;
export type NewTestRow = typeof tests.$inferInsert;
export type TestTargetRow = typeof testTargets.$inferSelect;
export type TestResultRow = typeof testResults.$inferSelect;
export type NewTestResultRow = typeof testResults.$inferInsert;
export type TestAnswerKeyRow = typeof testAnswerKeys.$inferSelect;
export type TestAttemptRow = typeof testAttempts.$inferSelect;
export type NewTestAttemptRow = typeof testAttempts.$inferInsert;
export type ImportRow = typeof imports.$inferSelect;
export type NewImportRow = typeof imports.$inferInsert;
