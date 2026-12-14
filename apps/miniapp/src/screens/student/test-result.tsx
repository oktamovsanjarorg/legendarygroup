import type { AttemptScoreView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section } from '@lg/ui-tg';
import { CircleCheck, CircleMinus, CircleX } from 'lucide-react';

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

/** M-STU-08 Test natijasi: ball, foiz, baho va ✅/❌/⬜ soni. */
export function TestResultView({ title, score }: { title: string; score: AttemptScoreView }) {
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-6">
      <h1 className="px-2 text-2xl font-bold text-text">{title}</h1>
      <Section title={m.resultTitle}>
        <div className="flex flex-col items-center gap-1 px-4 py-4">
          <span className="text-4xl font-bold text-text tabular-nums">{score.percent}%</span>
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
    </main>
  );
}
