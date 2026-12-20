import { miniappMessages as t } from '@lg/i18n';
import { ONLINE_TEMPLATES } from '@lg/contracts';
import { Segmented, TextField, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { applyTemplate, EMPTY_FORM, type OnlineForm } from '../../data/teacher-online-map.js';

const m = t.onlineTeacher;

interface Props {
  groupName: string;
  creating?: boolean;
  error?: string;
  /** Forma to'g'ri bo'lsa true (MainButton yoqiladi). */
  valid: (f: OnlineForm) => boolean;
  onSubmit: (f: OnlineForm) => void;
  /** Oxirgi ishlatilgan sozlama (chip); nom bo'sh. */
  last?: OnlineForm | null;
  initial?: OnlineForm;
}

/** MT-12 «3 daqiqada test» (FR-TST-1): nom, savollar soni; «Qo'shimcha» — variantlar, vaqt, yopilish. */
export function OnlineCreateView({
  groupName,
  creating,
  error,
  valid,
  onSubmit,
  last,
  initial,
}: Props) {
  const [f, setF] = useState<OnlineForm>(initial ?? EMPTY_FORM);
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
      <TemplateChips
        current={f.template}
        last={last}
        onPick={(id) => setF((p) => applyTemplate(p, id))}
        onLast={() => last && setF((p) => ({ ...last, title: p.title }))}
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

/** Shablon chiplari: «Oxirgi» (bor bo'lsa) — boshida (11-ux §MT-12). */
function TemplateChips({
  current,
  last,
  onPick,
  onLast,
}: {
  current: OnlineForm['template'];
  last?: OnlineForm | null;
  onPick: (id: OnlineForm['template']) => void;
  onLast: () => void;
}) {
  const chip = (active: boolean) =>
    `min-h-11 rounded-full border px-4 text-sm font-semibold ${active ? 'border-link bg-link text-bg' : 'border-border text-text'}`;
  return (
    <div role="group" aria-label={m.templates} className="flex flex-wrap gap-2 px-2">
      {last && (
        <button type="button" className={chip(false)} onClick={onLast}>
          {m.templateLast.replace('{n}', last.questions)}
        </button>
      )}
      {ONLINE_TEMPLATES.map((tpl) => (
        <button
          key={tpl.id}
          type="button"
          aria-pressed={current === tpl.id}
          className={chip(current === tpl.id)}
          onClick={() => onPick(tpl.id)}
        >
          {m.templateNames[tpl.id]}
        </button>
      ))}
    </div>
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
          label={m.written}
          inputMode="numeric"
          value={f.written}
          onChange={(e) => set({ written: e.target.value.replace(/\D/gu, '') })}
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
