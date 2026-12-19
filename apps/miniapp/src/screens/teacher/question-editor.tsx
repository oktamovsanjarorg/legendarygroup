import { miniappMessages as t } from '@lg/i18n';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useRef } from 'react';
import { canAddOption, type DraftQuestion, emptyQuestion } from '../../data/question-draft.js';

const m = t.questionTest;
const LETTERS = 'abcdef';
const field =
  'w-full rounded-lg border border-border bg-bg px-3 py-2 text-base text-text placeholder:text-text-muted';

export interface EditorProps {
  drafts: readonly DraftQuestion[];
  onChange: (next: DraftQuestion[]) => void;
  /** Rasm: faylni yuklaydi va qoralamaga yozadi. */
  onImage: (index: number, file: File) => void;
  uploadingIndex: number | null;
}

function ImageRow({ q, i, p }: { q: DraftQuestion; i: number; p: EditorProps }) {
  const input = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<DraftQuestion>) =>
    p.onChange(p.drafts.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  return (
    <div className="flex items-center gap-2">
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) p.onImage(i, f);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-link"
      >
        <ImagePlus className="size-5" aria-hidden />
        {p.uploadingIndex === i
          ? m.uploadingImage
          : (q.imageName ?? (q.imageFileId ? '✓' : m.attachImage))}
      </button>
      {q.imageFileId && (
        <button
          type="button"
          aria-label={m.removeImage}
          onClick={() => set({ imageFileId: null, imageName: null })}
          className="flex size-11 items-center justify-center text-text-muted"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

function Options({ q, i, p }: { q: DraftQuestion; i: number; p: EditorProps }) {
  const set = (patch: Partial<DraftQuestion>) =>
    p.onChange(p.drafts.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  return (
    <div className="flex flex-col gap-2">
      {q.options.map((o, k) => {
        const l = LETTERS[k] ?? '';
        const on = q.correct === l;
        return (
          <div key={l} className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={on}
              aria-label={`${m.markCorrect}: ${l.toUpperCase()}`}
              onClick={() => set({ correct: on ? '' : l })}
              className={`size-11 shrink-0 rounded-full border font-semibold uppercase ${on ? 'border-success bg-success text-bg' : 'border-border text-text'}`}
            >
              {l}
            </button>
            <input
              aria-label={`${i + 1}. ${m.option.replace('{l}', l.toUpperCase())}`}
              className={field}
              value={o}
              maxLength={300}
              onChange={(e) =>
                set({ options: q.options.map((x, n) => (n === k ? e.target.value : x)) })
              }
            />
          </div>
        );
      })}
      {canAddOption(q) && (
        <button
          type="button"
          onClick={() => set({ options: [...q.options, ''] })}
          className="min-h-11 self-start px-2 text-sm font-semibold text-link"
        >
          {m.addOption}
        </button>
      )}
    </div>
  );
}

/** F-07: savollarni qo'lda yozish — matn, rasm, variantlar (A–F), to'g'ri javob, ball. */
export function QuestionEditor(p: EditorProps) {
  return (
    <section className="flex flex-col gap-3 px-2">
      <h2 className="font-semibold text-text">{m.manual}</h2>
      {p.drafts.map((q, i) => (
        <div key={q.key} className="flex flex-col gap-2 rounded-xl bg-surface-alt p-3">
          <div className="flex items-center justify-between">
            <b className="text-text">{m.questionN.replace('{n}', String(i + 1))}</b>
            <button
              type="button"
              aria-label={`${m.removeQuestion} ${i + 1}`}
              onClick={() => p.onChange(p.drafts.filter((_, k) => k !== i))}
              className="flex size-11 items-center justify-center text-text-muted"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
          <textarea
            aria-label={`${i + 1}. ${m.questionText}`}
            className={field}
            rows={2}
            maxLength={1000}
            value={q.text}
            onChange={(e) =>
              p.onChange(p.drafts.map((d, k) => (k === i ? { ...d, text: e.target.value } : d)))
            }
          />
          <ImageRow q={q} i={i} p={p} />
          <Options q={q} i={i} p={p} />
          <label className="flex items-center gap-2 text-sm text-text-muted">
            {m.pointsLabel}
            <input
              inputMode="decimal"
              className={`${field} w-24`}
              value={q.points}
              onChange={(e) =>
                p.onChange(p.drafts.map((d, k) => (k === i ? { ...d, points: e.target.value } : d)))
              }
            />
          </label>
        </div>
      ))}
      <button
        type="button"
        onClick={() => p.onChange([...p.drafts, emptyQuestion()])}
        className="flex min-h-11 items-center gap-2 self-start px-2 font-semibold text-link"
      >
        <Plus className="size-5" aria-hidden />
        {m.addQuestion}
      </button>
    </section>
  );
}
