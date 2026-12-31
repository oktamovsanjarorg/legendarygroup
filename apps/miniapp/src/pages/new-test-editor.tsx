import type { AnswerKeyView, OnlineTestView, TestAudienceOptions } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { FilePickState } from '@lg/ui-tg';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useClock } from '../data/deps.js';
import {
  EMPTY_TEST,
  type FileState,
  formOf,
  type NewTestForm,
  nextStep,
  toSaveRequest,
} from '../data/new-test-form.js';
import { useSaveTest } from '../data/teacher-tests.js';
import {
  audienceCount,
  isEmpty,
  recallGroups,
  rememberGroups,
  type Whom,
  whomNames,
  whomOf,
} from '../data/test-whom.js';
import { NewTestView } from '../screens/teacher/new-test.js';
import { PickStudentsView, WhomView } from '../screens/teacher/whom.js';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';
import { errorLines } from './error-lines.js';
import { useFilePicker } from './use-file-picker.js';

/** «Kimga» — shu sahifaning bosqichi: forma saqlanib turadi, Telegram «Orqaga» esa formaga qaytaradi. */
export type TestStep = 'whom' | 'students';

export const isStaffRole = (role: string) => role === 'admin' || role === 'director';

interface Props {
  options: TestAudienceOptions;
  step?: TestStep;
  /** Yuborilmagan test tahriri; boʻlmasa — yangi test. */
  draft?: { test: OnlineTestView; key: AnswerKeyView };
  /** Guruh ichidan ochilgan boʻlsa — oʻsha guruh belgilangan. */
  groupId?: string;
  tabs?: ReactNode;
}

const savedFile = (test?: OnlineTestView): FilePickState =>
  test?.fileId ? { kind: 'ready', name: t.newTest.fileSaved } : { kind: 'empty' };

function startWhom({ draft, groupId, options }: Props, userId: string): Whom {
  if (draft) return whomOf(draft.test);
  if (groupId && options.groups.some((g) => g.id === groupId))
    return { kind: 'some', groupIds: [groupId], studentIds: [] };
  return recallGroups(userId, options);
}

/** Yangi fayl yuklanmasa, testning oldingi fayli qoladi. */
function useTestFile(test?: OnlineTestView) {
  const picker = useFilePicker('test_paper', savedFile(test));
  const kept = picker.state.kind === 'ready' ? (test?.fileId ?? null) : null;
  const fileId = picker.fileId ?? kept;
  const state: FileState =
    picker.state.kind === 'uploading' ? 'uploading' : fileId ? 'ready' : 'none';
  return { ...picker, fileId, fileState: state };
}

/** Forma holati va saqlash; qayta bosilsa ham bitta test (`newId`). */
function useEditor(p: Props) {
  const me = useMe();
  const clock = useClock();
  const online = useOnline();
  const navigate = useNavigate();
  const [initial] = useState(() => (p.draft ? formOf(p.draft.test, p.draft.key) : EMPTY_TEST));
  const [form, setForm] = useState<NewTestForm>(initial);
  const [whom, setWhom] = useState<Whom>(() => startWhom(p, me.id));
  const [newId] = useState(() => crypto.randomUUID());
  const file = useTestFile(p.draft?.test);
  const save = useSaveTest(p.draft?.test.id);
  const audience = audienceCount(whom, p.options);
  const next = nextStep({ form, file: file.fileState, whom, audience, nowMs: clock.nowMs() });
  const submit = () => {
    if (!online || save.isPending || (next.kind !== 'send' && next.kind !== 'save')) return;
    const send = next.kind === 'send';
    const req = toSaveRequest({ form, fileId: file.fileId, whom, today: clock.today(), send });
    save.mutate(
      { ...req, newId },
      {
        onSuccess: (test) => {
          if (send && !isEmpty(whom)) rememberGroups(me.id, whom);
          if (!send) void navigate({ to: '/tests', replace: true });
          else if (!p.draft)
            void navigate({ to: '/tests/$testId', params: { testId: test.id }, replace: true });
        },
      },
    );
  };
  return {
    form,
    onForm: (patch: Partial<NewTestForm>) => setForm((f) => ({ ...f, ...patch })),
    whom,
    setWhom,
    file,
    audience,
    next,
    nowMs: clock.nowMs(),
    submit,
    save,
    dirty: form !== initial && !save.isSuccess,
  };
}

/** MT-12 «Yangi test» va «Kimga» (T-535): yangi test ham, yuborilmagani ham shu formada. */
export function NewTestEditor(p: Props) {
  const e = useEditor(p);
  const router = useRouter();
  const navigate = useNavigate();
  const staff = isStaffRole(useMe().activeRole);
  const go = (step: TestStep) => void navigate({ to: '.', search: { step } });
  const back = () => router.history.back();
  const pick = { options: p.options, whom: e.whom, onChange: e.setWhom, onDone: back };
  return (
    <>
      {e.file.input}
      {p.step === 'students' && <PickStudentsView {...pick} />}
      {p.step === 'whom' && <WhomView {...pick} staff={staff} onStudents={() => go('students')} />}
      {!p.step && (
        <NewTestView
          form={e.form}
          onForm={e.onForm}
          file={e.file.state}
          onPickFile={e.file.open}
          whom={e.whom}
          names={whomNames(e.whom, p.options)}
          audience={e.audience}
          next={e.next}
          nowMs={e.nowMs}
          saving={e.save.isPending}
          dirty={e.dirty}
          errors={errorLines(e.save.error)}
          onWhom={() => go('whom')}
          onSubmit={e.submit}
          tabs={p.tabs}
        />
      )}
    </>
  );
}
