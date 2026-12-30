import type { AttemptQuestion } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { Answers } from '../../data/attempt-map.js';

const LETTERS = 'abcdef';

/** F-07: savollar ilovada — matn, rasm, variantlar. Tanlanganini qayta bosish — o'chirish. */
export function QuestionCards(p: {
  questions: readonly AttemptQuestion[];
  answers: Answers;
  onSet: (patch: Answers) => void;
}) {
  return (
    <ol className="flex flex-col gap-3">
      {p.questions.map((q) => {
        const value = p.answers[String(q.q)] ?? null;
        return (
          <li key={q.q} id={`q-${q.q}`} className="scroll-mt-24 rounded-[18px] bg-bg p-4">
            <p className="text-sm text-text-muted">
              {t.onlineTest.questionNo.replace('{q}', String(q.q))}
            </p>
            <p className="text-lg font-semibold break-words text-text">{q.text}</p>
            {q.imageUrl && (
              <img
                src={q.imageUrl}
                alt=""
                className="mt-2 max-h-64 w-full rounded-lg object-contain"
              />
            )}
            <div role="group" aria-label={`${q.q}`} className="mt-3 flex flex-col gap-2">
              {q.options.map((o, i) => {
                const l = LETTERS[i] ?? '';
                const on = value === l;
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={on}
                    onClick={() => p.onSet({ [String(q.q)]: on ? null : l })}
                    className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-left text-base text-text ${on ? 'border-primary bg-primary/10' : 'border-border bg-bg'}`}
                  >
                    <b
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm uppercase ${on ? 'bg-primary text-primary-text' : 'bg-surface-alt text-text-muted'}`}
                    >
                      {l}
                    </b>
                    <span className="min-w-0 break-words">{o}</span>
                  </button>
                );
              })}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
