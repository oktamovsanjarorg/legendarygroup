import { miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  ListItem,
  PillChoice,
  Section,
  SectionTitle,
  TextArea,
  ToneIcon,
  useClosingConfirmation,
  useMainButton,
} from '@lg/ui-tg';
import { Paperclip } from 'lucide-react';
import { useState } from 'react';

const c = t.announce;

export interface AnnounceViewProps {
  /** Ustoz asosiy boʻlgan guruhlar. */
  groups: readonly { id: string; name: string }[];
  groupId: string;
  /** `null` — hisoblanmoqda. */
  recipients: number | null;
  sending?: boolean;
  /** Hozir tun — eʼlon ertalab 08:00 da boradi. */
  night?: boolean;
  /** Tanlangan fayl nomi (FilePicker — T-019 oqimi, T-305). */
  fileName?: string;
  onGroup: (id: string) => void;
  onAttach: () => void;
  onSend: (text: string) => void;
}

/** MT-10 Eʼlon (faqat asosiy ustoz): guruh shu yerda; qaytarib boʻlmaydi — tasdiqlash oynasi. */
export function AnnounceView(p: AnnounceViewProps) {
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const n = p.recipients ?? 0;
  // Server: matn kamida 5 belgi.
  const ready = text.trim().length >= 5 && p.recipients !== null;
  useClosingConfirmation(ready);
  useMainButton({
    text: n > 0 ? c.sendTo.replace('{n}', String(n)) : c.send,
    onClick: () => setConfirm(true),
    disabled: !ready,
    loading: p.sending,
  });
  const name = p.groups.find((g) => g.id === p.groupId)?.name ?? '';
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-3 desk:w-full desk:max-w-2xl">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{c.title}</h1>
        <p className="text-sm text-text-muted">{c.hint}</p>
      </header>
      <section className="flex flex-col gap-2">
        <SectionTitle>{c.group}</SectionTitle>
        <PillChoice
          label={c.group}
          value={p.groupId}
          options={p.groups.map((g) => ({ value: g.id, label: g.name }))}
          onChange={(id) => id !== null && p.onGroup(id)}
        />
      </section>
      <TextArea
        label={c.text}
        placeholder={c.placeholder}
        value={text}
        maxLength={3500}
        onChange={(e) => setText(e.target.value)}
      />
      <Section>
        <ListItem
          before={<ToneIcon icon={Paperclip} tone="violet" />}
          title={p.fileName ?? c.attach}
          subtitle={p.fileName ? undefined : c.optional}
          chevron
          onClick={p.onAttach}
        />
      </Section>
      {p.night && <p className="px-1 text-sm text-text-muted">{c.night}</p>}
      <ActionSheet
        open={confirm}
        title={c.confirmTitle.replace('{group}', name).replace('{n}', String(n))}
        cancelLabel={t.attendance.cancel}
        onClose={() => setConfirm(false)}
        actions={[{ label: c.confirm, onSelect: () => (setConfirm(false), p.onSend(text.trim())) }]}
      />
    </main>
  );
}
