import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, Section, ToneIcon } from '@lg/ui-tg';
import { X } from 'lucide-react';
import { useState } from 'react';

const r = t.review;
type ReasonKey = keyof typeof r.reasons;
type Choice = ReasonKey | 'other';

function Option(p: { title: string; hint?: string | undefined; on: boolean; onPick: () => void }) {
  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={p.on}
        onClick={p.onPick}
        className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-left active:bg-surface"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-semibold text-text">{p.title}</span>
          {p.hint && <span className="text-sm text-text-muted">{p.hint}</span>}
        </span>
        <span
          aria-hidden
          className={`size-6 shrink-0 rounded-full border-2 ${p.on ? 'border-[7px] border-primary' : 'border-border'}`}
        />
      </button>
    </li>
  );
}

/** Rad etish sababi (majburiy, FR-PAY-4): tayyor sabab yoki oʻz matni — ota-onaga yuboriladi. */
export function RejectSheet(p: { onClose: () => void; onReject: (reason: string) => void }) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [own, setOwn] = useState('');
  const text = choice === 'other' ? own.trim() : choice ? r.reasons[choice] : '';
  const keys: Choice[] = [...(Object.keys(r.reasons) as ReasonKey[]), 'other'];
  return (
    <BottomSheet cards label={r.rejectTitle} onClose={p.onClose}>
      <header className="flex items-center gap-3 px-1">
        <ToneIcon icon={X} tone="red" />
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold text-text">{r.rejectTitle}</h2>
          <span className="text-sm text-text-muted">{r.rejectHint}</span>
        </span>
      </header>
      <Section>
        {keys.map((k) => (
          <Option
            key={k}
            title={k === 'other' ? r.otherReason : r.short[k]}
            hint={k === 'other' ? r.otherHint : k === 'unreadable' ? r.unreadableHint : undefined}
            on={choice === k}
            onPick={() => setChoice(k)}
          />
        ))}
      </Section>
      {choice === 'other' && (
        <input
          aria-label={r.otherReason}
          placeholder={r.otherPlaceholder}
          value={own}
          maxLength={300}
          onChange={(e) => setOwn(e.target.value)}
          className="min-h-12 w-full rounded-xl bg-bg px-3.5 text-base text-text outline-none placeholder:text-text-muted"
        />
      )}
      <button
        type="button"
        disabled={text.length < 3}
        onClick={() => p.onReject(text)}
        className="min-h-13 w-full shrink-0 rounded-2xl bg-danger text-base font-bold text-white disabled:opacity-40"
      >
        {r.reject}
      </button>
    </BottomSheet>
  );
}
