import type { AttemptView, MyOnlineTestItem } from '@lg/contracts';
import { formatDateTime, miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { EmptyState, useClosingConfirmation, useMainButton, useWide } from '@lg/ui-tg';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { useAnswerSheet } from '../data/answer-sheet.js';
import { actionOf, blanks, clockSkew, remainingMs } from '../data/attempt-map.js';
import { useApi, useClock } from '../data/deps.js';
import {
  attemptPath,
  useAttempt,
  useAttemptDone,
  useLostAnswers,
  useMyTests,
  useOpenTestFile,
  useStartAttempt,
} from '../data/online-tests.js';
import { QueryView } from '../data/query-view.js';
import { useCurrentStudent, useStudentResults } from '../data/student-panel.js';
import { studentTests } from '../data/student-tests.js';
import { AttemptSheetView } from '../screens/student/attempt-sheet.js';
import { StudentTestsView } from '../screens/student/online-tests.js';
import { TestResultView } from '../screens/student/test-result.js';
import { useOnline } from '../use-online.js';
import { isParentRequired, ResultsLocked } from './results-locked.js';

const m = t.onlineTest;

/** M-STU-06: onlayn va qogʻoz testlar; qogʻozlari kelmasa ham onlaynlari ishlayveradi. */
export function StudentOnlineTestsPage() {
  const query = useMyTests();
  const nowMs = useClock().nowMs();
  const navigate = useNavigate();
  const student = useCurrentStudent().data;
  const results = useStudentResults(student?.id, student?.guardianTelegram !== false);
  const open = (i: MyOnlineTestItem) =>
    void navigate({
      to: actionOf(i) === 'result' ? '/tests/$testId/result' : '/tests/$testId',
      params: { testId: i.testId },
    });
  const failed = results.isError && !results.data && !isParentRequired(results.error);
  return (
    <QueryView query={query}>
      {(items) => (
        <StudentTestsView
          tests={studentTests(items, results.data?.progress.testResults)}
          nowMs={nowMs}
          onOpen={open}
          onRetry={failed ? () => void results.refetch() : undefined}
        />
      )}
    </QueryView>
  );
}

/** M-STU-07: boshlanmagan — tasdiq; boshlangan — varaq; yopilgan — natijaga. */
export function StudentAttemptPage() {
  const { testId } = useParams({ strict: false }) as { testId: string };
  const query = useAttempt(testId);
  return (
    <QueryView query={query}>
      {(a) =>
        !a ? (
          <StartScreen testId={testId} />
        ) : a.status === 'started' ? (
          <Runner key={a.id} attempt={a} />
        ) : (
          <ToResult testId={testId} />
        )
      }
    </QueryView>
  );
}

function ToResult({ testId }: { testId: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: '/tests/$testId/result', params: { testId }, replace: true });
  }, [navigate, testId]);
  return null;
}

/** Boshlab boʻlmaydigan test: tugagan yoki vaqti kelmagan — sababi yoziladi. */
function NotOpen({ item }: { item: MyOnlineTestItem }) {
  if (item.state === 'closed') return <EmptyState title={m.endedTitle} hint={m.endedHint} />;
  const time = formatDateTime(new Date(item.opensAt));
  return <EmptyState title={item.title} hint={m.opensAt.replace('{time}', time)} />;
}

const factsOf = (item: MyOnlineTestItem) =>
  [
    m.questions.replace('{n}', String(item.questionCount)),
    item.timeLimitMin ? m.minutes.replace('{n}', String(item.timeLimitMin)) : m.noLimit,
  ].join(' · ');

/** Boshlashdan oldin: qaysi test, nechta savol va vaqt. */
function StartScreen({ testId }: { testId: string }) {
  const start = useStartAttempt(testId);
  const item = useMyTests().data?.find((x) => x.testId === testId);
  const blocked = item !== undefined && item.state !== 'open';
  const wide = useWide();
  useMainButton({
    text: m.start,
    onClick: () => start.mutate(),
    loading: start.isPending,
    visible: !blocked,
  });
  const heading = wide && (
    <h1 className="px-4.5 pt-3 text-2xl font-bold text-text">{t.testsHub.title}</h1>
  );
  if (blocked)
    return (
      <>
        {heading}
        <NotOpen item={item} />
      </>
    );
  return (
    <>
      {heading}
      <EmptyState
        title={item?.title ?? m.start}
        hint={start.error instanceof ApiError ? start.error.message : m.startConfirm}
        action={item && <p className="font-semibold text-text">{factsOf(item)}</p>}
      />
    </>
  );
}

