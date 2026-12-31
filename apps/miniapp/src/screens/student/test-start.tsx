import type { MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { HeroCard, type HeroCell, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { CircleAlert, Clock3 } from 'lucide-react';
import { untilText } from '../../data/test-when.js';

const m = t.onlineTest;

/** M-STU-07 boshlashdan oldin (T-610): nechta savol, qancha vaqt, qachongacha. */
export function TestStartView({
  item,
  nowMs,
  error,
}: {
  item: MyOnlineTestItem;
  nowMs: number;
  /** Boshlash xatosi (server matni). */
  error?: string | undefined;
}) {
  const cells: HeroCell[] = [
    { key: 'q', value: String(item.questionCount), label: m.startQuestions },
  ];
  if (item.timeLimitMin)
    cells.push({ key: 't', value: String(item.timeLimitMin), label: m.startMinutes });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:max-w-2xl">
      <h1 className="px-1 text-2xl font-bold break-words text-text">{item.title}</h1>
      {error && (
        <p role="alert" className="rounded-xl bg-danger-bg p-3 text-base text-danger">
          {error}
        </p>
      )}
      <HeroCard cells={cells} />
      <Section>
        {item.closesAt && (
          <ListItem
            before={<ToneIcon icon={Clock3} tone="amber" />}
            title={untilText(item.closesAt, nowMs)}
            subtitle={m.startCloses}
          />
        )}
        <ListItem
          before={<ToneIcon icon={CircleAlert} tone="red" />}
          title={m.once}
          subtitle={item.timeLimitMin ? m.onceTimed : m.onceHint}
        />
      </Section>
    </main>
  );
}
