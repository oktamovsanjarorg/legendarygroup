import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, StateShell, TextField, useMainButton } from '@lg/ui-tg';
import { Hourglass, Smartphone } from 'lucide-react';

const c = t.onboarding;

/** T-229: `name` — ism va raqam; `requested` — ustoz kutilmoqda; `typed` — raqamni qoʻlda yozish. */
export type OnboardPhase = 'name' | 'checking' | 'requested' | 'typed';

export interface OnboardingViewProps {
  phase: OnboardPhase;
  /** Telegram `requestContact`ni qo'llaydi (6.9+). */
  canShare: boolean;
  busy: boolean;
  error: string | null;
  fullName: string;
  /** Ism avval kiritilgan (raqamni yozishda qayta soʻralmaydi). */
  nameKnown: boolean;
  phone: string;
  onFullName: (v: string) => void;
  onPhone: (v: string) => void;
  onShare: () => void;
  onTyped: () => void;
  onSendTyped: () => void;
  onBack: () => void;
  onRefresh: () => void;
  onBot: () => void;
}

/** Ism-familiya: kamida ikki soʻz (bot va server bilan bir xil). */
export const nameReady = (v: string) =>
  v
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2).length >= 2;
const phoneReady = (v: string) => v.replace(/\D/g, '').length >= 9;

function useOnboardButton(p: OnboardingViewProps) {
  const old = !p.canShare;
  const by: Record<OnboardPhase, { text: string; onClick: () => void; ok: boolean }> = {
    name: { text: c.share, onClick: p.onShare, ok: nameReady(p.fullName) },
    checking: { text: c.share, onClick: p.onShare, ok: true },
    requested: { text: c.refresh, onClick: p.onRefresh, ok: true },
    typed: {
      text: c.send,
      onClick: p.onSendTyped,
      ok: phoneReady(p.phone) && nameReady(p.fullName),
    },
  };
  const b = by[p.phase];
  useMainButton({
    text: old ? c.backToBot : b.text,
    onClick: old ? p.onBot : b.onClick,
    loading: p.busy || p.phase === 'checking',
    disabled: !old && !b.ok,
  });
}

const Link = ({ text, onClick }: { text: string; onClick: () => void }) => (
  <Section>
    <ListItem title={<span className="text-link">{text}</span>} onClick={onClick} />
  </Section>
);

/** C-03 Xush kelibsiz (T-229, Q-131): ism → raqam → ulanadi yoki ustoz tasdigʻi. */
export function OnboardingView(p: OnboardingViewProps) {
  useOnboardButton(p);
  const error = p.error && (
    <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
      {p.error}
    </p>
  );
  if (!p.canShare)
    return (
      <StateShell
        icon={<Smartphone className="size-10" aria-hidden />}
        title={c.title}
        hint={c.oldClient}
      />
    );
  if (p.phase === 'requested')
    return (
      <StateShell
        icon={<Hourglass className="size-10" aria-hidden />}
        title={c.pendingTitle}
        hint={c.pendingHint}
      >
        {error}
        <Link text={c.typeOther} onClick={p.onTyped} />
      </StateShell>
    );
  const typed = p.phase === 'typed';
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold text-text">{typed ? c.typedTitle : c.title}</h1>
      <p className="text-sm text-text-muted">{typed ? c.typedHint : c.hint}</p>
      {error}
      {(!typed || !p.nameKnown) && (
        <TextField
          label={c.fullName}
          autoComplete="name"
          value={p.fullName}
          onChange={(e) => p.onFullName(e.target.value)}
        />
      )}
      {typed && (
        <TextField
          label={c.phone}
          type="tel"
          inputMode="tel"
          value={p.phone}
          onChange={(e) => p.onPhone(e.target.value)}
        />
      )}
      {typed ? (
        <Link text={c.back} onClick={p.onBack} />
      ) : (
        <p className="text-sm text-text-muted">{c.fullNameHint}</p>
      )}
    </main>
  );
}
