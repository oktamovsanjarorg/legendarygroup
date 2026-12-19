import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate } from '@tanstack/react-router';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { useApi } from '../data/deps.js';
import { type DraftQuestion, fromInputs } from '../data/question-draft.js';
import { useOpenTests, usePreviewQuestions } from '../data/question-tests.js';
import { uploadFile } from '../data/upload.js';
import type { CreateForm } from '../screens/teacher/question-create.js';

type Drafts = Dispatch<SetStateAction<DraftQuestion[]>>;

export const isBlank = (d: DraftQuestion) => !d.text.trim() && d.options.every((o) => !o.trim());

/** Fayl (Excel/CSV/Word) → oldindan ko'rish → qoralamaga qo'shish; xatolar matn ko'rinishida. */
export function useFileImport(setDrafts: Drafts, setForm: Dispatch<SetStateAction<CreateForm>>) {
  const preview = usePreviewQuestions();
  const [fileName, setFileName] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const onFile = (f: File) => {
    setFileName(f.name);
    setForm((p) => (p.title.trim() ? p : { ...p, title: f.name.replace(/\.[^.]+$/u, '') }));
    preview.mutate(f, {
      onSuccess: (data) => {
        setProblems(
          data.errors.map((e) =>
            e.line > 0
              ? `${t.questionTest.errorLine.replace('{line}', String(e.line))}: ${e.message}`
              : e.message,
          ),
        );
        setDrafts((prev) => [...prev.filter((d) => !isBlank(d)), ...fromInputs(data.questions)]);
      },
    });
  };
  return { onFile, fileName, problems, loading: preview.isPending, error: preview.error };
}

/** Savol rasmi: `test_paper` maqsadida yuklanadi, fayl ID qoralamaga yoziladi. */
export function useImageUpload(setDrafts: Drafts) {
  const api = useApi();
  const [index, setIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onImage = (at: number, file: File) => {
    setIndex(at);
    setError(null);
    uploadFile(api, 'test_paper', file, () => {})
      .then((info) =>
        setDrafts((prev) =>
          prev.map((d, k) => (k === at ? { ...d, imageFileId: info.id, imageName: file.name } : d)),
        ),
      )
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setIndex(null));
  };
  return { onImage, uploadingIndex: index, error };
}

/** Yaratilgach: (ixtiyoriy) ochish, so'ng bitta test bo'lsa — uning sahifasi, aks holda ro'yxat. */
export function useAfterCreate(groupId: string) {
  const navigate = useNavigate();
  const open = useOpenTests();
  const afterCreate = async (ids: string[], openNow: boolean) => {
    if (openNow) await open.mutateAsync(ids).catch(() => undefined);
    const only = ids.length === 1 ? ids[0] : undefined;
    void navigate(
      only
        ? {
            to: '/group/$id/tests/$testId/online',
            params: { id: groupId, testId: only },
            replace: true,
          }
        : { to: '/group/$id/tests', params: { id: groupId }, replace: true },
    );
  };
  return { open, afterCreate };
}
