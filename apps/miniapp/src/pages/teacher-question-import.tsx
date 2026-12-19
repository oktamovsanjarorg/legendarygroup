import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import {
  useCreateQuestionTest,
  usePreviewQuestions,
  useSendQuestionTemplate,
} from '../data/question-tests.js';
import { useTeacherGroup } from '../data/teacher.js';
import { QuestionImportView } from '../screens/teacher/question-import.js';
import { useMe } from '../session/session.js';

/** Tayyor testni yuklash → oldindan ko'rish → saqlash → MT-14 (ochish). Faqat asosiy ustoz. */
export function TeacherQuestionImportPage() {
  const { id } = useParams({ from: '/group/$id/tests/import-questions' });
  const me = useMe();
  const clock = useClock();
  const navigate = useNavigate();
  const group = useTeacherGroup(id, me.id);
  const [title, setTitle] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const preview = usePreviewQuestions();
  const create = useCreateQuestionTest();
  const template = useSendQuestionTemplate();
  const err = preview.error ?? create.error ?? template.error;
  const save = () => {
    const data = preview.data;
    if (!data || create.isPending) return;
    create.mutate(
      {
        groupIds: [id],
        title: title.trim(),
        date: clock.today(),
        scale: 'percent',
        questions: data.questions,
      },
      {
        onSuccess: ({ tests }) => {
          const first = tests[0];
          if (first)
            void navigate({
              to: '/group/$id/tests/$testId/online',
              params: { id, testId: first.id },
              replace: true,
            });
        },
      },
    );
  };
  return (
    <QuestionImportView
      groupName={group.data?.group.name ?? ''}
      title={title}
      onTitle={setTitle}
      fileName={fileName}
      loading={preview.isPending}
      preview={preview.data ?? null}
      error={err ? errorText(err) : undefined}
      notice={template.isSuccess ? t.questionTest.templateSent : undefined}
      saving={create.isPending}
      onFile={(f) => {
        setFileName(f.name);
        if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/u, ''));
        preview.mutate(f);
      }}
      onSendTemplate={() => !template.isPending && template.mutate()}
      onSave={save}
    />
  );
}
