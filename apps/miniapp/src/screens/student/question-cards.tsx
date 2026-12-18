import type { AttemptQuestion } from '@lg/contracts';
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
          <li key={q.q} id={`q-${q.q}`} className="scroll-mt-24 rounded-xl bg-surface-alt p-3">
            <p className="break-words text-base font-semibold text-text">
              {q.q}. {q.text}
            </p>
            {q.imageUrl && (
              <img
                src={q.imageUrl}
                alt=""
                className="mt-2 max-h-64 w-full rounded-lg object-contain"
              />
            )}
            <div role="group" aria-label={`${q.q}`} className="mt-2 flex flex-col gap-2">
              {q.options.map((o, i) => {
                const l = LETTERS[i] ?? '';
                const on = value === l;
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={on}
                    onClick={() => p.onSet({ [String(q.q)]: on ? null : l })}
                    className={`flex min-h-11 items-start gap-2 rounded-lg border px-3 py-2 text-left text-base ${on ? 'border-link bg-link text-bg' : 'border-border bg-bg text-text'}`}
                  >
                    <b className="shrink-0 uppercase">{l}</b>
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
