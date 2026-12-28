import {
  type AnswerKeyView,
  type AnswerReveal,
  ONLINE_TEMPLATES,
  ONLINE_TEST_LIMITS,
  type OnlineTemplate,
  type OnlineTestView,
  type SaveOnlineTestRequest,
  templateSections,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { rangesText, readAnswers, readWritten } from './answer-text.js';
import { keyText, writtenText } from './teacher-online-map.js';
import { targetsOf, type Whom } from './test-whom.js';
import { fromLocalInput, toLocalInput, untilText, whenText } from './test-when.js';

const n = t.newTest;

/** «Yangi test» formasi (T-535): nom, javoblar va «Qoʻshimcha»; fayl va oluvchilar alohida turadi. */
export interface NewTestForm {
  title: string;
  answers: string;
  written: string;
  /** `datetime-local` (Toshkent vaqti); boʻsh — hozir / cheklovsiz. */
  opensAt: string;
  closesAt: string;
  timeLimit: string;
  scoring: OnlineTemplate['id'];
  variants: '4' | '5';
  reveal: AnswerReveal;
}

export const EMPTY_TEST: NewTestForm = {
  title: '',
  answers: '',
  written: '',
  opensAt: '',
  closesAt: '',
  timeLimit: '',
  scoring: 'simple',
  variants: '4',
  reveal: 'after_close',
};

export type FileState = 'none' | 'uploading' | 'ready';

const templateOf = (id: OnlineTemplate['id']) =>
  ONLINE_TEMPLATES.find((x) => x.id === id) ?? (ONLINE_TEMPLATES[0] as OnlineTemplate);

/** Javoblar ostidagi qator: hammasi joyida, nimasi yetishmaydi yoki hali yozilmagan. */
export interface AnswerCheck {
  count: number;
  writtenCount: number;
  state: 'empty' | 'ok' | 'bad';
  text: string;
}

function problemOf(f: NewTestForm): string | null {
  const sheet = readAnswers(f.answers);
  const written = readWritten(f.written, sheet.count);
  if (sheet.bad.length) return n.badAnswer.replace('{list}', sheet.bad.slice(0, 5).join(', '));
  if (sheet.twice.length) return n.twice.replace('{list}', rangesText(sheet.twice));
  if (sheet.count + written.count > ONLINE_TEST_LIMITS.maxQuestions)
    return n.tooMany.replace('{n}', String(ONLINE_TEST_LIMITS.maxQuestions));
  const missing = [...sheet.missing, ...written.missing];
  if (missing.length === 0) return null;
  return missing.length === 1
    ? n.missing.replace('{q}', String(missing[0]))
    : n.missingMany.replace('{list}', rangesText(missing));
}

export function checkAnswers(f: NewTestForm): AnswerCheck {
  const sheet = readAnswers(f.answers);
  const writtenCount = readWritten(f.written, sheet.count).count;
  const count = sheet.count + writtenCount;
  if (sheet.count === 0)
    return f.answers.trim() || writtenCount > 0
      ? { count, writtenCount, state: 'bad', text: n.answersHint }
      : { count: 0, writtenCount: 0, state: 'empty', text: n.answersHint };
  const problem = problemOf(f);
  if (problem) return { count, writtenCount, state: 'bad', text: problem };
  return { count, writtenCount, state: 'ok', text: n.allAnswered.replace('{n}', String(count)) };
}

/** Asosiy tugma: nima qiladi yoki nima yetishmayapti (matn tugmaning oʻzida yoziladi). */
export type NextStep =
  | { kind: 'send'; count: number }
  | { kind: 'save' }
  | { kind: 'whom' }
  | { kind: 'blocked'; text: string };

function settingsProblem(f: NewTestForm, nowMs: number): string | null {
  const limit = Number(f.timeLimit || '1');
  if (limit < 1 || limit > 600) return n.needTime;
  const closes = fromLocalInput(f.closesAt);
  const start = Math.max(nowMs, Date.parse(fromLocalInput(f.opensAt) ?? '') || 0);
  return closes && Date.parse(closes) <= start ? n.badDates : null;
}

function contentProblem(f: NewTestForm, file: FileState, needAll: boolean): string | null {
  if (!f.title.trim()) return n.needName;
  if (file === 'uploading') return n.waitFile;
  if (file === 'none' && needAll) return n.needFile;
  const { state } = checkAnswers(f);
  if (state === 'empty' && needAll) return n.needAnswers;
  return state === 'bad' ? n.fixAnswers : null;
}

export function nextStep(o: {
  form: NewTestForm;
  file: FileState;
  whom: Whom;
  audience: number;
  nowMs: number;
}): NextStep {
  const nobody = o.whom.kind === 'nobody';
  const problem = contentProblem(o.form, o.file, !nobody) ?? settingsProblem(o.form, o.nowMs);
  if (problem) return { kind: 'blocked', text: problem };
  if (o.whom.kind === 'nobody') return { kind: 'save' };
  if (o.whom.groupIds.length + o.whom.studentIds.length === 0) return { kind: 'whom' };
  if (o.audience === 0) return { kind: 'blocked', text: n.emptyAudience };
  return { kind: 'send', count: o.audience };
}

/** Forma → soʻrov. Kalit har doim harflar qatori boʻlib ketadi — server uni aynan shunday oʻqiydi. */
export function toSaveRequest(o: {
  form: NewTestForm;
  fileId: string | null;
  whom: Whom;
  today: string;
  send: boolean;
}): SaveOnlineTestRequest {
  const { form: f } = o;
  const sheet = readAnswers(f.answers);
  const { count, writtenCount, state } = checkAnswers(f);
  const questionCount = Math.max(1, count);
  const tpl = templateOf(f.scoring);
  const opensAt = fromLocalInput(f.opensAt);
  const closesAt = fromLocalInput(f.closesAt);
  return {
    title: f.title.trim(),
    date: f.opensAt.slice(0, 10) || o.today,
    questionCount,
    scale: tpl.scale,
    ...(tpl.blocks.length > 1 ? { sections: templateSections(tpl, questionCount) } : {}),
    settings: {
      variants: Math.max(Number(f.variants), sheet.variants),
      reveal: f.reveal,
      ...(writtenCount ? { writtenCount } : {}),
      ...(f.timeLimit ? { timeLimitMin: Number(f.timeLimit) } : {}),
      ...(opensAt ? { opensAt } : {}),
      ...(closesAt ? { closesAt } : {}),
    },
    targets: targetsOf(o.whom),
    ...(o.fileId ? { fileId: o.fileId } : {}),
    ...(state === 'ok'
      ? {
          key: {
            text: sheet.cells.join(''),
            ...(writtenCount ? { written: f.written.trim() } : {}),
          },
        }
      : {}),
    send: o.send,
  };
}

const scoringOf = (scale: OnlineTestView['scale']): OnlineTemplate['id'] =>
  ONLINE_TEMPLATES.find((x) => x.scale === scale)?.id ?? 'simple';

/** Yuborilmagan test → forma. Javobsiz qoralamada savollar soni shartli (1) — javob maydoni boʻsh. */
export function formOf(test: OnlineTestView, key: AnswerKeyView): NewTestForm {
  const s = test.settings;
  const from = test.questionCount - (s.writtenCount ?? 0) + 1;
  return {
    title: test.title,
    answers: keyText(key),
    written: writtenText(key, from),
    opensAt: toLocalInput(s.plannedAt),
    closesAt: toLocalInput(s.closesAt),
    timeLimit: s.timeLimitMin ? String(s.timeLimitMin) : '',
    scoring: scoringOf(test.scale),
    variants: (s.variants ?? 4) > 4 ? '5' : '4',
    reveal: s.reveal ?? 'after_close',
  };
}

/** «Qoʻshimcha» ostidagi qator: qoʻyilgan cheklovlar yoki «Hozir cheklov yoʻq». */
export function extraSummary(f: NewTestForm, nowMs: number): string {
  const opensAt = fromLocalInput(f.opensAt);
  const closesAt = fromLocalInput(f.closesAt);
  const parts = [
    opensAt ? n.fromTime.replace('{when}', whenText(opensAt, nowMs)) : null,
    closesAt ? untilText(closesAt, nowMs) : null,
    f.timeLimit ? n.minutes.replace('{n}', f.timeLimit) : null,
    f.scoring === 'simple' ? null : n.scorings[f.scoring],
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : n.moreEmpty;
}
