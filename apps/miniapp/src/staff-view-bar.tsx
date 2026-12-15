import { miniappMessages as t } from '@lg/i18n';
import { useNavigate } from '@tanstack/react-router';
import { Eye } from 'lucide-react';
import { useStaffView } from './session/staff-view.js';

const LABEL = { student: t.staffView.student, guardian: t.staffView.guardian } as const;

/**
 * Ko'rish rejimi paneli (skd StaffViewBar kabi): kim sifatida ko'rilayotgani, boshqa o'quvchi,
 * chiqish. Rejim yo'q — hech narsa chizilmaydi.
 */
export function StaffViewBar() {
  const { current, close } = useStaffView();
  const navigate = useNavigate();
  if (!current) return null;
  const btn = 'shrink-0 rounded-full bg-primary-text/20 px-3 py-1 text-xs font-semibold';
  return (
    <div
      role="status"
      className="flex items-center gap-2 bg-primary px-3 py-2 text-sm text-primary-text"
    >
      <Eye className="size-4 shrink-0" aria-hidden />
      <p className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="truncate font-semibold">{current.name}</span>
        <span className="truncate text-xs opacity-80">
          {t.staffView.bar.replace('{view}', LABEL[current.view])}
        </span>
      </p>
      <button type="button" className={btn} onClick={() => void navigate({ to: '/staff/view' })}>
        {t.staffView.change}
      </button>
      <button
        type="button"
        className={btn}
        onClick={() => {
          close();
          void navigate({ to: '/', replace: true });
        }}
      >
        {t.staffView.exit}
      </button>
    </div>
  );
}
