import { STAFF_ROLES, type StaffListItem, type StaffRole } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { ListItem, RowField, Section, ToneIcon, useMainButton } from '@lg/ui-tg';
import { GraduationCap, type LucideIcon, Phone, UserCog } from 'lucide-react';
import { isStaffRole, type PersonForm, personValid } from '../../data/staff-people.js';
import { useDeskList } from '../../desk/pane.js';
import { EmptyRow, NewButton, Screen } from './form-kit.js';
import { PeopleDesk } from './people-desk.js';
import { PersonRow } from './person-row.js';

const c = t.staffPeople;
const ORDER = ['director', 'admin', 'teacher'] as const;
type Held = (typeof ORDER)[number];

/** Odam bitta boʻlimda: eng yuqori vazifasida. */
const mainRole = (s: StaffListItem): Held => ORDER.find((r) => s.roles.includes(r)) ?? 'teacher';

function subtitleOf(s: StaffListItem, own: boolean, groups: number): string {
  const main = mainRole(s);
  const teaching = main === 'teacher' ? c.groupCount.replace('{n}', String(groups)) : null;
  const first = own ? c.you : (teaching ?? formatPhone(s.phone));
  const also = s.roles.filter((r) => isStaffRole(r) && r !== main).map((r) => t.roles[r]);
  const status = s.status === 'active' ? null : c.status[s.status];
  return [first, ...also, status].filter(Boolean).join(' · ');
}

/** Qoʻngʻiroq — havola (`tel:`): qator bilan alohida bosiladi. */
const Call = ({ phone, name }: { phone: string; name: string }) => (
  <a
    href={`tel:${phone}`}
    aria-label={`${t.staffKit.call}: ${name}`}
    className="flex size-11 items-center justify-center rounded-full bg-[#1f9d63] text-white active:opacity-70"
  >
    <Phone className="size-5" aria-hidden />
  </a>
);

export interface PeopleProps {
  items: readonly StaffListItem[];
  meId: string;
  /** Ustoz → guruhlari soni. */
  groups: ReadonlyMap<string, number>;
  onOpen: (id: string) => void;
  onAdd: () => void;
}

/** MS-31 Xodimlar (T-160): vazifasi boʻyicha ajratilgan, qoʻngʻiroq yonida. */
export function PeopleView(p: PeopleProps) {
  return useDeskList() ? <PeopleDesk {...p} /> : <PeopleList {...p} />;
}

function PeopleList(p: PeopleProps) {
  return (
    <Screen
      title={c.title}
      subtitle={c.count.replace('{n}', String(p.items.length))}
      action={<NewButton label={c.addLabel} text={c.add} onClick={p.onAdd} />}
    >
      {p.items.length === 0 && (
        <Section>
          <EmptyRow text={c.empty} />
        </Section>
      )}
      {ORDER.map((role) => {
        const list = p.items.filter((s) => mainRole(s) === role);
        if (list.length === 0) return null;
        return (
          <Section key={role} title={c.sections[role]}>
            {list.map((s) => (
              <PersonRow
                key={s.id}
                name={s.fullName}
                subtitle={subtitleOf(s, s.id === p.meId, p.groups.get(s.id) ?? 0)}
                end={s.id !== p.meId && <Call phone={s.phone} name={s.fullName} />}
                onOpen={() => p.onOpen(s.id)}
              />
            ))}
          </Section>
        );
      })}
    </Screen>
  );
}

const ROLE_LOOK: Record<StaffRole, LucideIcon> = { teacher: GraduationCap, admin: UserCog };
export const ROLE_TONE = { teacher: 'violet', admin: 'blue' } as const;
export const roleIcon = (r: StaffRole) => <ToneIcon icon={ROLE_LOOK[r]} tone={ROLE_TONE[r]} />;

const Radio = ({ on }: { on: boolean }) => (
  <span
    aria-hidden
    className={`flex size-6 items-center justify-center rounded-full border-2 ${on ? 'border-primary' : 'border-text-muted/40'}`}
  >
    {on && <span className="size-3 rounded-full bg-primary" />}
  </span>
);

function RolePick(p: { value: StaffRole | null; onChange: (r: StaffRole) => void }) {
  return (
    <Section title={c.role}>
      {[...STAFF_ROLES].reverse().map((r) => (
        <ListItem
          key={r}
          before={roleIcon(r)}
          title={t.roles[r]}
          subtitle={c.roleHints[r]}
          after={<Radio on={p.value === r} />}
          onClick={() => p.onChange(r)}
        />
      ))}
    </Section>
  );
}

/** Qoʻshish va tuzatish formasi. `role` — faqat yangi xodimda. */
export function PersonFormView(p: {
  form: PersonForm;
  role: StaffRole | null;
  /** Oʻz raqami — oʻzgarmaydi. */
  own: boolean;
  saving: boolean;
  onForm: (f: PersonForm) => void;
  onRole: (r: StaffRole) => void;
  onSave: () => void;
}) {
  const isNew = p.role !== null;
  useMainButton({
    text: isNew ? c.addAction : c.save,
    disabled: !personValid(p.form),
    loading: p.saving,
    onClick: p.onSave,
  });
  const hint = p.own ? c.ownPhoneHint : isNew ? c.phoneHint : c.phoneChangeHint;
  return (
    <Screen title={isNew ? c.newTitle : c.editTitle} narrow>
      <Section footer={hint}>
        <RowField
          label={c.fullName}
          autoComplete="off"
          maxLength={120}
          value={p.form.fullName}
          onChange={(e) => p.onForm({ ...p.form, fullName: e.target.value })}
        />
        <RowField
          label={c.phone}
          type="tel"
          inputMode="tel"
          disabled={p.own}
          value={p.form.phone}
          onChange={(e) => p.onForm({ ...p.form, phone: e.target.value })}
        />
      </Section>
      {isNew && <RolePick value={p.role} onChange={p.onRole} />}
    </Screen>
  );
}
