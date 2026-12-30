import { GUARDIAN_RELATIONS, type GuardianLookupResult } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  ListItem,
  PillChoice,
  type QuickAction,
  QuickActions,
  RowField,
  RowValue,
  Section,
  SectionTitle,
  StatusChip,
  Switch,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Bell, MessageCircle, Phone, QrCode, Star, Unlink } from 'lucide-react';
import { useState } from 'react';
import { type GuardianForm, guardianReady } from '../../data/staff-profile.js';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffGuardian;
const s = t.studentForms;

/** Kimi boʻladi, asosiymi, xabar oladimi — yangi va tahrir uchun umumiy. */
function LinkOptions(p: { form: GuardianForm; onForm: (f: GuardianForm) => void }) {
  const { form, onForm } = p;
  return (
    <>
      <div className="flex flex-col gap-2">
        <SectionTitle>{c.relation}</SectionTitle>
        <PillChoice
          label={c.relation}
          value={form.relation}
          options={GUARDIAN_RELATIONS.map((r) => ({ value: r, label: t.studentCard.relations[r] }))}
          onChange={(relation) => relation && onForm({ ...form, relation })}
        />
      </div>
      <Section>
        <ListItem
          before={<ToneIcon icon={Star} tone="amber" />}
          title={c.primary}
          subtitle={s.primaryShort}
          after={
            <Switch
              label={c.primary}
              on={form.isPrimary}
              onChange={(isPrimary) => onForm({ ...form, isPrimary })}
            />
          }
        />
        <ListItem
          before={<ToneIcon icon={Bell} tone="blue" />}
          title={c.notify}
          subtitle={s.notifyHint}
          after={
            <Switch
              label={c.notify}
              on={form.notify}
              onChange={(notify) => onForm({ ...form, notify })}
            />
          }
        />
      </Section>
    </>
  );
}

type Found = NonNullable<GuardianLookupResult['guardian']>;

const FoundNote = ({ g }: { g: Found }) => (
  <p role="status" className="flex flex-col rounded-xl bg-success-bg p-4 text-sm text-success">
    <span className="font-semibold">{c.found.replace('{name}', g.fullName)}</span>
    {g.children.length > 0 && (
      <span>
        {c.foundChildren.replace('{names}', g.children.map((x) => x.fullName).join(', '))}
      </span>
    )}
  </p>
);

const NameField = (p: { value: string; onChange: (v: string) => void }) => (
  <RowField
    label={c.name}
    autoComplete="off"
    maxLength={120}
    value={p.value}
    onChange={(e) => p.onChange(e.target.value)}
  />
);

/** Ota-ona qoʻshish: telefon bazada boʻlsa — oʻsha odam bogʻlanadi (aka-uka, opa-singil). */
export function GuardianNewView(p: {
  student: string;
  form: GuardianForm;
  found: Found | null;
  saving: boolean;
  onForm: (f: GuardianForm) => void;
  onSave: () => void;
}) {
  const { form, found, onForm } = p;
  useMainButton({
    text: s.add,
    disabled: !guardianReady(form, found?.fullName ?? null),
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={c.add} subtitle={p.student} narrow>
      <Section>
        <RowField
          label={c.phone}
          type="tel"
          inputMode="tel"
          value={form.phone}
          onChange={(e) => onForm({ ...form, phone: e.target.value })}
        />
        {!found && (
          <NameField value={form.fullName} onChange={(fullName) => onForm({ ...form, fullName })} />
        )}
      </Section>
      {found && <FoundNote g={found} />}
      <LinkOptions form={form} onForm={onForm} />
    </Screen>
  );
}

export interface GuardianActions {
  /** Botga ulangan va yozish huquqi bor. */
  onWrite?: (() => void) | undefined;
  /** Hali ulanmagan — havola va QR. */
  onInvite?: (() => void) | undefined;
}

function actionsOf(phone: string | null, a: GuardianActions): QuickAction[] {
  const items: QuickAction[] = [];
  if (phone)
    items.push({
      key: 'call',
      label: t.staffKit.call,
      icon: Phone,
      tone: 'green',
      href: `tel:${phone}`,
    });
  if (a.onWrite)
    items.push({ key: 'write', label: s.write, icon: MessageCircle, onClick: a.onWrite });
  if (a.onInvite)
    items.push({
      key: 'invite',
      label: s.invite,
      icon: QrCode,
      tone: 'violet',
      onClick: a.onInvite,
    });
  return items;
}

const relationName = (form: GuardianForm) => t.studentCard.relations[form.relation];

/** Ota-ona sahifasi: qoʻngʻiroq, yozish, taklif; ism, aloqa turi, uzish. */
export function GuardianEditView(
  p: GuardianActions & {
    student: string;
    /** Sahifa nomi — saqlangan ism. */
    name: string;
    form: GuardianForm;
    linked: boolean;
    saving: boolean;
    onForm: (f: GuardianForm) => void;
    onSave: () => void;
    onUnlink: () => void;
  },
) {
  const { form, onForm } = p;
  useMainButton({
    text: c.save,
    disabled: form.fullName.trim().length < 2,
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={p.name} subtitle={`${relationName(form)} · ${p.student}`} narrow>
      <QuickActions oneRow items={actionsOf(form.phone || null, p)} />
      <Section footer={c.phoneLocked}>
        <NameField value={form.fullName} onChange={(fullName) => onForm({ ...form, fullName })} />
        <li>
          <RowValue
            label={c.phone}
            value={form.phone ? formatPhone(form.phone) : '—'}
            after={
              <StatusChip tone={p.linked ? 'success' : 'muted'}>
                {p.linked ? s.linked : s.notLinked}
              </StatusChip>
            }
          />
        </li>
      </Section>
      <LinkOptions form={form} onForm={onForm} />
      <UnlinkSection name={p.name} busy={p.saving} onUnlink={p.onUnlink} />
    </Screen>
  );
}

/** «Oʻquvchidan uzish» — tasdiq bilan (tahrir va ustoz koʻrinishi uchun umumiy). */
function UnlinkSection(p: { name: string; busy: boolean; onUnlink: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <Section>
        <ListItem
          before={<ToneIcon icon={Unlink} tone="red" />}
          title={<span className="text-danger">{c.unlink}</span>}
          subtitle={s.otherKids}
          onClick={p.busy ? undefined : () => setConfirm(true)}
        />
      </Section>
      <ConfirmSheet
        open={confirm}
        danger
        title={c.unlinkTitle.replace('{name}', p.name)}
        action={c.unlink}
        onClose={() => setConfirm(false)}
        onConfirm={p.onUnlink}
      >
        <p className="px-4 pb-2 text-sm text-text-muted">{c.unlinkText}</p>
      </ConfirmSheet>
    </>
  );
}

/**
 * T-234: ustoz (`student.manage`siz) — ota-onani faqat koʻradi, qoʻngʻiroq qiladi va xato
 * ulangan boʻlsa uzadi (egasi: «ota-onani uzish huquqi ustozda ham boʻlishi kerak»).
 */
export function GuardianUnlinkView(p: {
  name: string;
  phone: string | null;
  busy: boolean;
  onUnlink: () => void;
}) {
  return (
    <Screen title={p.name} subtitle={p.phone ? formatPhone(p.phone) : undefined} narrow>
      <QuickActions oneRow items={actionsOf(p.phone, {})} />
      <UnlinkSection name={p.name} busy={p.busy} onUnlink={p.onUnlink} />
    </Screen>
  );
}
