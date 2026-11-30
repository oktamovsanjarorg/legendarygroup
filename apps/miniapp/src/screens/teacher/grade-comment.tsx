import { miniappMessages as t } from '@lg/i18n';
import { Segmented, TextArea } from '@lg/ui-tg';
import { Lock, MessageSquare } from 'lucide-react';
import type { CommentDraft, LessonComment } from '../../data/grades-map.js';

const g = t.grades;

interface Props {
  name: string;
  saved: readonly LessonComment[];
  draft?: CommentDraft;
  disabled: boolean;
  onChange: (draft: CommentDraft) => void;
}

/** FR-GRD-2: darsdagi izohlar va yangisini yozish (ota-onaga yoki ichki). */
export function RowComments(p: Props) {
  const { draft } = p;
  return (
    <div className="flex w-full flex-col gap-2">
      {p.saved.map((c) => (
        <p key={c.id} className="flex gap-1.5 text-sm text-text-muted">
          {c.visibility === 'internal' ? (
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-label={t.student.internal} />
          ) : (
            <MessageSquare className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          )}
          <span className="min-w-0 break-words">{c.text}</span>
        </p>
      ))}
      {draft ? (
        <>
          <TextArea
            label={g.commentFor.replace('{name}', p.name)}
            placeholder={t.student.commentPlaceholder}
            value={draft.text}
            rows={3}
            maxLength={1000}
            disabled={p.disabled}
            onChange={(e) => p.onChange({ ...draft, text: e.target.value })}
          />
          <Segmented
            label={g.commentVisibility}
            value={draft.visibility}
            onChange={(visibility) => p.onChange({ ...draft, visibility })}
            options={[
              { value: 'guardian', label: t.student.visibleToParent },
              { value: 'internal', label: t.student.internal },
            ]}
          />
        </>
      ) : (
        !p.disabled && (
          <button
            type="button"
            onClick={() => p.onChange({ text: '', visibility: 'guardian' })}
            aria-label={g.addCommentFor.replace('{name}', p.name)}
            className="self-start text-sm text-link"
          >
            {g.addComment}
          </button>
        )
      )}
    </div>
  );
}
