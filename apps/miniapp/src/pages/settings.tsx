import type { RoleCode } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ListItem, Section, useHaptic } from '@lg/ui-tg';
import { MessageSquareHeart } from 'lucide-react';
import { QueryView } from '../data/query-view.js';
import { useNotificationPrefs, useToggleNotification } from '../data/notification-prefs.js';
import { NotificationPrefsView } from '../screens/common/notification-prefs.js';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMe, useSession } from '../session/session.js';
import { RoleList } from './role-list.js';

/** C-04: sozlamalar — rol almashtirish (FR-AUTH-5), bildirishnomalar (FR-RPT-4), fikr (C-05). */
export function SettingsPage() {
  const me = useMe();
  const { selectRole } = useSession();
  const h = useHaptic();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<RoleCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const change = async (role: RoleCode) => {
    h.selection();
    setBusy(role);
    setError(null);
    try {
      await selectRole(role);
      h.success();
      await navigate({ to: '/' });
    } catch (e) {
      h.error();
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <main className="flex flex-col gap-2 p-4">
      <h1 className="px-1 pb-2 text-xl font-semibold text-text">{t.settings.title}</h1>
      <h2 className="px-1 text-sm uppercase text-text-muted">{t.settings.role}</h2>
      <RoleList
        roles={me.roles}
        current={me.activeRole}
        busy={busy}
        onSelect={(r) => void change(r)}
      />
      {error && <p className="px-1 text-sm text-danger">{error}</p>}
      <NotificationsSection />
      <Section>
        <ListItem
          before={<MessageSquareHeart className="size-5" aria-hidden />}
          title={t.settings.feedback}
          chevron
          onClick={() => void navigate({ to: '/feedback' })}
        />
      </Section>
    </main>
  );
}

function NotificationsSection() {
  const prefs = useNotificationPrefs();
  const toggle = useToggleNotification();
  return (
    <div className="-mx-2 pt-2">
      {toggle.isError && <p className="px-3 text-sm text-danger">{errorText(toggle.error)}</p>}
      <QueryView query={prefs}>
        {(items) => (
          <NotificationPrefsView
            items={items}
            busy={toggle.isPending ? (toggle.variables?.type ?? null) : null}
            onToggle={(type, enabled) => toggle.mutate({ type, enabled })}
          />
        )}
      </QueryView>
    </div>
  );
}
