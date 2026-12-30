import { ANNOUNCEMENT_RECIPIENTS, ANNOUNCEMENT_TARGET_TYPES } from '@lg/contracts';
import { spacePhones, miniappMessages as t } from '@lg/i18n';
import {
  type FilePickState,
  FilePicker,
  ListItem,
  Section,
  TextArea,
  TextField,
  useMainButton,
} from '@lg/ui-tg';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { type AnnForm, annReady, annTargetReady } from '../../data/staff-announcements.js';
import { Fields, Screen } from './form-kit.js';
import { ChoiceSection, ConfirmSheet } from './kit.js';

const c = t.staffAnn;

interface Option {
  id: string;
  name: string;
}
export interface AnnFormViewProps {
  form: AnnForm;
  groups: readonly Option[];
  courses: readonly Option[];
  /** `null` — hisoblanmoqda. */
  count: number | null;
  /** Shulardan nechtasi botni bloklagan (ularga bormaydi). */
  blocked?: number;
  /** Hozir tun — «Hozir» yuborilsa ertalab 08:00 da boradi. */
  night?: boolean;
  /** Filial va fan filtrlari (guruhlarda bo'lsa). */
  places?: readonly string[];
  subjects?: readonly string[];
  /** «Shanba 09:00» tezkor tugmasi uchun `datetime-local` qiymati. */
  saturday?: string;
  file: FilePickState;
  sending: boolean;
  onForm: (f: AnnForm) => void;
  onPickFile: () => void;
  onSend: () => void;
}

const ANY = '';

function Target({ p }: { p: AnnFormViewProps }) {
  const { form, onForm } = p;
  if (form.targetType === 'course')
    return (
      <ChoiceSection
        title={c.pickCourse}
        value={form.targetId}
        options={p.courses.map((o) => ({ value: o.id, label: o.name }))}
        onChange={(targetId) => onForm({ ...form, targetId })}
      />
    );
  if (form.targetType === 'group') {
    const picked = new Set(
      form.groupIds.length ? form.groupIds : form.targetId ? [form.targetId] : [],
    );
    const toggle = (id: string) => {
      const next = new Set(picked);
      if (!next.delete(id)) next.add(id);
      onForm({ ...form, targetId: null, groupIds: [...next] });
    };
    return (
      <Section title={c.pickGroups}>
        {p.groups.map((g) => (
          <ListItem
            key={g.id}
            title={g.name}
            after={
              picked.has(g.id) ? <Check className="size-5 text-link" aria-hidden /> : undefined
            }
            onClick={() => toggle(g.id)}
          />
        ))}
      </Section>
    );
  }
  return null;
}

function Filters({ p }: { p: AnnFormViewProps }) {
  const { form, onForm } = p;
  if (form.targetType !== 'all') return null;
  const pick = (title: string, values: readonly string[], key: 'place' | 'subject') =>
    values.length > 0 && (
      <ChoiceSection
        title={title}
        value={form[key] ?? ANY}
        options={[
          { value: ANY, label: c.anyOption },
          ...values.map((v) => ({ value: v, label: v })),
        ]}
        onChange={(v) => onForm({ ...form, [key]: v === ANY ? null : v })}
      />
    );
  return (
    <>
      {pick(c.placeFilter, p.places ?? [], 'place')}
      {pick(c.subjectFilter, p.subjects ?? [], 'subject')}
    </>
  );
}

function Who({ p }: { p: AnnFormViewProps }) {
  const { form, onForm } = p;
  return (
    <>
      <ChoiceSection
        title={c.audience}
        value={form.targetType}
        options={ANNOUNCEMENT_TARGET_TYPES.map((value) => ({ value, label: c.audiences[value] }))}
        onChange={(targetType) =>
          onForm({ ...form, targetType, targetId: null, groupIds: [], place: null, subject: null })
        }
      />
      <Target p={p} />
      <Filters p={p} />
      <ChoiceSection
        title={c.recipientsTitle}
        value={form.recipients}
        options={ANNOUNCEMENT_RECIPIENTS.map((value) => ({
          value,
          label: c.recipientsOptions[value],
        }))}
        onChange={(recipients) => onForm({ ...form, recipients })}
      />
    </>
  );
}

