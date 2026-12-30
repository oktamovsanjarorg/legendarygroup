import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, PrimaryButton, Segmented, TextArea, useClosingConfirmation } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import type { StudentComment } from './student.js';

interface Props {
  studentName: string;
  saving?: boolean;
  error?: ReactNode;
  onSave: (text: string, visibility: StudentComment['visibility']) => void;
  onClose: () => void;
}

/** MT-06 → izoh yozish (FR-GRD-2) oynada: ota-onaga ko'rinadigan yoki ichki. */
export function CommentComposer(p: Props) {
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<StudentComment['visibility']>('parent');
  const ready = text.trim().length >= 3;
  useClosingConfirmation(text.trim().length > 0);
  return (
    <BottomSheet label={t.student.addComment} onClose={p.onClose}>
      <h2 className="px-1 text-xl font-bold text-text">{p.studentName}</h2>
      <TextArea
        label={t.student.comments}
        placeholder={t.student.commentPlaceholder}
        value={text}
        maxLength={2000}
        onChange={(e) => setText(e.target.value)}
      />
      <Segmented
        label={t.student.comments}
        value={visibility}
        onChange={setVisibility}
        options={[
          { value: 'parent', label: t.student.visibleToParent },
          { value: 'internal', label: t.student.internal },
        ]}
      />
      {p.error}
      <PrimaryButton
        disabled={!ready || p.saving === true}
        onClick={() => p.onSave(text.trim(), visibility)}
      >
        {t.student.saveComment}
      </PrimaryButton>
    </BottomSheet>
  );
}
