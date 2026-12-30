import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, FIELD_BOX, PrimaryButton } from '@lg/ui-tg';
import { Pencil } from 'lucide-react';

const l = t.lesson;

/** Oʻtgan kun oʻzgartirildi (BR-30): «Saqlash» ustidagi bitta qator, bosilsa — yozish oynasi. */
export function ReasonRow(p: { value: string; disabled: boolean; onOpen: () => void }) {
  const text = p.value.trim();
  return (
    <button
      type="button"
      disabled={p.disabled}
      onClick={p.onOpen}
      className="flex min-h-11 w-full items-center gap-2 rounded-[13px] border border-border bg-bg px-3 text-left text-[clamp(14px,4vw,15px)] active:bg-surface-alt min-[360px]:px-3.5"
    >
      <Pencil className="size-[18px] shrink-0 text-link" aria-hidden />
      <span
        className={`min-w-0 flex-1 ${text ? 'truncate text-text' : 'leading-tight font-semibold text-balance text-link'}`}
      >
        {text || l.reasonAdd}
      </span>
      {!text && (
        <span className="shrink-0 text-[clamp(12.5px,3.6vw,14px)] text-text-muted">
          {l.reasonOptional}
        </span>
      )}
    </button>
  );
}

export function ReasonSheet(p: {
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet label={l.reasonTitle} onClose={p.onClose}>
      <h2 className="text-lg font-semibold text-text">{l.reasonTitle}</h2>
      <textarea
        autoFocus
        aria-label={l.reasonTitle}
        placeholder={l.reasonPlaceholder}
        value={p.value}
        rows={2}
        maxLength={500}
        onChange={(e) => p.onChange(e.target.value)}
        className={`min-h-[72px] w-full shrink-0 resize-none px-3.5 py-3 ${FIELD_BOX}`}
      />
      <p className="text-sm text-text-muted">{l.reasonHint}</p>
      <div className="shrink-0">
        <PrimaryButton onClick={p.onClose}>{l.reasonDone}</PrimaryButton>
      </div>
    </BottomSheet>
  );
}
