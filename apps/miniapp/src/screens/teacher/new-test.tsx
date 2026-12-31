import { miniappMessages as t } from '@lg/i18n';
import {
  FilePicker,
  type FilePickState,
  ListItem,
  Section,
  TextArea,
  TextField,
  useClosingConfirmation,
  useMainButton,
} from '@lg/ui-tg';
import { ChevronDown, ChevronUp, Users } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  checkAnswers,
  extraSummary,
  type NewTestForm,
  type NextStep,
} from '../../data/new-test-form.js';
import type { Whom } from '../../data/test-whom.js';
import { NewTestMore } from './new-test-more.js';

const n = t.newTest;

export interface NewTestProps {
  form: NewTestForm;
  onForm: (patch: Partial<NewTestForm>) => void;
  file: FilePickState;
  onPickFile: () => void;
  whom: Whom;
  /** «9-A, 9-B» — tanlanganlar nomi. */
  names: string;
  audience: number;
  next: NextStep;
  nowMs: number;
  saving: boolean;
  /** Oʻzgarish bor — Telegram yopishdan oldin soʻraydi. */
  dirty: boolean;
  errors: readonly string[];
  onWhom: () => void;
  onSubmit: () => void;
  /** Sarlavha ostida: test yaratish yoʻllari. */
  tabs?: ReactNode;
}

const buttonText = (next: NextStep): string => {
  if (next.kind === 'send') return n.sendTo.replace('{n}', String(next.count));
  if (next.kind === 'save') return n.save;
  return next.kind === 'whom' ? n.pickWhom : next.text;
};

const TONE = { empty: 'text-text-muted', ok: 'font-medium text-success', bad: 'text-danger' };

function AnswersField({ form, onForm }: Pick<NewTestProps, 'form' | 'onForm'>) {
  const check = checkAnswers(form);
  return (
    <div className="flex flex-col gap-2">
      <TextArea
        label={n.answers}
        rows={2}
        className="min-h-20"
        value={form.answers}
        placeholder={n.answersPlaceholder}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onForm({ answers: e.target.value })}
      />
      <p role="status" className={`break-words px-2 text-sm ${TONE[check.state]}`}>
        {check.text}
      </p>
    </div>
  );
}

function whomRow({ whom, names, audience }: Pick<NewTestProps, 'whom' | 'names' | 'audience'>) {
  if (whom.kind === 'nobody') return { title: n.whomNobody, hint: n.whomNobodyHint };
  if (!names) return { title: n.whomEmpty, hint: n.whomEmptyHint };
  return {
    title: n.whom.replace('{names}', names),
    hint: t.testsHub.students.replace('{n}', String(audience)),
  };
}

/** MT-12 «Yangi test» (FR-TST-1, T-535): nom, fayl, javoblar, kimga — bitta sahifada, bitta tugma. */
export function NewTestView(p: NewTestProps) {
  const [more, setMore] = useState(false);
  const whom = whomRow(p);
  useClosingConfirmation(p.dirty);
  useMainButton({
    text: buttonText(p.next),
    onClick: p.next.kind === 'whom' ? p.onWhom : p.onSubmit,
    disabled: p.next.kind === 'blocked',
    loading: p.saving,
  });
  const Arrow = more ? ChevronUp : ChevronDown;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{n.title}</h1>
      {p.tabs}
      {p.errors.length > 0 && (
        <ul role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {p.errors.map((e) => (
            <li key={e} className="break-words">
              {e}
            </li>
          ))}
        </ul>
      )}
      <TextField
        label={n.name}
        placeholder={n.namePlaceholder}
        value={p.form.title}
        maxLength={120}
        onChange={(e) => p.onForm({ title: e.target.value })}
      />
      <FilePicker
        label={n.file}
        state={p.file}
        pickLabel={n.filePick}
        replaceLabel={n.fileReplace}
        uploadingLabel={n.fileUploading}
        onPick={p.onPickFile}
      />
      <AnswersField form={p.form} onForm={p.onForm} />
      <Section>
        <ListItem
          before={<Users className="size-5 text-accent" aria-hidden />}
          title={whom.title}
          subtitle={whom.hint}
          chevron
          onClick={p.onWhom}
        />
        <ListItem
          title={n.more}
          subtitle={extraSummary(p.form, p.nowMs)}
          after={<Arrow className="size-5" aria-hidden />}
          onClick={() => setMore((x) => !x)}
        />
      </Section>
      {more && <NewTestMore form={p.form} onForm={p.onForm} />}
    </main>
  );
}
