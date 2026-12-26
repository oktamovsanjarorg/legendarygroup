import type { GuardianAssignedTest, GuardianHome } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type ChipTone, StatusChip } from '@lg/ui-tg';
import { untilText } from '../../data/test-when.js';

const s = t.simpleHome;

const STATUS: Record<GuardianAssignedTest['status'], { tone: ChipTone; text: string }> = {
  not_started: { tone: 'warning', text: s.testNotStarted },
  in_progress: { tone: 'info', text: s.testInProgress },
  done: { tone: 'success', text: s.testDone },
};

/** MG-01 «Test berildi» (T-535): ochiq testlar va farzand ishlagan-ishlamagani; javoblar koʻrinmaydi. */
export function AssignedTestsCard(p: { home?: GuardianHome; nowMs: number }) {
  const tests = p.home?.assignedTests ?? [];
  if (tests.length === 0) return null;
  return (
    <section className="rounded-2xl bg-bg p-4">
      <h2 className="mb-1 text-sm font-semibold uppercase text-text-muted">{s.testGiven}</h2>
      {tests.map((x) => (
        <div key={x.testId} className="border-t border-border/60 py-2.5 first-of-type:border-0">
          <p className="break-words text-lg font-semibold text-text">{x.title}</p>
          <p className="text-sm text-text-muted">
            {[
              t.testsHub.questions.replace('{n}', String(x.questionCount)),
              x.closesAt && untilText(x.closesAt, p.nowMs),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-2">
            <StatusChip tone={STATUS[x.status].tone}>{STATUS[x.status].text}</StatusChip>
          </p>
        </div>
      ))}
    </section>
  );
}
