import type { AnswerKeyView, OnlineTestView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { FilePicker } from '@lg/ui-tg';
import { useNavigate, useParams, useRouter, useSearch } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  useAnswerKey,
  useAttachFile,
  useOnlineTest,
  useRasch,
  useSaveKey,
  useSetOpen,
} from '../data/teacher-online.js';
import { keyText, writtenText } from '../data/teacher-online-map.js';
import { useSendResults, useSetTargets, useTestAudience } from '../data/teacher-tests.js';
import { targetsOf, type Whom, whomOf } from '../data/test-whom.js';
import { useTestDetail } from '../data/tests.js';
import { OnlineKeyView } from '../screens/teacher/online-key.js';
import { OnlinePageView } from '../screens/teacher/online-page.js';
import { PickStudentsView, WhomView } from '../screens/teacher/whom.js';
import { useMe } from '../session/session.js';
import { errorLines } from './error-lines.js';
import { isStaffRole, NewTestEditor, type TestStep } from './new-test-editor.js';
import { ErrorNotice, OkNotice } from './notice.js';
import { PaperTest } from './teacher-excel-import.js';
import { useFilePicker } from './use-file-picker.js';

const m = t.onlineTeacher;

/** MT-13: kalitni tuzatish; topshirganlar avtomatik qayta baholanadi. */
export function TeacherOnlineKeyPage() {
  const { testId } = useParams({ from: '/tests/$testId/key' });
  const router = useRouter();
  const query = useAnswerKey(testId);
  const save = useSaveKey(testId);
  return (
    <QueryView query={query}>
      {({ test, key }) => (
        <OnlineKeyView
          title={test.title}
          questionCount={test.questionCount}
          variants={test.settings.variants ?? 4}
          initial={keyText(key)}
          writtenCount={test.settings.writtenCount ?? 0}
          initialWritten={writtenText(
            key,
            test.questionCount - (test.settings.writtenCount ?? 0) + 1,
          )}
          isDraft={test.state === 'draft' && !test.settings.paper}
          saving={save.isPending}
          errors={errorLines(save.error)}
          onSave={(text, written) =>
            save.mutate({ text, written }, { onSuccess: () => router.history.back() })
          }
        />
      )}
    </QueryView>
  );
}

/** Savollar fayli: tanlangach `PATCH /tests/:id/online { fileId }`; boʻlim almashsa ham yuklanish davom etadi. */
function useTestFile(testId: string, attached: boolean) {
  const picker = useFilePicker(
    'test_paper',
    attached ? { kind: 'ready', name: t.newTest.fileSaved } : { kind: 'empty' },
  );
  const attach = useAttachFile(testId);
  const { mutate } = attach;
  useEffect(() => {
    if (picker.fileId) mutate(picker.fileId);
  }, [picker.fileId, mutate]);
  const view = (
    <div className="flex flex-col gap-1.5">
      <FilePicker
        label={m.fileLabel}
        state={picker.state}
        pickLabel={m.filePick}
        replaceLabel={m.fileReplace}
        uploadingLabel={m.fileUploading}
        onPick={picker.open}
      />
      {(attached || attach.isSuccess) && (
        <p className="px-1 text-sm text-text-muted">{m.fileAttached}</p>
      )}
      {attach.error && (
        <p role="alert" className="px-1 text-sm text-danger">
          {errorText(attach.error)}
        </p>
      )}
    </div>
  );
  return { input: picker.input, open: picker.open, view };
}

const useTestParams = () => ({
  testId: useParams({ from: '/tests/$testId' }).testId,
  step: useSearch({ from: '/tests/$testId' }).step,
});

/** MT-14: yuborilmagan test — «Yangi test» formasida; yuborilgani (yoki savol matnlisi) — oʻz sahifasida. */
export function TeacherOnlineTestPage() {
  const { testId, step } = useTestParams();
  const query = useOnlineTest(testId);
  return (
    <QueryView query={query}>
      {({ test, analysis }) => {
        if (test.settings.paper) return <PaperTest {...{ test, analysis }} />;
        if (test.state === 'draft' && !test.hasQuestions) return <DraftTest step={step} />;
        return step ? (
          <SentTargets test={test} step={step} />
        ) : (
          <SentTest {...{ test, analysis }} />
        );
      }}
    </QueryView>
  );
}

function DraftTest({ step }: { step?: TestStep }) {
  const key = useAnswerKey(useTestParams().testId);
  const audience = useTestAudience();
  const editor = (draft: { test: OnlineTestView; key: AnswerKeyView }) => (
    <QueryView query={audience}>
      {(options) => <NewTestEditor options={options} step={step} draft={draft} />}
    </QueryView>
  );
  return <QueryView query={key}>{editor}</QueryView>;
}

/** Yuborilgan testga guruh yoki oʻquvchi qoʻshish: yangilariga xabar oʻzi boradi. */
function SentTargets({ test, step }: { test: OnlineTestView; step: TestStep }) {
  const router = useRouter();
  const navigate = useNavigate();
  const staff = isStaffRole(useMe().activeRole);
  const [whom, setWhom] = useState<Whom>(() => whomOf(test));
  const save = useSetTargets(test.id);
  const back = () => router.history.back();
  return (
    <QueryView query={useTestAudience()}>
      {(options) =>
        step === 'students' ? (
          <PickStudentsView options={options} whom={whom} onChange={setWhom} onDone={back} />
        ) : (
          <>
            <ErrorNotice error={save.error} />
            <WhomView
              options={options}
              whom={whom}
              staff={staff}
              allowNobody={false}
              saving={save.isPending}
              onChange={setWhom}
              onStudents={() => void navigate({ to: '.', search: { step: 'students' } })}
              onDone={() => save.mutate(targetsOf(whom), { onSuccess: back })}
            />
          </>
        )
      }
    </QueryView>
  );
}

function SentTest({
  test,
  analysis,
}: Pick<Parameters<typeof OnlinePageView>[0], 'test' | 'analysis'>) {
  const testId = test.id;
  const navigate = useNavigate();
  const setOpen = useSetOpen(testId);
  const detail = useTestDetail(testId);
  const rasch = useRasch(testId);
  const results = useSendResults(testId);
  const file = useTestFile(testId, test.fileId !== null);
  const go = (to: '/tests/$testId/key' | '/tests/$testId/paper' | '/results/test/$testId') =>
    void navigate({ to, params: { testId } });
  return (
    <>
      <ErrorNotice error={setOpen.error ?? results.error} />
      <OkNotice text={results.isSuccess ? m.resultsSent : null} />
      {file.input}
      <OnlinePageView
        test={test}
        analysis={analysis}
        nowMs={useClock().nowMs()}
        results={detail.data?.results}
        resultsFailed={detail.isError}
        onRetryResults={() => void detail.refetch()}
        rasch={rasch.data}
        busy={setOpen.isPending}
        onOpen={() =>
          test.keyCount < test.questionCount ? go('/tests/$testId/key') : setOpen.mutate(true)
        }
        onClose={() => setOpen.mutate(false)}
        onEditKey={() => go('/tests/$testId/key')}
        onWhom={() => void navigate({ to: '.', search: { step: 'whom' } })}
        onResults={test.published ? () => go('/results/test/$testId') : undefined}
        onSendResults={
          test.published && test.unsentResults && !results.isPending
            ? () => results.mutate()
            : undefined
        }
        file={file.view}
        onFile={file.open}
        onPaper={() => go('/tests/$testId/paper')}
      />
    </>
  );
}
