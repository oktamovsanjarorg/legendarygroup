import type { StaffDetail } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, Switch, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import {
  changedCalls,
  flip,
  PERMISSION_SECTIONS,
  type Toggle,
  toggleLabel,
  type ToggleDraft,
  togglesOf,
} from '../../data/permission-groups.js';
import { permissionRows, type toggleCall } from '../../data/staff-people.js';
import { Pair, Screen } from './form-kit.js';

const c = t.staffPeople;
type Section_ = keyof typeof PERMISSION_SECTIONS;

function ToggleRow(p: {
  toggle: Toggle;
  chosen: boolean | undefined;
  disabled: boolean;
  onFlip: () => void;
}) {
  const label = toggleLabel(p.toggle.key);
  const partial = p.chosen === undefined && p.toggle.state === 'partial';
  return (
    <ListItem
      title={label}
      subtitle={partial ? c.partial : undefined}
      after={
        <Switch
          on={p.chosen ?? p.toggle.state === 'on'}
          label={label}
          disabled={p.disabled}
          onChange={p.onFlip}
        />
      }
    />
  );
}

/** MS-31b Ruxsatlar (02 §4): guruhlangan almashtirgichlar, oʻzgarish «Saqlash» bilan. */
export function PermissionsView(p: {
  person: StaffDetail;
  saving: boolean;
  onSave: (calls: ReturnType<typeof toggleCall>[]) => void;
}) {
  const [draft, setDraft] = useState<ToggleDraft>({});
  const toggles = togglesOf(permissionRows(p.person));
  const calls = changedCalls(p.person.id, toggles, draft);
  useMainButton({
    text: c.save,
    disabled: calls.length === 0,
    loading: p.saving,
    onClick: () => p.onSave(calls),
  });
  const row = (x: Toggle) => (
    <ToggleRow
      key={x.key}
      toggle={x}
      chosen={draft[x.key]}
      disabled={p.saving}
      onFlip={() => setDraft((d) => flip(d, x))}
    />
  );
  const section = (name: Section_) => {
    const keys: readonly string[] = PERMISSION_SECTIONS[name];
    const list = toggles.filter((x) => keys.includes(x.key));
    return list.length > 0 && <Section title={c.permissionSections[name]}>{list.map(row)}</Section>;
  };
  const roles = p.person.roles.map((r) => t.roles[r].toLocaleLowerCase('uz')).join(', ');
  return (
    <Screen title={c.permissions} subtitle={`${p.person.fullName} · ${roles}`}>
      <Pair
        left={
          <>
            {section('money')}
            {section('students')}
          </>
        }
        right={
          <>
            {section('lessons')}
            {section('messages')}
            {section('control')}
          </>
        }
      />
    </Screen>
  );
}
