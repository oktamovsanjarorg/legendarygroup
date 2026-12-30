import type { GuardianHardQuestion, GuardianTestResult } from '@lg/contracts';
import { scoreText, miniappMessages as t } from '@lg/i18n';
import { HeroCard, ListItem, Section } from '@lg/ui-tg';
import { Ban, CircleCheck, CircleMinus, CircleX } from 'lucide-react';
import { dayText } from '../../data/test-when.js';

const m = t.testResult;
/** Millipoint satr → «12.5» (faqat koʻrsatish). */
const points = (milli: string) => String(Number(BigInt(milli)) / 1000);

const STATE_ICON: Record<GuardianHardQuestion['state'], React.ReactNode> = {
  correct: <CircleCheck className="size-5 text-success" aria-hidden />,
  wrong: <CircleX className="size-5 text-danger" aria-hidden />,
  blank: <CircleMinus className="size-5 text-text-muted" aria-hidden />,
  void: <Ban className="size-5 text-text-muted" aria-hidden />,
};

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

/** «33 / 40 ball · 5 ta xato»; noli aytilmaydi. */
const details = (r: GuardianTestResult) =>
  [
    m.score.replace('{score}', points(r.rawMilli)).replace('{max}', points(r.maxMilli)),
    r.wrong > 0 && m.wrongCount.replace('{n}', String(r.wrong)),
    r.blank > 0 && m.skippedCount.replace('{n}', String(r.blank)),
  ]
    .filter(Boolean)
    .join(' · ');

/** MG-03 Onlayn test natijasi (T-261): ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi; oʻrin yoʻq (Q-42). */
export function TestResultView({ r }: { r: GuardianTestResult }) {
  const above = r.groupAverage !== null && r.percent >= r.groupAverage;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold break-words text-text">{r.title}</h1>
        <p className="text-[15px] text-text-muted">{dayText(r.date)}</p>
      </header>
      <HeroCard
        cells={[
          { key: 'p', value: `${scoreText(r.percent)}%`, label: m.result },
          {
            key: 'c',
            value: `${r.correct}/${r.correct + r.wrong + r.blank}`,
            label: m.correctAnswers,
          },
        ]}
      />
      <div className="flex flex-col gap-0.5 px-1 text-sm">
        <span className="text-text-muted">{details(r)}</span>
        {r.groupAverage !== null && (
          <span className={above ? 'text-success' : 'text-warning'}>
            {m.groupAverage.replace('{n}', scoreText(r.groupAverage))} ·{' '}
            {m.participants.replace('{n}', String(r.participants))}
          </span>
        )}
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
