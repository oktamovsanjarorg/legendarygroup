import type { RoleCode } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { Section, useHaptic } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMe, useSession } from '../session/session.js';
import { CenterContactRow } from './center-contact.js';
import { RoleList } from './role-list.js';

/** C-04: sozlamalar — rol almashtirish (FR-AUTH-5); ota-onaga — markaz bilan bogʻlanish (T-564). */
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
    <main className="flex flex-col gap-2 px-3.5 py-4 desk:max-w-2xl">
      <h1 className="px-1 pb-2 text-xl font-semibold text-text">{t.settings.title}</h1>
      <h2 className="px-1 text-sm text-text-muted">{t.settings.role}</h2>
      <RoleList
        roles={me.roles}
        current={me.activeRole}
        busy={busy}
        onSelect={(r) => void change(r)}
      />
      {error && <p className="px-1 text-sm text-danger">{error}</p>}
      {me.activeRole === 'guardian' && (
        <div className="pt-2">
          <Section>
            <CenterContactRow />
          </Section>
        </div>
      )}
    </main>
  );
}
