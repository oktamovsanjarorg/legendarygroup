import type { PaperBatchResult, PaperImportPreview, PaperRosterItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useAnswerKey } from '../data/teacher-online.js';
import {
  type PaperDecisions,
  paperBatchRows,
  paperReasonText,
  usePaperPreview,
  usePaperRoster,
  useSavePaperBatch,
  useSendPaperTemplate,
} from '../data/teacher-paper.js';
import { fileBase64, validateExcelFile } from '../data/tests-map.js';
import { PaperAnswersView } from '../screens/teacher/paper-answers.js';
import {
  PaperBatchSummary,
  PaperExcelReview,
  PaperExcelSection,
} from '../screens/teacher/paper-excel.js';
import { ErrorNotice, OkNotice } from './notice.js';

const FROM = '/tests/$testId/paper';

const FileError = ({ text }: { text: string }) => (
  <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
    {text}
  </p>
);

interface Review {
  fileName: string;
  preview: PaperImportPreview;
}

/** T-279: Excel — fayl → oldindan koʻrish → tasdiq → saqlash (har qator alohida baholanadi). */
function usePaperExcel(testId: string) {
  const preview = usePaperPreview(testId);
  const save = useSavePaperBatch(testId);
  const template = useSendPaperTemplate(testId);
  const [review, setReview] = useState<Review | null>(null);
  const [decisions, setDecisions] = useState<PaperDecisions>(new Map());
  const [fileError, setFileError] = useState<string | null>(null);

  const pick = async (file: File) => {
    const valid = validateExcelFile(file);
    if (!valid.ok) return setFileError(valid.error);
    setFileError(null);
    save.reset();
    let b64: string;
    try {
      b64 = await fileBase64(file);
    } catch {
      return setFileError(t.testImport.fileUnreadable);
    }
    preview.mutate(b64, {
      onSuccess: (res) => {
        setDecisions(new Map());
        setReview({ fileName: file.name, preview: res });
      },
    });
  };
  const commit = () => {
    if (!review || save.isPending) return;
    save.mutate(paperBatchRows(review.preview, decisions), { onSuccess: () => setReview(null) });
  };
  return {
    review,
    decisions,
    decide: (row: number, d: 'accept' | 'reject') => setDecisions((m) => new Map(m).set(row, d)),
    cancel: () => setReview(null),
    pick,
    commit,
    saving: save.isPending,
    result: save.data ?? null,
    sendTemplate: () => !template.isPending && template.mutate(),
    templateSent: template.isSuccess,
    fileError,
    error: preview.error ?? save.error ?? template.error,
  };
}

function summary(result: PaperBatchResult, roster: readonly PaperRosterItem[]) {
  const name = (id: string) => roster.find((r) => r.studentId === id)?.fullName ?? id;
  return result.failed.map((f) => ({
    name: name(f.studentId),
    reason: paperReasonText(f.code, f.details),
  }));
}

/** Asosiy ekrandagi Excel bloki: xabarlar, saqlash natijasi, shablon va fayl. */
function ExcelBlock({
  excel,
  roster,
}: {
  excel: ReturnType<typeof usePaperExcel>;
  roster: readonly PaperRosterItem[];
}) {
  return (
    <>
      <OkNotice text={excel.templateSent ? t.testImport.templateSent : null} />
      {excel.fileError && <FileError text={excel.fileError} />}
      <ErrorNotice error={excel.error} />
      {excel.result && (
        <PaperBatchSummary
          saved={excel.result.entered.length}
          failed={summary(excel.result, roster)}
        />
      )}
      <PaperExcelSection
        onSendTemplate={excel.sendTemplate}
        onFileSelect={(f) => void excel.pick(f)}
      />
    </>
  );
}

/** Qoʻlda saqlash natijasi. */
const ManualNotice = ({ saved, error }: { saved: number | undefined; error: Error | null }) => (
  <>
    <OkNotice text={saved ? t.onlineTeacher.paperSavedN.replace('{n}', String(saved)) : null} />
    <ErrorNotice error={error} />
  </>
);

/** T-279: qogʻoz test javoblari — qoʻlda (bir nechta oʻquvchi bitta tugmada) yoki Excel'dan. */
export function TeacherPaperAnswersPage() {
  const { testId } = useParams({ from: FROM });
  const testQuery = useAnswerKey(testId);
  const roster = usePaperRoster(testId);
  const manual = useSavePaperBatch(testId);
  const excel = usePaperExcel(testId);
  if (excel.review)
    return (
      <>
        <ErrorNotice error={excel.error} />
        <PaperExcelReview
          fileName={excel.review.fileName}
          preview={excel.review.preview}
          decisions={excel.decisions}
          saving={excel.saving}
          onDecide={excel.decide}
          onSave={excel.commit}
          onCancel={excel.cancel}
        />
      </>
    );
  const failed = new Map(
    manual.data?.failed.map((f) => [f.studentId, paperReasonText(f.code, f.details)]),
  );
  return (
    <QueryView query={testQuery}>
      {({ test }) => (
        <QueryView query={roster}>
          {(rows) => (
            <PaperAnswersView
              title={test.title}
              questionCount={test.questionCount}
              variants={test.settings.variants ?? 4}
              roster={rows}
              saving={manual.isPending}
              failed={failed}
              onSave={(answers, done) =>
                manual.mutate(answers, {
                  onSuccess: (res) => done(res.entered.map((e) => e.studentId)),
                })
              }
              excel={
                <>
                  <ManualNotice saved={manual.data?.entered.length} error={manual.error} />
                  <ExcelBlock excel={excel} roster={rows} />
                </>
              }
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}
