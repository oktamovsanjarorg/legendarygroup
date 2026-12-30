import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Icon } from './icon.js';
import { useDeskFocus } from './keys.js';

/** Kompyuter klaviaturasi: Enter yuboradi, Shift+Enter — yangi qator. Telefonda Enter doim yangi qator. */
const enterSends = (e: KeyboardEvent): boolean =>
  e.key === 'Enter' &&
  !e.shiftKey &&
  !e.nativeEvent.isComposing &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export interface ComposerProps {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  placeholder: string;
  sendLabel: string;
  /** Matnsiz ham yuborish mumkin (fayl biriktirilgan). */
  ready?: boolean;
  busy?: boolean;
  attach?: { label: string; accept?: string | undefined; onFile: (file: File) => void };
}

/** 📎: fayl tanlash oynasini ochadi. */
function Clip({
  label,
  accept,
  onFile,
  disabled,
}: NonNullable<ComposerProps['attach']> & { disabled: boolean | undefined }) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className="u-inp-clip"
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => picker.current?.click()}
      >
        <Icon name="clip" />
      </button>
      <input
        ref={picker}
        type="file"
        hidden
        accept={accept}
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/** Yozish joyi: 📎, matn bilan birga o'sadigan maydon va ➤. */
export function Composer(p: ComposerProps) {
  const field = useDeskFocus<HTMLTextAreaElement>();
  const can = !p.busy && (p.ready === true || p.value.trim() !== '');
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [p.value]);
  return (
    <form
      className="u-inp"
      onSubmit={(e) => {
        e.preventDefault();
        if (can) p.onSend();
      }}
    >
      {p.attach ? <Clip {...p.attach} disabled={p.busy} /> : null}
      <textarea
        ref={field}
        rows={1}
        value={p.value}
        placeholder={p.placeholder}
        aria-label={p.placeholder}
        onChange={(e) => p.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!enterSends(e)) return;
          e.preventDefault();
          if (can) p.onSend();
        }}
      />
      <button
        type="submit"
        className="u-inp-send"
        aria-label={p.sendLabel}
        title={p.sendLabel}
        disabled={!can}
        // Fokus matnda qolsin: telefonda klaviatura yopilib-ochilmaydi.
        onPointerDown={(e) => e.preventDefault()}
      >
        <Icon name="plane" />
      </button>
    </form>
  );
}
