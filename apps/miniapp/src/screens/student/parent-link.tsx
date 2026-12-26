import { miniappMessages as t } from '@lg/i18n';
import { CopyField, InlineButton, PrimaryButton } from '@lg/ui-tg';
import { Lock, Users } from 'lucide-react';

const g = t.parentGate;

/** BR-52: tepadagi doimiy yozuv — ota-ona ulanguncha turadi, yopilmaydi, sahifani toʻsmaydi. */
export function ParentBarView({ onLink }: { onLink: () => void }) {
  return (
    <section
      aria-label={g.title}
      className="flex items-center gap-3 bg-warning-bg px-4 py-2 text-warning"
    >
      <Users className="size-5 shrink-0" aria-hidden />
      <p className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="text-base font-semibold">{g.title}</span>
        <span className="text-sm">{g.barHint}</span>
      </p>
      <button
        type="button"
        onClick={onLink}
        className="min-h-11 shrink-0 rounded-xl bg-primary px-4 text-base font-semibold text-primary-text active:opacity-80"
      >
        {g.barAction}
      </button>
    </section>
  );
}

/** Natijalar (va test natijasi) oʻrnida: nega yopiq, qanday ochiladi, ulash tugmasi. */
export function ResultsLockedView(p: {
  busy: boolean;
  url: string | null;
  error: string | null;
  /** «Tekshirish» bosilgan, ota-ona hali yoʻq. */
  notYet: boolean;
  onInvite: () => void;
  onCheck: () => void;
}) {
  return (
    <main className="flex flex-col gap-4 p-4 pb-6">
      <span className="mt-2 flex size-16 items-center justify-center self-center rounded-full bg-surface-alt text-text-muted">
        <Lock className="size-8" aria-hidden />
      </span>
      <h1 className="text-center text-2xl font-bold text-balance text-text">{g.lockedTitle}</h1>
      <p className="text-center text-base text-text-muted">{g.hint}</p>
      <p className="whitespace-pre-line rounded-xl bg-surface p-4 text-base text-text">{g.steps}</p>
      {p.error && (
        <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.error}
        </p>
      )}
      <PrimaryButton onClick={p.onInvite} disabled={p.busy}>
        {g.action}
      </PrimaryButton>
      {p.url && (
        <CopyField
          value={p.url}
          caption={t.guardianInvite.link}
          copyLabel={t.guardianInvite.copy}
          copiedLabel={t.guardianInvite.copied}
        />
      )}
      {p.notYet && (
        <p role="status" className="text-center text-sm text-warning">
          {g.notYet}
        </p>
      )}
      <InlineButton onClick={p.onCheck}>{g.check}</InlineButton>
    </main>
  );
}
