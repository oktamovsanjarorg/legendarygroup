import type { ImportPreviewResponse, TestDetailResponse, TestScoreSheet } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { fileBase64, importNotes, scoreStudents, validateExcelFile } from '../data/tests-map.js';
import { confirmImportBody, toImportRows } from '../data/import-rows.js';
import { useDecisions } from '../data/use-decisions.js';
import {
  useImportConfirm,
  useImportPreview,
  usePublishTest,
  useRecordResults,
  useScoreSheet,
  useSendTemplate,
  useTestDetail,
} from '../data/tests.js';
import { type FileReview, ScoreEntryView } from '../screens/teacher/score-entry.js';
import type { ScoreItem } from '../screens/teacher/test-scores.js';
import { useOnline } from '../use-online.js';
import { OkNotice } from './notice.js';

interface ReadFile {
  name: string;
  preview: ImportPreviewResponse;
}

/** FR-GRD-4, BR-35: Excel fayli — server o'qiydi, noaniq ismlarni ustoz tasdiqlaydi, keyin bir yo'la saqlanadi. */
function useExcelFile(test: Pick<TestDetailResponse, 'id' | 'date'>, onSaved: () => void) {
  const preview = useImportPreview(test.id);
  const confirm = useImportConfirm(test.id);
  const navigate = useNavigate();
  const [read, setRead] = useState<ReadFile | null>(null);
  const answers = useDecisions();
  const [fileError, setFileError] = useState<string | undefined>();

  const choose = async (file: File) => {
    const valid = validateExcelFile(file);
    if (!valid.ok) return setFileError(valid.error);
    setFileError(undefined);
    try {
      const b64 = await fileBase64(file);
      preview.mutate(b64, {
        // T-586: faylda har savol natijasi bor — davomi Rasch va savollar tahlili bilan oʻz sahifasida
        onSuccess: (res) =>
          res.importId
            ? void navigate({
                to: '/tests/import/$importId',
                params: { importId: res.importId },
              })
            : (answers.reset(), setRead({ name: file.name, preview: res })),
      });
    } catch {
      setFileError(t.testImport.fileUnreadable);
    }
  };
  const review: FileReview | null = read && {
    fileName: read.name,
    rowCount:
      read.preview.matched.length + read.preview.suggested.length + read.preview.unmatched.length,
    rows: toImportRows(read.preview, answers.decisions),
    notes: importNotes(read.preview, test.date),
    onDecide: (row, d) => answers.decide(read.preview, row, d),
    onSave: () =>
      !confirm.isPending &&
      !answers.forgetting &&
      confirm.mutate(confirmImportBody(read.preview, answers.decisions), {
        onSuccess: () => (setRead(null), onSaved()),
      }),
  };
  return {
    review,
    choose: (file: File) => void choose(file),
    busy: preview.isPending || confirm.isPending || answers.forgetting,
    fileError,
    error: preview.error ?? confirm.error ?? answers.error,
  };
}

/** Sahifadagi amallar: qo'lda saqlash, Excel, namuna fayl, ota-onalarga yuborish. */
function useScoreActions(test: Pick<TestDetailResponse, 'id' | 'date'>) {
  const testId = test.id;
  const [asking, setAsking] = useState(false);
  const online = useOnline();
  const record = useRecordResults(testId);
  const publish = usePublishTest(testId);
  const template = useSendTemplate();
  const excel = useExcelFile(test, () => setAsking(true));
  const error = excel.error ?? record.error ?? publish.error ?? template.error;
  return {
    notice: template.isSuccess ? t.testImport.templateSent : null,
    view: {
      online,
      asking,
      onAsk: setAsking,
      review: excel.review,
      onFile: (file: File) => (template.reset(), excel.choose(file)),
      busy: excel.busy || record.isPending || publish.isPending,
      error: excel.fileError ?? (error ? errorText(error) : undefined),
      onTemplate: () => online && !template.isPending && template.mutate(testId),
      onSend: () => online && !publish.isPending && publish.mutate(),
      onSave: (results: ScoreItem[]) =>
        record.mutate(
          {
            results: results.map((r) => ({ ...r, sectionScores: [] })),
            clientMutationId: crypto.randomUUID(),
          },
          { onSuccess: () => setAsking(true) },
        ),
    },
  };
}

function ScoreEntry({ test, sheet }: { test: TestDetailResponse; sheet: TestScoreSheet }) {
  const { notice, view } = useScoreActions(test);
  return (
    <>
      <OkNotice text={notice} />
      <ScoreEntryView
        title={test.title}
        groupNames={sheet.groupNames}
        maxScore={test.maxScore}
        students={scoreStudents(sheet, test.results)}
        saved={Object.fromEntries(test.results.map((r) => [r.studentId, r.score]))}
        sent={test.status === 'published'}
        {...view}
      />
    </>
  );
}

/** MT-08 / MS-25b: ustoz va xodim uchun bir xil oqim (T-154); ruxsati yo'qqa server 403 beradi. */
export function TestScoresScreen({ testId }: { testId: string }) {
  const test = useTestDetail(testId);
  const sheet = useScoreSheet(testId);
  return (
    <QueryView query={test} rows={8}>
      {(d) => (
        <QueryView query={sheet} rows={8}>
          {(s) => <ScoreEntry test={d} sheet={s} />}
        </QueryView>
      )}
    </QueryView>
  );
}

/** Ustoz sahifasi; yordamchi ustoz ham kiritadi (T-535). */
export function TeacherTestImportPage() {
  const { testId } = useParams({ from: '/group/$id/tests/$testId/import' });
  return <TestScoresScreen testId={testId} />;
}
