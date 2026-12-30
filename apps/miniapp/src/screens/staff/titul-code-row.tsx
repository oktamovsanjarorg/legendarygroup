import { miniappMessages as t } from '@lg/i18n';
import { useId } from 'react';
import type { TitulCode } from '../../data/titul-code.js';

const c = t.titul;
const withCode = (s: string, code: number | string | null) => s.replace('{code}', String(code));

/** Holat → katta yozuv va ostidagi izoh. */
function texts(p: TitulCode): { title: string; hint: string } {
  if (p.text === '' && (p.state === 'ready' || p.state === 'own'))
    return { title: c.ready, hint: withCode(c.empty, p.code) };
  return {
    loading: { title: c.wait, hint: c.hint },
    ready: { title: c.ready, hint: c.hint },
    own: { title: c.own, hint: c.hint },
    typed: { title: c.typed, hint: c.hint },
    taken: {
      title: withCode(p.takenBy ? c.takenBy : c.taken, p.text).replace('{name}', p.takenBy ?? ''),
      hint: '',
    },
    bad: { title: c.bad, hint: '' },
    full: { title: c.full, hint: '' },
    noTeacher: { title: c.noTeacher, hint: c.noTeacherHint },
    unknown: { title: c.auto, hint: c.hint },
  }[p.state];
}

/** «Titul kodi» qatori: kod tayyor turadi; band boʻlsa — kimniki va boʻsh kod bir bosishda. */
export function TitulCodeRow(p: TitulCode) {
  const id = useId();
  const { title, hint } = texts(p);
  const wrong = p.state === 'taken' || p.state === 'bad';
  return (
    <li className="flex items-center gap-3 px-3.5 py-2.5">
      <div className="flex min-w-0 flex-1 flex-col">
        <label htmlFor={id} className="text-sm text-text-muted">
          {c.label}
        </label>
        <span
          role={wrong ? 'alert' : undefined}
          className={`text-[17px] leading-snug font-semibold break-words ${wrong ? 'text-danger' : 'text-text'}`}
        >
          {title}
        </span>
        {hint && <span className="text-sm text-text-muted">{hint}</span>}
        {p.state === 'taken' && p.code !== null && (
          <button
            type="button"
            onClick={() => p.onText(String(p.code))}
            className="-mb-2 min-h-11 self-start text-left text-[15px] font-semibold text-link hover:underline active:opacity-60"
          >
            {withCode(c.use, p.code)}
          </button>
        )}
      </div>
      {p.state !== 'noTeacher' && (
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          value={p.text}
          placeholder={p.code === null ? '—' : String(p.code)}
          aria-invalid={wrong || undefined}
          onChange={(e) => p.onText(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          className="h-12 w-[84px] shrink-0 appearance-none rounded-xl border-[1.5px] border-primary bg-bg text-center text-xl font-bold text-link tabular-nums outline-none hover:bg-primary/5 focus:ring-2 focus:ring-primary/25 aria-invalid:border-danger aria-invalid:text-danger"
        />
      )}
    </li>
  );
}