function When({ p }: { p: AnnFormViewProps }) {
  const { form, onForm } = p;
  const later = form.scheduleAt !== '';
  return (
    <>
      <ChoiceSection
        title={c.whenTitle}
        value={later ? 'later' : 'now'}
        options={[
          { value: 'now', label: c.whenNow },
          { value: 'later', label: c.whenLater, hint: later ? undefined : c.scheduleHint },
        ]}
        onChange={(v) => onForm({ ...form, scheduleAt: v === 'now' ? '' : (p.saturday ?? '') })}
      />
      {later && (
        <Fields>
          <TextField
            label={c.scheduleAt}
            type="datetime-local"
            value={form.scheduleAt}
            onChange={(e) => onForm({ ...form, scheduleAt: e.target.value })}
          />
          {p.saturday && (
            <button
              type="button"
              className="self-start rounded-full bg-surface-alt px-3 py-1.5 text-sm font-medium text-link"
              onClick={() => onForm({ ...form, scheduleAt: p.saturday ?? '' })}
            >
              {c.saturday}
            </button>
          )}
        </Fields>
      )}
    </>
  );
}

function Preview({ form }: { form: AnnForm }) {
  if (form.body.trim() === '') return null;
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="px-1 text-[15px] font-semibold text-text-muted">{c.preview}</h2>
      <div className="max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-bg px-4 py-3 text-base text-text shadow-sm">
        <p className="font-semibold">{form.title.trim()}</p>
        {spacePhones(form.body.trim())}
      </div>
    </section>
  );
}

const countText = (n: number, blocked: number) =>
  n === 0
    ? c.nobody
    : blocked > 0
      ? c.countBlocked.replace('{n}', String(n - blocked)).replace('{m}', String(blocked))
      : c.count.replace('{n}', String(n));

const confirmTitle = (scheduleAt: string, reach: number, night: boolean): string =>
  scheduleAt !== ''
    ? c.confirmLater.replace('{at}', scheduleAt.replace('T', ' ')).replace('{n}', String(reach))
    : [c.confirm.replace('{n}', String(reach)), ...(night ? [c.night] : [])].join(' ');

/** MS-15 Yangi eʼlon: kimga → qachon → matn → ko'rib chiqish → tasdiq. */
export function AnnFormView(p: AnnFormViewProps) {
  const { form, onForm } = p;
  const [confirm, setConfirm] = useState(false);
  const later = form.scheduleAt !== '';
  const blocked = p.blocked ?? 0;
  const reach = Math.max(0, (p.count ?? 0) - blocked);
  useMainButton({
    text: later ? c.scheduleAction : c.send,
    disabled: !annReady(form, reach) || p.file.kind === 'uploading',
    loading: p.sending,
    onClick: () => setConfirm(true),
  });
  const night = !later && p.night === true;
  return (
    <Screen title={c.addAll}>
      <Who p={p} />
      <When p={p} />
      {night && (
        <p role="note" className="px-1 text-sm font-medium text-text">
          {c.night}
        </p>
      )}
      <Fields
        footer={annTargetReady(form) && p.count !== null ? countText(p.count, blocked) : undefined}
      >
        <TextField
          label={c.subject}
          maxLength={200}
          value={form.title}
          onChange={(e) => onForm({ ...form, title: e.target.value })}
        />
        <TextArea
          label={c.body}
          rows={5}
          maxLength={3500}
          value={form.body}
          onChange={(e) => onForm({ ...form, body: e.target.value })}
        />
      </Fields>
      <FilePicker
        label={c.file}
        state={p.file}
        pickLabel={c.pickFile}
        replaceLabel={c.replaceFile}
        uploadingLabel={t.staffKit.uploading}
        onPick={p.onPickFile}
      />
      <Preview form={form} />
      <ConfirmSheet
        open={confirm}
        title={confirmTitle(form.scheduleAt, reach, night)}
        action={later ? c.scheduleAction : c.send}
        onClose={() => setConfirm(false)}
        onConfirm={p.onSend}
      />
    </Screen>
  );
}
