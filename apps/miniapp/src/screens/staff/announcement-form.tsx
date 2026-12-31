import { miniappMessages as t } from '@lg/i18n';
import {
  type FilePickState,
  FilePicker,
  ListItem,
  RowField,
  Section,
  TextArea,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Clock } from 'lucide-react';
import { useState } from 'react';
import { annReady, annTargetReady } from '../../data/staff-announcements.js';
import { Who, type WhoProps } from './announcement-who.js';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffAnn;

export interface AnnFormViewProps extends WhoProps {
  /** `null` — hisoblanmoqda. */
  count: number | null;
  /** Shulardan nechtasi botni bloklagan (ularga bormaydi). */
  blocked?: number;
  /** Hozir tun — «Hozir» yuborilsa ertalab 08:00 da boradi. */
  night?: boolean;
  /** «Shanba 09:00» tezkor tugmasi uchun `datetime-local` qiymati. */
  saturday?: string;
  file: FilePickState;
  sending: boolean;
  onPickFile: () => void;
  onSend: () => void;
}

/** «Hozir ketadi» — yoki vaqti belgilanadi. */
function When({ p }: { p: AnnFormViewProps }) {
  const { form, onForm } = p;
  const later = form.scheduleAt !== '';
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={Clock} tone="slate" />}
        title={later ? c.whenLater : c.whenNow}
        subtitle={later ? c.scheduleHint : c.whenHint}
        after={<span className="font-semibold text-link">{later ? c.whenReset : c.whenSet}</span>}
        onClick={() => onForm({ ...form, scheduleAt: later ? '' : (p.saturday ?? '') })}
      />
      {later && (
        <RowField
          label={c.scheduleAt}
          type="datetime-local"
          value={form.scheduleAt}
          onChange={(e) => onForm({ ...form, scheduleAt: e.target.value })}
        />
      )}
    </Section>
  );
}

/** Tugma ostidagi eslatma: kimga bormaydi, tunda qachon boradi. */
function footnote(p: AnnFormViewProps, night: boolean): string {
  const counted = annTargetReady(p.form) && p.count !== null;
  return [
    counted && p.count === 0 ? c.nobody : null,
    counted && p.blocked ? c.blockedNote.replace('{m}', String(p.blocked)) : null,
    night ? c.night : null,
  ]
    .filter(Boolean)
    .join(' ');
}

const confirmTitle = (scheduleAt: string, reach: number, night: boolean): string =>
  scheduleAt !== ''
    ? c.confirmLater.replace('{at}', scheduleAt.replace('T', ' ')).replace('{n}', String(reach))
    : [c.confirm.replace('{n}', String(reach)), ...(night ? [c.night] : [])].join(' ');

const sendText = (p: AnnFormViewProps, reach: number): string => {
  if (p.form.scheduleAt !== '') return c.scheduleAction;
  return reach > 0 ? c.sendTo.replace('{n}', String(reach)) : c.send;
};

/** «Yangi eʼlon» (MS-15): kimga → matn → fayl va vaqt → tasdiq. */
export function AnnFormView(p: AnnFormViewProps) {
  const { form, onForm } = p;
  const [confirm, setConfirm] = useState(false);
  const later = form.scheduleAt !== '';
  const reach = Math.max(0, (p.count ?? 0) - (p.blocked ?? 0));
  const shown = annTargetReady(form) && p.count !== null ? reach : 0;
  useMainButton({
    text: sendText(p, shown),
    disabled: !annReady(form, reach) || p.file.kind === 'uploading',
    loading: p.sending,
    onClick: () => setConfirm(true),
  });
  const night = !later && p.night === true;
  const note = footnote(p, night);
  return (
    <Screen title={c.add} narrow>
      <Who {...p} />
      <Section>
        <RowField
          label={c.subject}
          maxLength={200}
          value={form.title}
          onChange={(e) => onForm({ ...form, title: e.target.value })}
        />
      </Section>
      <TextArea
        label={c.body}
        rows={5}
        maxLength={3500}
        value={form.body}
        onChange={(e) => onForm({ ...form, body: e.target.value })}
      />
      <FilePicker
        label={c.file}
        state={p.file}
        pickLabel={c.pickFile}
        replaceLabel={c.replaceFile}
        uploadingLabel={t.staffKit.uploading}
        onPick={p.onPickFile}
      />
      <When p={p} />
      {note && <p className="px-1 text-sm text-text-muted">{note}</p>}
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
