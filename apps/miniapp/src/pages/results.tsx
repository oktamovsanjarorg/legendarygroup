import type { OverviewBy, ResultsReportRequest, TestResultsResponse } from '@lg/contracts';
import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import {
  useAttention,
  useJournal,
  useOverview,
  useResultsFile,
  useStudentResults,
  useTestResults,
} from '../data/results.js';
import { useResultsPeriod } from '../data/results-period.js';
import { JournalView } from '../screens/results/journal.js';
import { AttentionView } from '../screens/results/attention.js';
import { OverviewView } from '../screens/results/overview.js';
import { StudentResultsView } from '../screens/results/student.js';
import { TestResultsView } from '../screens/results/test-results.js';
import { useMe } from '../session/session.js';
import { useFileActions } from './file-actions.js';

/** Yuklab olish / botga (ADR 0011) va natija xabari. */
const useFile = (request: ResultsReportRequest) => useFileActions(useResultsFile(request));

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

/** T-219: ustoz — oʻz guruhlari, 3 raqam va «Eʼtibor kerak»; kesim tanlovi yoʻq. */
function TeacherResultsOverview() {
  const go = useGo();
  const { range, props } = useResultsPeriod();
  const attention = useAttention(range);
  const file = useFile({ report: 'overview', query: { ...range, by: 'group' } });
  return (
    <>
      {file.notice}
      <QueryView query={useOverview('group', range)}>
        {(data) => (
          <OverviewView
            data={data}
            attention={attention.data}
            by="group"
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

function StaffResultsOverview() {
  const go = useGo();
  const { range, props } = useResultsPeriod();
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

/** «Natijalar» bosh ekrani (T-214): Director/Admin — markaz, Ustoz — o'z guruhlari (T-219). */
export function ResultsOverviewPage() {
  const me = useMe();
  return me.activeRole === 'teacher' ? <TeacherResultsOverview /> : <StaffResultsOverview />;
}

export function ResultsAttentionPage() {
  const go = useGo();
  const { range, props } = useResultsPeriod();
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
  const { range, props } = useResultsPeriod();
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

/** Xodimda hisobot — oʻquvchi kartasidagi «Natijalar» boʻlimi (eski havolalar ham shu yerga). */
export function ResultsStudentPage() {
  const { studentId } = useParams({ from: '/results/student/$studentId' });
  const role = useMe().activeRole;
  if (role === 'director' || role === 'admin')
    return <Navigate to="/staff/student/$id/results" params={{ id: studentId }} replace />;
  return <StudentReport studentId={studentId} />;
}

function StudentReport({ studentId }: { studentId: string }) {
  const { range, props } = useResultsPeriod();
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

/** «Ball qoʻyish» faqat qogʻoz testda va bitta guruhli boʻlsa: ball kiritish sahifasi bor. */
function useScoreEntry(testId: string, test: TestResultsResponse['test'] | undefined) {
  const navigate = useNavigate();
  const role = useMe().activeRole;
  const groupId = test?.groupId;
  if (!groupId || test.questionCount) return undefined;
  return () =>
    void (role === 'teacher'
      ? navigate({
          to: '/group/$id/tests/$testId/import',
          params: { id: groupId, testId },
        })
      : navigate({ to: '/staff/groups/$id/tests/$testId', params: { id: groupId, testId } }));
}

export function ResultsTestPage() {
  const { testId } = useParams({ from: '/results/test/$testId' });
  const go = useGo();
  const file = useFile({ report: 'test', query: { testId } });
  const query = useTestResults(testId);
  const onScore = useScoreEntry(testId, query.data?.test);
  return (
    <>
      {file.notice}
      <QueryView query={query}>
        {(data) => (
          <TestResultsView data={data} file={file.props} onStudent={go.student} onScore={onScore} />
        )}
      </QueryView>
    </>
  );
}
