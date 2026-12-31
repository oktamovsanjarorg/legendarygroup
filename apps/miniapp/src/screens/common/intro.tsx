import type { RoleCode } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useMainButton } from '@lg/ui-tg';
import { ClipboardCheck, type LucideIcon, Sun, TrendingUp } from 'lucide-react';

export type IntroKind = 'teacher' | 'guardian' | 'staff';

/** Rol → kartochkalar to'plami; o'quvchi paneli kichik — tanishtiruvsiz. */
export const introKindOf = (role: RoleCode): IntroKind | null => {
  if (role === 'teacher') return 'teacher';
  if (role === 'guardian') return 'guardian';
  if (role === 'director' || role === 'admin') return 'staff';
  return null;
};

const ICONS: Record<IntroKind, LucideIcon> = {
  teacher: ClipboardCheck,
  guardian: TrendingUp,
  staff: Sun,
};

export interface IntroViewProps {
  kind: IntroKind;
  onDone: () => void;
}

/** C-06 Tanishtiruv (T-125, T-627): bitta ekran, MainButton — «Boshlash». */
export function IntroView({ kind, onDone }: IntroViewProps) {
  const card = t.intro[kind];
  const Icon = ICONS[kind];
  useMainButton({ text: t.intro.start, onClick: onDone });
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
      <span className="flex size-20 items-center justify-center rounded-full bg-primary text-primary-text">
        <Icon className="size-10" aria-hidden />
      </span>
      <h1 className="text-2xl font-semibold text-text">{card.title}</h1>
      <p className="max-w-sm text-base text-text-muted">{card.text}</p>
    </main>
  );
}
