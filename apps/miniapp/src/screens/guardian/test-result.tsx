import type { GuardianHardQuestion, GuardianTestResult } from '@lg/contracts';
import { scoreText, formatDateShort, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import { Ban, CircleCheck, CircleMinus, CircleX } from 'lucide-react';

const m = t.testResult;
/** Millipoint satr → «12.5» (faqat koʻrsatish). */
const points = (milli: string) => String(Number(BigInt(milli)) / 1000);

const STATE_ICON: Record<GuardianHardQuestion['state'], React.ReactNode> = {
  correct: <CircleCheck className="size-5 text-success" aria-hidden />,
  wrong: <CircleX className="size-5 text-danger" aria-hidden />,
  blank: <CircleMinus className="size-5 text-text-muted" aria-hidden />,
  void: <Ban className="size-5 text-text-muted" aria-hidden />,
};

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-bg p-3">
      <span className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</span>
      <span className="text-sm text-text-muted">{label}</span>
    </div>
  );
}

function Hardest({ r }: { r: GuardianTestResult }) {
  if (!r.closed) return <p className="px-1 text-sm text-text-muted">{m.hardestAfterClose}</p>;
  if (r.hardest.length === 0) return null;
  return (
    <Section title={m.hardest} footer={m.hardestHint}>
      {r.hardest.map((h) => (
        <ListItem
          key={h.q}
          title={m.question.replace('{q}', String(h.q))}
          subtitle={`${m.groupCorrect.replace('{n}', scoreText(h.correctPct))} · ${m.states[h.state]}`}
          after={STATE_ICON[h.state]}
        />
      ))}
    </Section>
  );
}

/** MG-03 Onlayn test natijasi (T-261): ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi; oʻrin yoʻq (Q-42). */
export function TestResultView({ r }: { r: GuardianTestResult }) {
  const above = r.groupAverage !== null && r.percent >= r.groupAverage;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-xl font-semibold text-text">{r.title}</h1>
        <p className="text-sm text-text-muted">
          {formatDateShort(new Date(`${r.date}T00:00:00+05:00`))}
        </p>
      </header>
      <div className="flex flex-col items-center gap-1 rounded-xl bg-bg p-6">
        <span className="text-5xl font-bold tabular-nums text-text">{scoreText(r.percent)}%</span>
        <span className="text-base text-text-muted">
          {m.score.replace('{score}', points(r.rawMilli)).replace('{max}', points(r.maxMilli))}
        </span>
        {r.groupAverage !== null && (
          <span className={`text-sm ${above ? 'text-success' : 'text-warning'}`}>
            {m.groupAverage.replace('{n}', scoreText(r.groupAverage))} ·{' '}
            {m.participants.replace('{n}', String(r.participants))}
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <Stat label={m.correct} value={r.correct} tone="text-success" />
        <Stat label={m.wrong} value={r.wrong} tone="text-danger" />
        <Stat label={m.blank} value={r.blank} tone="text-text-muted" />
      </div>
      {r.sections.length > 1 && (
        <Section title={m.sections}>
          {r.sections.map((s) => (
            <ListItem
              key={s.id}
              title={s.id}
              subtitle={m.sectionLine
                .replace('{c}', String(s.correct))
                .replace('{w}', String(s.wrong))
                .replace('{b}', String(s.blank))}
              after={<span className="tabular-nums text-text">{scoreText(s.percent)}%</span>}
            />
          ))}
        </Section>
      )}
      <Hardest r={r} />
    </main>
  );
}
