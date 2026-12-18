import type { CreateQuestionTestRequest } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { checkDrafts, type DraftQuestion, emptyQuestion } from '../data/question-draft.js';
import { useCreateQuestionTest, useSendQuestionTemplate } from '../data/question-tests.js';
import { useTeacherGroup, useTeacherGroups } from '../data/teacher.js';
import { type CreateForm, QuestionCreateView } from '../screens/teacher/question-create.js';
import { useMe } from '../session/session.js';
import { isBlank, useAfterCreate, useFileImport, useImageUpload } from './question-test-hooks.js';

const BLANK_FORM: CreateForm = {
  title: '',
  timeLimit: '',
  closesAt: '',
  openNow: true,
  groupIds: [],
};

const requestOf = (
  f: CreateForm,
  date: string,
  questions: CreateQuestionTestRequest['questions'],
): CreateQuestionTestRequest => ({
  groupIds: f.groupIds,
  title: f.title.trim(),
  date,
  scale: 'percent',
  settings: {
    reveal: 'after_close',
    variants: 4,
    ...(f.timeLimit ? { timeLimitMin: Number(f.timeLimit) } : {}),
    ...(f.closesAt ? { closesAt: `${f.closesAt}:00+05:00` } : {}),
  },
  questions,
});

/** Savollar bilan test: yozish yoki fayldan yuklash → tekshirish → saqlash → (ixtiyoriy) ochish. */
export function TeacherQuestionImportPage() {
  const { id } = useParams({ from: '/group/$id/tests/import-questions' });
  const me = useMe();
  const clock = useClock();
  const groupName = useTeacherGroup(id, me.id).data?.group.name ?? '';
  const groups = useTeacherGroups(me.id);
  const [form, setForm] = useState<CreateForm>({ ...BLANK_FORM, groupIds: [id] });
  const [drafts, setDrafts] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [localProblems, setLocalProblems] = useState<string[]>([]);
  const file = useFileImport(setDrafts, setForm);
  const image = useImageUpload(setDrafts);
  const create = useCreateQuestionTest();
  const { open, afterCreate } = useAfterCreate(id);
  const template = useSendQuestionTemplate();
  const failure = file.error ?? create.error ?? open.error ?? template.error;
  const save = () => {
    const check = checkDrafts(drafts);
    setLocalProblems(check.errors);
    if (check.errors.length || create.isPending) return;
    create.mutate(requestOf(form, clock.today(), check.questions), {
      onSuccess: ({ tests }) =>
        void afterCreate(
          tests.map((x) => x.id),
          form.openNow,
        ),
    });
  };
  return (
    <QuestionCreateView
      groupName={groupName}
      groups={(groups.data ?? []).filter((g) => g.role === 'main')}
      form={form}
      onForm={(patch) => setForm((p) => ({ ...p, ...patch }))}
      editor={{
        drafts,
        onChange: setDrafts,
        onImage: image.onImage,
        uploadingIndex: image.uploadingIndex,
      }}
      fileName={file.fileName}
      loading={file.loading}
      problems={[...file.problems, ...localProblems]}
      error={image.error ?? (failure ? errorText(failure) : undefined)}
      notice={template.isSuccess ? t.questionTest.templateSent : undefined}
      saving={create.isPending || open.isPending}
      questionCount={drafts.filter((d) => !isBlank(d)).length}
      onFile={file.onFile}
      onSendTemplate={() => !template.isPending && template.mutate()}
      onSave={save}
    />
  );
}
