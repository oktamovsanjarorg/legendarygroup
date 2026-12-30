import type { AnswerReveal, AttemptReviewItem, AttemptScoreView } from '@lg/contracts';
import { scoreText, miniappMessages as t } from '@lg/i18n';
import { Section } from '@lg/ui-tg';
import { Ban, CircleCheck, CircleMinus, CircleX } from 'lucide-react';

const m = t.onlineTest;
/** Millipoint satr → «12.5». */
const points = (milli: string) => String(Number(BigInt(milli)) / 1000);

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-surface-alt p-3">
      {icon}
      <span className="text-xl font-bold text-text tabular-nums">{value}</span>
      <span className="text-sm text-text-muted">{label}</span>
    </div>
  );
}

const STATE: Record<AttemptReviewItem['state'], { icon: React.ReactNode; label: string }> = {
  correct: { icon: <CircleCheck className="size-5 text-success" aria-hidden />, label: m.correct },
  wrong: { icon: <CircleX className="size-5 text-danger" aria-hidden />, label: m.wrong },
  blank: { icon: <CircleMinus className="size-5 text-text-muted" aria-hidden />, label: m.blank },
  void: { icon: <Ban className="size-5 text-text-muted" aria-hidden />, label: m.reviewVoid },
};

/** Bitta savol: raqam, sizning javobingiz, toʻgʻrisi va holat belgisi (320 px da sig'adi: matn oʻraladi). */
function ReviewRow({ item }: { item: AttemptReviewItem }) {
  const s = STATE[item.state];
  return (
    <li className="flex items-start gap-3 px-3.5 py-2" aria-label={`${item.q}. ${s.label}`}>
      <span className="w-7 shrink-0 text-text-muted tabular-nums">{item.q}</span>
      <span className="min-w-0 flex-1 break-words text-text">
        <span className="text-text-muted">{m.reviewYours}: </span>
        {item.answer ?? `(${m.reviewBlank})`}
        {item.correct !== null && item.state !== 'correct' ? (
          <>
            <br />
            <span className="text-text-muted">{m.reviewCorrect}: </span>
            {item.correct}
          </>
        ) : null}
      </span>
      <span className="shrink-0" title={s.label}>
        {s.icon}
      </span>
    </li>
  );
}

/** M-STU-08 Test natijasi: ball, foiz, baho va ✅/❌/⬜ soni. */
export function TestResultView({
  title,
  score,
  review = null,
  reveal = 'after_close',
}: {
  title: string;
  score: AttemptScoreView;
  review?: AttemptReviewItem[] | null;
  reveal?: AnswerReveal;
}) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{title}</h1>
      <Section title={m.resultTitle}>
        <div className="flex flex-col items-center gap-1 px-4 py-4">
          <span className="text-4xl font-bold text-text tabular-nums">
            {scoreText(score.percent)}%
          </span>
          <span className="text-text-muted tabular-nums">
            {m.score}: {points(score.rawMilli)} / {points(score.maxMilli)}
            {score.grade ? ` · ${m.grade}: ${score.grade}` : ''}
          </span>
        </div>
      </Section>
      <div className="flex gap-2">
        <Stat
          icon={<CircleCheck className="size-6 text-success" aria-hidden />}
          label={m.correct}
          value={score.correct}
        />
        <Stat
          icon={<CircleX className="size-6 text-danger" aria-hidden />}
          label={m.wrong}
          value={score.wrong}
        />
        <Stat
          icon={<CircleMinus className="size-6 text-text-muted" aria-hidden />}
          label={m.blank}
          value={score.blank}
        />
      </div>
      {review ? (
        <Section title={m.reviewTitle}>
          <ul className="flex flex-col divide-y divide-border">
            {review.map((r) => (
              <ReviewRow key={r.q} item={r} />
            ))}
          </ul>
        </Section>
      ) : reveal === 'after_close' ? (
        <p className="px-4 text-center text-sm text-text-muted">{m.reviewAfterClose}</p>
      ) : null}
    </main>
  );
}