function useCountdown(a: AttemptView) {
  const clock = useClock();
  const skew = useMemo(() => clockSkew(a.serverNow, clock.nowMs()), [a.serverNow, clock]);
  const [now, setNow] = useState(() => clock.nowMs());
  useEffect(() => {
    const id = setInterval(() => setNow(clock.nowMs()), 1000);
    return () => clearInterval(id);
  }, [clock]);
  return remainingMs(a.deadlineAt, now, skew);
}

function useSubmit(a: AttemptView, body: () => object, forget: () => void) {
  const api = useApi();
  const done = useAttemptDone(a.testId);
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () =>
      api.request<AttemptView>(`${attemptPath(a.testId)}/submit`, { method: 'POST', body: body() }),
    onSuccess: (r) => {
      forget();
      done(r);
      void navigate({ to: '/tests/$testId/result', params: { testId: a.testId }, replace: true });
    },
  });
}

function Runner({ attempt }: { attempt: AttemptView }) {
  const done = useAttemptDone(attempt.testId);
  const { report } = useLostAnswers(attempt.testId);
  const sheet = useAnswerSheet(attempt, (lost) => {
    report(lost);
    done(null);
  });
  const left = useCountdown(attempt);
  const submit = useSubmit(attempt, sheet.submitBody, sheet.forget);
  const [confirm, setConfirm] = useState(false);
  const file = useOpenTestFile(attempt.testId);
  const empty = blanks(sheet.answers, attempt.questionCount).length;
  useClosingConfirmation(true);
  // Vaqt tugadi: server urinishni yopadi, qayta so'raymiz
  useEffect(() => {
    if (left === 0) done(null);
  }, [left, done]);
  useMainButton({
    text: m.submit,
    onClick: () => (confirm ? submit.mutate() : setConfirm(true)),
    loading: submit.isPending,
    alone: true,
  });
  return (
    <>
      {/* Test ishlanayotganda pastga tortib yangilash yoʻq */}
      <span data-no-pull hidden />
      <AttemptSheetView
        title={attempt.title}
        questionCount={attempt.questionCount}
        variants={attempt.variants}
        writtenFrom={attempt.writtenFrom}
        answers={sheet.answers}
        status={sheet.status}
        remainingMs={left}
        onSet={sheet.set}
        questions={attempt.questions}
        onOpenFile={attempt.fileId ? () => file.mutate() : undefined}
        openingFile={file.isPending}
      />
      {confirm && <ConfirmSubmit empty={empty} onCancel={() => setConfirm(false)} />}
    </>
  );
}

/** Topshirish tasdigʻi (tasdiqlovchi tugma — pastdagi «Topshirish»). Internet yoʻq boʻlsa ham aytiladi. */
function ConfirmSubmit({ empty, onCancel }: { empty: number; onCancel: () => void }) {
  const online = useOnline();
  return (
    <div
      role="alertdialog"
      className="fixed inset-x-2 bottom-[calc(var(--lg-tab-space,0px)+8px)] z-20 rounded-xl border border-border bg-bg p-4 shadow-lg"
    >
      <p className="text-base text-text">
        {empty ? m.submitBlank.replace('{n}', String(empty)) : m.submitConfirm}
      </p>
      {!online && <p className="mt-2 text-sm text-warning">{m.submitOffline}</p>}
      <button type="button" className="mt-2 text-sm font-semibold text-link" onClick={onCancel}>
        {m.cancel}
      </button>
    </div>
  );
}

/** Topshirilgan, lekin server ball bermadi — ota-onasi ulanmagan (BR-52). */
function LockedTestResult() {
  const id = useCurrentStudent().data?.id;
  return id ? <ResultsLocked studentId={id} /> : null;
}

/** M-STU-08 */
export function StudentTestResultPage() {
  const { testId } = useParams({ strict: false }) as { testId: string };
  const query = useAttempt(testId);
  const { lost } = useLostAnswers(testId);
  return (
    <QueryView query={query}>
      {(a) =>
        a?.score ? (
          <>
            {lost > 0 && (
              <p role="alert" className="m-2 rounded-xl bg-warning-bg p-3 text-base text-warning">
                {m.lostAnswers.replace('{n}', String(lost))}
              </p>
            )}
            <TestResultView title={a.title} score={a.score} review={a.review} reveal={a.reveal} />
          </>
        ) : a && a.status !== 'started' ? (
          <LockedTestResult />
        ) : (
          <EmptyState title={m.notStarted} />
        )
      }
    </QueryView>
  );
}
