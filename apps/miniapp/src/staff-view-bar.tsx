import { miniappMessages as t } from '@lg/i18n';
import { Eye } from 'lucide-react';
import { useEffect } from 'react';
import { useClock } from './data/deps.js';
import { exitViewSession, useViewSession } from './session/staff-view.js';

/**
 * Doimiy «👁 Ko'rish rejimi: <ism> — chiqish» tasmasi. Rejim yo'q — hech narsa chizilmaydi.
 * Token muddati tugashi bilan rejimdan o'zi chiqadi.
 */
export function StaffViewBar() {
  const session = useViewSession();
  const clock = useClock();
  const expiresAt = session?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const left = Math.max(0, Date.parse(expiresAt) - clock.now().getTime());
    const timer = setTimeout(exitViewSession, left);
    return () => clearTimeout(timer);
  }, [expiresAt, clock]);
  if (!session) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex items-center gap-2 bg-primary px-3 py-2 text-sm text-primary-text"
    >
      <Eye className="size-4 shrink-0" aria-hidden />
      <p className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate font-semibold">
          {t.staffView.bar.replace('{name}', session.name)}
        </span>
        <span className="truncate text-xs opacity-80">
          {t.staffView[session.view === 'student' ? 'student' : 'guardian']} ·{' '}
          {t.staffView.readOnlyShort}
        </span>
      </p>
      <button
        type="button"
        className="shrink-0 rounded-full bg-primary-text/20 px-3 py-1 text-xs font-semibold"
        onClick={exitViewSession}
      >
        {t.staffView.exit}
      </button>
    </div>
  );
}
