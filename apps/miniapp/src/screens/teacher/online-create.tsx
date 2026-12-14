import { miniappMessages as t } from '@lg/i18n';
import { Segmented, TextField, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import type { OnlineForm } from '../../data/teacher-online-map.js';

const m = t.onlineTeacher;

interface Props {
  groupName: string;
  creating?: boolean;
  error?: string;
  /** Forma to'g'ri bo'lsa true (MainButton yoqiladi). */
  valid: (f: OnlineForm) => boolean;
  onSubmit: (f: OnlineForm) => void;
}

/** MT-12 «3 daqiqada test» (FR-TST-1): nom, savollar soni; «Qo'shimcha» — variantlar, vaqt, yopilish. */
export function OnlineCreateView({ groupName, creating, error, valid, onSubmit }: Props) {
  const [f, setF] = useState<OnlineForm>({
    title: '',
    questions: '',
    variants: '4',
    timeLimit: '',
    closesAt: '',
  });
  const set = (patch: Partial<OnlineForm>) => setF((p) => ({ ...p, ...patch }));
  useClosingConfirmation(f.title.trim().length > 0);
  useMainButton({
    text: m.continue,
    onClick: () => onSubmit(f),
    disabled: !valid(f),
    loading: creating,
  });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{m.createTitle}</h1>
        <p className="text-sm text-text-muted">{groupName}</p>
      </header>
      {error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {error}
        </p>
      )}
      <TextField
        label={m.name}
        placeholder={m.namePlaceholder}
        value={f.title}
        maxLength={120}
        onChange={(e) => set({ title: e.target.value })}
      />
      <TextField
        label={m.questions}
        inputMode="numeric"
        value={f.questions}
        onChange={(e) => set({ questions: e.target.value.replace(/\D/gu, '') })}
      />
      <MoreFields f={f} set={set} />
    </main>
  );
}

function MoreFields({ f, set }: { f: OnlineForm; set: (p: Partial<OnlineForm>) => void }) {
  return (
    <details className="px-2">
      <summary className="cursor-pointer py-2 font-semibold text-text">{m.more}</summary>
      <div className="flex flex-col gap-4 pt-2">
        <Segmented
          label={m.variants}
          value={f.variants}
          options={[
            { value: '4', label: 'A–D' },
            { value: '5', label: 'A–E' },
          ]}
          onChange={(v) => set({ variants: v })}
        />
        <TextField
          label={m.timeLimit}
          inputMode="numeric"
          value={f.timeLimit}
          onChange={(e) => set({ timeLimit: e.target.value.replace(/\D/gu, '') })}
        />
        <TextField
          label={m.closesAt}
          type="datetime-local"
          value={f.closesAt}
          onChange={(e) => set({ closesAt: e.target.value })}
        />
      </div>
    </details>
  );
}
