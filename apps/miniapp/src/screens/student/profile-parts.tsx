import type { NotificationPreference, NotificationType, StudentGuardian } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import { UserRound } from 'lucide-react';

const sp = t.studentPanel;

/** T-265: ulangan ota-onalar — ism, kimi, botga ulanganmi (telefon oʻquvchiga koʻrinmaydi). */
export function GuardianRows({ guardians }: { guardians: readonly StudentGuardian[] }) {
  if (guardians.length === 0) return <ListItem title={sp.noGuardians} />;
  return guardians.map((g) => (
    <ListItem
      key={g.guardianId}
      before={<UserRound className="size-5" aria-hidden />}
      title={g.fullName}
      subtitle={t.studentCard.relations[g.relation]}
      after={
        <span className={g.linked ? 'text-success' : 'text-warning'}>
          {g.linked ? sp.guardianLinked : sp.guardianNotLinked}
        </span>
      }
    />
  ));
}

function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-primary' : 'bg-border'}`}
    >
      <span
        className={`size-5 rounded-full bg-bg shadow transition-transform ${on ? 'translate-x-4' : ''}`}
      />
    </span>
  );
}

/** T-265: bildirishnoma sozlamalari — majburiylari yoqilgan va oʻzgarmaydi (FR-RPT-4). */
export function NotificationPrefsSection(p: {
  prefs: readonly NotificationPreference[];
  onToggle: (type: NotificationType, enabled: boolean) => void;
}) {
  return (
    <Section title={sp.notificationsTitle} footer={sp.notificationsHint}>
      {p.prefs.map((x) => (
        <li key={x.type} className="border-b border-border last:border-0">
          <button
            type="button"
            role="switch"
            aria-checked={x.enabled}
            disabled={x.isMandatory}
            onClick={() => p.onToggle(x.type, !x.enabled)}
            className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface disabled:opacity-60"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base text-text">{x.titleUz}</span>
              {x.isMandatory && <span className="text-sm text-text-muted">{sp.mandatory}</span>}
            </span>
            <Switch on={x.enabled} />
          </button>
        </li>
      ))}
    </Section>
  );
}
