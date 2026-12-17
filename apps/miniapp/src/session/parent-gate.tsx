import { miniappMessages as t } from '@lg/i18n';
import { PrimaryButton } from '@lg/ui-tg';
import { Users } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useCurrentStudent } from '../data/student-panel.js';
import { GuardianInviteBlock } from '../pages/guardian-invite.js';
import { SplashEnd } from '../splash.js';
import { useMe } from './session.js';
import { useStaffView } from './staff-view.js';

const g = t.parentGate;

/**
 * 38-band (Sanjar, 2026-12-15 — «majburiy»): oʻquvchi kirgan, lekin birorta ota-onasi botga
 * ulanmagan — ilova oʻrniga taklif ekrani. Xodim koʻrish rejimida toʻsilmaydi.
 *
 * Bu ekran `Routes` oʻrniga chiziladi, `useSplashUntilSettled` esa `Routes` ichida — shuning
 * uchun logotipni oʻzi yopadi (`SplashEnd`), aks holda u ekranni toʻsib, 12 s dan keyin
 * «Internet sekin» chiqarardi.
 */
export function ParentGate({ children }: { children: ReactNode }) {
  const me = useMe();
  const staffView = useStaffView().current;
  const own = me.activeRole === 'student' && !staffView;
  const student = useCurrentStudent(own);
  const [checked, setChecked] = useState(false);
  const id = own && student.data?.guardianTelegram === false ? student.data.id : null;
  if (id === null) return <>{children}</>;
  return (
    <main
      className="flex min-h-screen flex-col gap-4 p-4"
      style={{ paddingTop: 'calc(var(--lg-safe-top, 0px) + 1.5rem)' }}
    >
      <SplashEnd />
      <span className="flex size-16 items-center justify-center self-center rounded-full bg-primary text-primary-text">
        <Users className="size-8" aria-hidden />
      </span>
      <h1 className="text-center text-2xl font-bold text-text">{g.title}</h1>
      <p className="text-center text-text-muted">{g.hint}</p>
      <p className="whitespace-pre-line rounded-xl bg-surface p-3 text-sm text-text">{g.steps}</p>
      <GuardianInviteBlock studentId={id} hint={t.guardianInvite.studentHint} />
      {checked && !student.isFetching && (
        <p role="status" className="text-center text-sm text-warning">
          {g.notYet}
        </p>
      )}
      <PrimaryButton
        onClick={() => {
          setChecked(true);
          void student.refetch();
        }}
      >
        {g.check}
      </PrimaryButton>
    </main>
  );
}
