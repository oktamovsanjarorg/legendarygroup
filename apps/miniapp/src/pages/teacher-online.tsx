import { miniappMessages as t } from '@lg/i18n';
import { ApiError, errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { FilePicker, ForbiddenState } from '@lg/ui-tg';
import { useEffect, useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup } from '../data/teacher.js';
import {
  useAnswerKey,
  useAttachFile,
  useCreateOnline,
  useOnlineTest,
  useSaveKey,
  useSetOpen,
} from '../data/teacher-online.js';
import { nextPending, useEnterPaper, usePaperRoster } from '../data/teacher-paper.js';
import { keyText, type OnlineForm, toCreateRequest } from '../data/teacher-online-map.js';
import { OnlineCreateView } from '../screens/teacher/online-create.js';
import { OnlineKeyView } from '../screens/teacher/online-key.js';
import { OnlinePageView } from '../screens/teacher/online-page.js';
import { PaperAnswersView } from '../screens/teacher/paper-answers.js';
import { useMe } from '../session/session.js';
import { useFilePicker } from './use-file-picker.js';

const m = t.onlineTeacher;

/** Server xatosi: KEY_INVALID — har savol bo'yicha matnlar; boshqasi — umumiy matn. */
const errorLines = (e: unknown): string[] => {
  if (!e) return [];
  if (e instanceof ApiError && Array.isArray(e.details)) return e.details.map(String);
  return [errorText(e)];
};

/** MT-12: yaratilgach kalitga (MT-13) o'tadi. Faqat asosiy ustoz. */
export function TeacherOnlineCreatePage() {
  const { id } = useParams({ from: '/group/$id/tests/online/new' });
  const me = useMe();
  const clock = useClock();
  const navigate = useNavigate();
  const groupQuery = useTeacherGroup(id, me.id);
  const create = useCreateOnline();
  const toReq = (f: OnlineForm) => toCreateRequest(f, id, clock.today());
  const submit = (f: OnlineForm) => {
    const req = toReq(f);
    if (req && !create.isPending)
      create.mutate(req, {
        onSuccess: (test) =>
          void navigate({
            to: '/group/$id/tests/$testId/key',
            params: { id, testId: test.id },
            replace: true,
          }),
      });
  };
  return (
    <QueryView query={groupQuery}>
      {(d) =>
        d?.group.role !== 'main' ? (
          <ForbiddenState onHome={() => void navigate({ to: '/' })} />
        ) : (
          <OnlineCreateView
            groupName={d.group.name}
            creating={create.isPending}
            error={create.error ? errorText(create.error) : undefined}
            valid={(f) => toReq(f) !== null}
            onSubmit={submit}
          />
        )
      }
    </QueryView>
  );
}

/** MT-13: kalit; qoralamada — saqlab ochadi, keyin MT-14. */
export function TeacherOnlineKeyPage() {
  const { id, testId } = useParams({ from: '/group/$id/tests/$testId/key' });
  const navigate = useNavigate();
  const query = useAnswerKey(testId);
  const save = useSaveKey(testId);
  return (
    <QueryView query={query}>
      {({ test, key }) => {
        const isDraft = test.state === 'draft';
        return (
          <OnlineKeyView
            title={test.title}
            questionCount={test.questionCount}
            variants={test.settings.variants ?? 4}
            initial={keyText(key)}
            isDraft={isDraft}
            saving={save.isPending}
            errors={errorLines(save.error)}
            onSave={(text) =>
              save.mutate(
                { text, open: isDraft },
                {
                  onSuccess: () =>
                    void navigate({
                      to: '/group/$id/tests/$testId/online',
                      params: { id, testId },
                      replace: true,
                    }),
                },
              )
            }
          />
        );
      }}
    </QueryView>
  );
}

/** Savollar fayli: tanlangach `PATCH /tests/:id/online { fileId }`. */
function TestFile({ testId, attached }: { testId: string; attached: boolean }) {
  const picker = useFilePicker('test_paper');
  const attach = useAttachFile(testId);
  const { mutate } = attach;
  useEffect(() => {
    if (picker.fileId) mutate(picker.fileId);
  }, [picker.fileId, mutate]);
  return (
    <div className="flex flex-col gap-1.5">
      {picker.input}
      <FilePicker
        label={m.fileLabel}
        state={picker.state}
        pickLabel={m.filePick}
        replaceLabel={m.fileReplace}
        uploadingLabel={m.fileUploading}
        onPick={picker.open}
      />
      {(attached || attach.isSuccess) && (
        <p className="px-4 text-sm text-text-muted">{m.fileAttached}</p>
      )}
      {attach.error && (
        <p role="alert" className="px-4 text-sm text-danger">
          {errorText(attach.error)}
        </p>
      )}
    </div>
  );
}

/** MT-14 */
export function TeacherOnlineTestPage() {
  const { id, testId } = useParams({ from: '/group/$id/tests/$testId/online' });
  const navigate = useNavigate();
  const query = useOnlineTest(testId);
  const setOpen = useSetOpen(testId);
  return (
    <QueryView query={query}>
      {({ test, analysis }) => (
        <OnlinePageView
          test={test}
          analysis={analysis}
          busy={setOpen.isPending}
          onOpen={() =>
            test.keyCount < test.questionCount
              ? void navigate({ to: '/group/$id/tests/$testId/key', params: { id, testId } })
              : setOpen.mutate(true)
          }
          onClose={() => setOpen.mutate(false)}
          onEditKey={() =>
            void navigate({ to: '/group/$id/tests/$testId/key', params: { id, testId } })
          }
          file={<TestFile testId={testId} attached={test.fileId !== null} />}
          onPaper={() =>
            void navigate({ to: '/group/$id/tests/$testId/paper', params: { id, testId } })
          }
        />
      )}
    </QueryView>
  );
}

/** T-279: qogʻoz test javoblari — saqlangach keyingi kiritilmagan oʻquvchi tanlanadi. */
export function TeacherPaperAnswersPage() {
  const { testId } = useParams({ from: '/group/$id/tests/$testId/paper' });
  const testQuery = useAnswerKey(testId);
  const roster = usePaperRoster(testId);
  const enter = useEnterPaper(testId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
              selectedId={selectedId ?? rows.find((r) => r.answers === null)?.studentId ?? null}
              saving={enter.isPending}
              errors={errorLines(enter.error)}
              onSelect={(sid) => {
                enter.reset();
                setSelectedId(sid);
              }}
              onSave={(studentId, answers) =>
                enter.mutate(
                  { studentId, answers },
                  { onSuccess: () => setSelectedId(nextPending(rows, studentId) ?? studentId) },
                )
              }
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}
