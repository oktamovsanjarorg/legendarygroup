import type { OverviewBy, ResultsReportRequest } from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  type Span,
  spanRange,
  useAttention,
  useJournal,
  useOverview,
  useResultsFile,
  useStudentResults,
  useTestResults,
} from '../data/results.js';
import { shiftPeriod } from '../data/staff-finance.js';
import { JournalView } from '../screens/results/journal.js';
import type { FileProps, PeriodProps } from '../screens/results/kit.js';
import { AttentionView, OverviewView } from '../screens/results/overview.js';
import { StudentResultsView, TestResultsView } from '../screens/results/student.js';
import { ErrorNotice, OkNotice } from './notice.js';

const u = t.ui;

/** Davr holati: oy (yoki 3 oy / yil) — tanlangan oy bilan tugaydi. */
function usePeriod(): { range: { from: string; to: string }; props: PeriodProps } {
  const current = useClock().today().slice(0, 7);
  const [period, setPeriod] = useState(current);
  const [span, setSpan] = useState<Span>(1);
  return {
    range: spanRange(period, span),
    props: {
      period,
      current,
      span,
      onSpan: setSpan,
      onStep: (s) => setPeriod((x) => shiftPeriod(x, s)),
    },
  };
}

/** Yuklab olish / botga (ADR 0011) va natija xabari. */
function useFile(request: ResultsReportRequest): { props: FileProps; notice: React.JSX.Element } {
  const haptic = useHaptic();
  const { download, send } = useResultsFile(request);
  const done = { onSuccess: () => haptic.success(), onError: () => haptic.error() };
  const ok = download.isSuccess
    ? u.downloaded
    : send.data && (send.data.status === 'queued' ? u.sent : u.alreadySent);
  return {
    props: {
      busy: download.isPending || send.isPending,
      onDownload: (f) => {
        send.reset();
        download.mutate(f, done);
      },
      onSend: () => {
        download.reset();
        send.mutate(undefined, done);
      },
    },
    notice: (
      <>
        <ErrorNotice error={download.error ?? send.error} />
        <OkNotice text={ok ?? null} />
      </>
    ),
  };
}

function useGo() {
  const navigate = useNavigate();
  return {
    journal: (groupId: string) =>
      void navigate({ to: '/results/journal/$groupId', params: { groupId } }),
    student: (studentId: string) =>
      void navigate({ to: '/results/student/$studentId', params: { studentId } }),
    test: (testId: string) => void navigate({ to: '/results/test/$testId', params: { testId } }),
    attention: () => void navigate({ to: '/results/attention' }),
  };
}

/** «Natijalar» bosh ekrani (T-214): Director/Admin — markaz, Ustoz — o'z guruhlari. */
export function ResultsOverviewPage() {
  const go = useGo();
  const { range, props } = usePeriod();
  const [by, setBy] = useState<OverviewBy>('group');
  const attention = useAttention(range);
  const file = useFile({ report: 'overview', query: { ...range, by } });
  return (
    <>
      {file.notice}
      <QueryView query={useOverview(by, range)}>
        {(data) => (
          <OverviewView
            data={data}
            attention={attention.data}
            by={by}
            onBy={setBy}
            period={props}
            file={file.props}
            onGroup={go.journal}
            onAttention={go.attention}
          />
        )}
      </QueryView>
    </>
  );
}

export function ResultsAttentionPage() {
  const go = useGo();
  const { range, props } = usePeriod();
  const file = useFile({ report: 'attention', query: range });
  return (
    <>
      {file.notice}
      <QueryView query={useAttention(range)}>
        {(data) => (
          <AttentionView data={data} period={props} file={file.props} onStudent={go.student} />
        )}
      </QueryView>
    </>
  );
}

export function ResultsJournalPage() {
  const { groupId } = useParams({ from: '/results/journal/$groupId' });
  const go = useGo();
  const { range, props } = usePeriod();
  const file = useFile({ report: 'journal', query: { ...range, groupId } });
  return (
    <>
      {file.notice}
      <QueryView query={useJournal(groupId, range)}>
        {(data) => (
          <JournalView
            data={data}
            period={props}
            file={file.props}
            onStudent={go.student}
            onTest={go.test}
          />
        )}
      </QueryView>
    </>
  );
}

export function ResultsStudentPage() {
  const { studentId } = useParams({ from: '/results/student/$studentId' });
  const { range, props } = usePeriod();
  const file = useFile({ report: 'student', query: { ...range, studentId } });
  return (
    <>
      {file.notice}
      <QueryView query={useStudentResults(studentId, range)}>
        {(data) => <StudentResultsView data={data} period={props} file={file.props} />}
      </QueryView>
    </>
  );
}

export function ResultsTestPage() {
  const { testId } = useParams({ from: '/results/test/$testId' });
  const go = useGo();
  const file = useFile({ report: 'test', query: { testId } });
  return (
    <>
      {file.notice}
      <QueryView query={useTestResults(testId)}>
        {(data) => <TestResultsView data={data} file={file.props} onStudent={go.student} />}
      </QueryView>
    </>
  );
}
