import type { AnswerReveal, AttemptReviewItem, AttemptScoreView } from '@lg/contracts';
import { scoreText, miniappMessages as t } from '@lg/i18n';
import { type IconTone, ListItem, Ring, Section, ToneIcon } from '@lg/ui-tg';
import { Ban, Check, type LucideIcon, Minus, X } from 'lucide-react';
import { testTone } from '../../data/results-format.js';
import { dayText } from '../../data/test-when.js';

const m = t.onlineTest;
/** Millipoint satr → «12,5». */
const points = (milli: string) => scoreText(Number(BigInt(milli)) / 1000);

type State = AttemptReviewItem['state'];

const STATE: Record<State, { icon: LucideIcon; tone: IconTone; label: string }> = {
  correct: { icon: Check, tone: 'green', label: m.correct },
  wrong: { icon: X, tone: 'red', label: m.wrong },
  blank: { icon: Minus, tone: 'slate', label: m.blank },
  void: { icon: Ban, tone: 'slate', label: m.reviewVoid },
};

/** Variant harfi katta yoziladi; yozma javob — oʻzicha. */
const shown = (v: string) => (v.length === 1 ? v.toUpperCase() : v);

/** «Javob: A»; xato boʻlsa — belgilangani va toʻgʻrisi (server bergan boʻlsa). */
function answerText(i: AttemptReviewItem): string {
  const mine = i.answer === null ? m.reviewBlank : shown(i.answer);
  const right = i.state === 'correct' || i.correct === null ? null : shown(i.correct);
  if (!right) return m.answerLine.replace('{a}', () => mine);
  if (i.answer === null) return m.blankLine.replace('{b}', () => right);
  return m.wrongLine.replace('{a}', () => mine).replace('{b}', () => right);
}

function ReviewRow({ item }: { item: AttemptReviewItem }) {
  const s = STATE[item.state];
  return (
    <ListItem
      before={
        <span role="img" aria-label={`${item.q}. ${s.label}`}>
          <ToneIcon icon={s.icon} tone={s.tone} />
        </span>
      }
      title={m.questionNo.replace('{q}', String(item.q))}
      subtitle={answerText(item)}
    />
  );
}

/** Ball faqat savollar sonidan farq qilsa (yoki baho boʻlsa) yoziladi. */
function extraLine(s: AttemptScoreView, total: number): string {
  const max = Number(BigInt(s.maxMilli)) / 1000;
  const score = max === total ? '' : `${m.score}: ${points(s.rawMilli)} / ${points(s.maxMilli)}`;
  const grade = s.grade ? `${m.grade}: ${s.grade}` : '';
  return [score, grade].filter(Boolean).join(' · ');
}

/** Javoblar yopiq boʻlsa — nechta xato va javobsiz (noli aytilmaydi). */
function missedLine(s: AttemptScoreView): string {
  return [
    s.wrong > 0 && m.wrongCount.replace('{n}', String(s.wrong)),
    s.blank > 0 && m.skippedCount.replace('{n}', String(s.blank)),
  ]
    .filter(Boolean)
    .join(' · ');
}

/** M-STU-08 Test natijasi (T-610): foiz halqada, ostida har savol ✓ yoki ✕. */
export function TestResultView({
  title,
  submittedAt = null,
  score,
  review = null,
  reveal = 'after_close',
}: {
  title: string;
  submittedAt?: string | null;
  score: AttemptScoreView;
  review?: AttemptReviewItem[] | null;
  reveal?: AnswerReveal;
}) {
  const total = score.correct + score.wrong + score.blank;
  const extra = extraLine(score, total);
  const missed = review ? '' : missedLine(score);
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:max-w-2xl">
      <header className="px-1">
        <h1 className="text-2xl font-bold break-words text-text">{title}</h1>
        {submittedAt && (
          <p className="text-[15px] text-text-muted">
            {m.submittedOn.replace('{day}', dayText(submittedAt))}
          </p>
        )}
      </header>
      <div className="flex flex-col items-center gap-1 rounded-[18px] bg-bg p-4 text-center">
        <Ring
          big
          label={m.correctOf
            .replace('{total}', String(total))
            .replace('{correct}', String(score.correct))}
          text={`${scoreText(score.percent)}%`}
          percent={score.percent}
          tone={testTone(score.percent)}
        />
        {extra && <p className="text-sm text-text-muted tabular-nums">{extra}</p>}
        {missed && <p className="text-sm text-text-muted">{missed}</p>}
      </div>
      {review ? (
        <Section title={m.myAnswers}>
          {review.map((r) => (
            <ReviewRow key={r.q} item={r} />
          ))}
        </Section>
      ) : reveal === 'after_close' ? (
        <p className="px-4 text-center text-sm text-text-muted">{m.reviewAfterClose}</p>
      ) : null}
    </main>
  );
}
