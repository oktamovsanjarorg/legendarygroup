import type { ExcelImportView, OnlineTestView, TestAnalysisView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useRasch } from '../data/teacher-online.js';
import { useSendResults } from '../data/teacher-tests.js';
import {
  useConfirmExcelImport,
  useExcelImport,
  useReplaceExcelImport,
  useUpdateExcelImport,
} from '../data/test-excel.js';
import { excelConfirmBody } from '../data/import-rows.js';
import { fileBase64, validateExcelFile } from '../data/tests-map.js';
import { useDecisions } from '../data/use-decisions.js';
import { useTestDetail } from '../data/tests.js';
import { ExcelImportPageView } from '../screens/teacher/excel-import.js';
import { PaperPageView } from '../screens/teacher/paper-page.js';
import { useOnline } from '../use-online.js';
import { errorLines } from './error-lines.js';
import { ErrorNotice, OkNotice } from './notice.js';
import { useOpenScores } from './teacher-tests.js';

/** Umumiy balli test — ball varagʻi, savollisi — oʻz sahifasi. Orqaga — faylga emas, roʻyxatga. */
function useOpenSaved(view: ExcelImportView) {
  const navigate = useNavigate();
  const openScores = useOpenScores();
  return (testId: string) => {
    const group = view.groups[0]?.id;
    if (view.kind === 'scores' && group) openScores(group, testId, true);
    else void navigate({ to: '/tests/$testId', params: { testId }, replace: true });
  };
}

/** Xodim koʻrib chiqadigan qator qoldimi: kimdir tasdiqlanmagan yoki saqlanmagan. */
const leftIn = ({ preview: p }: ExcelImportView) => p.suggested.length + p.unmatched.length > 0;

/** «Almashtirish»: yangi fayl shu sahifa oʻrnida ochiladi. */
function useReplaceFile(id: string) {
  const replace = useReplaceExcelImport(id);
  const navigate = useNavigate();
  const [fileError, setFileError] = useState<string | undefined>();
  const choose = async (file: File) => {
    const valid = validateExcelFile(file);
    if (!valid.ok) return setFileError(valid.error);
    setFileError(undefined);
    try {
      replace.mutate(
        { fileBase64: await fileBase64(file), fileName: file.name },
        {
          onSuccess: (next) =>
            void navigate({
              to: '/tests/import/$importId',
              params: { importId: next.id },
              replace: true,
            }),
        },
      );
    } catch {
      setFileError(t.testImport.fileUnreadable);
    }
  };
  return {
    choose: (file: File) => void choose(file),
    busy: replace.isPending,
    fileError,
    error: replace.error,
  };
}

function ExcelImport({ view }: { view: ExcelImportView }) {
  const update = useUpdateExcelImport(view.id);
  const confirm = useConfirmExcelImport(view.id);
  const openTest = useOpenSaved(view);
  const answers = useDecisions();
  const file = useReplaceFile(view.id);
  const { decisions } = answers;
  const save = () => {
    if (confirm.isPending || answers.forgetting) return;
    update.reset();
    confirm.mutate(excelConfirmBody(view.preview, decisions), {
      onSuccess: (saved) => {
        answers.reset();
        if (saved.testId && !leftIn(saved)) openTest(saved.testId);
      },
    });
  };
  return (
    <ExcelImportPageView
      view={view}
      today={useClock().today()}
      decisions={decisions}
      onDecide={(row, d) => answers.decide(view.preview, row, d)}
      onReplace={file.choose}
      online={useOnline()}
      busy={update.isPending || confirm.isPending || file.busy || answers.forgetting}
      errors={[
        ...(file.fileError ? [file.fileError] : []),
        ...errorLines(update.error ?? confirm.error ?? file.error ?? answers.error),
      ]}
      onUpdate={(change) => {
        confirm.reset();
        // Guruh yoki kalit oʻzgarsa takliflar ham oʻzgaradi — eski qarorlar oʻtmaydi.
        if (change.groupIds) answers.reset();
        update.mutate(change);
      }}
      onSave={save}
      onOpenTest={openTest}
    />
  );
}

/** MT-08 (T-586): botdagi «Ilovada koʻrish» va «Excel fayldan yuklash»ning davomi. */
export function TeacherExcelImportPage() {
  const { importId } = useParams({ from: '/tests/import/$importId' });
  return (
    <QueryView query={useExcelImport(importId)} rows={8}>
      {(view) => <ExcelImport key={view.id} view={view} />}
    </QueryView>
  );
}

/** Exceldan kelgan savolli test sahifasi. */
export function PaperTest({
  test,
  analysis,
}: {
  test: OnlineTestView;
  analysis: TestAnalysisView;
}) {
  const params = { testId: test.id };
  const navigate = useNavigate();
  const detail = useTestDetail(test.id);
  const send = useSendResults(test.id);
  const online = useOnline();
  return (
    <>
      <ErrorNotice error={send.error} />
      <OkNotice text={send.isSuccess ? t.onlineTeacher.resultsSent : null} />
      <PaperPageView
        test={test}
        analysis={analysis}
        results={detail.data?.results}
        resultsFailed={detail.isError}
        onRetryResults={() => void detail.refetch()}
        rasch={useRasch(test.id).data}
        onTable={() => void navigate({ to: '/results/test/$testId', params })}
        onEditKey={() => void navigate({ to: '/tests/$testId/key', params })}
        sending={send.isPending}
        onSend={() => online && !send.isPending && send.mutate()}
      />
    </>
  );
}
