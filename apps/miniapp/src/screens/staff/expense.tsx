import { EXPENSE_CATEGORIES } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  type FilePickState,
  ListItem,
  MoneyAmount,
  PillChoice,
  RowArea,
  Section,
  SectionTitle,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Archive, Camera, FileText } from 'lucide-react';
import { useState } from 'react';
import { Pair, Screen } from './form-kit.js';
import { type ExpenseForm, expenseReady } from '../../data/staff-finance.js';
import { ConfirmSheet } from './kit.js';
import { StartDateRow } from './start-date-row.js';

const c = t.fin;

export interface ExpenseViewProps {
  title: string;
  /** Tahrirlashda: «Kommunal · 10-dekabr». */
  subtitle?: string | undefined;
  today: string;
  form: ExpenseForm;
  saving: boolean;
  onForm: (f: ExpenseForm) => void;
  onSave: () => void;
  file: FilePickState;
  onPickFile: () => void;
  /** Saqlangan chek bor. */
  onOpenFile?: () => void;
  /** Tahrirlashda. */
  onDelete?: () => void;
}

/** Chek holati bir qatorda: tanlanmagan → yuklanmoqda → tayyor yoki xato. */
function fileText(file: FilePickState): string {
  if (file.kind === 'uploading') return t.staffKit.uploading;
  if (file.kind === 'ready') return file.name;
  return file.kind === 'error' ? file.message : c.receiptHint;
}

function Receipt({ p }: { p: ExpenseViewProps }) {
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={Camera} tone="violet" />}
        title={p.file.kind === 'ready' ? c.replaceReceipt : c.pickReceipt}
        subtitle={fileText(p.file)}
        chevron
        disabled={p.file.kind === 'uploading'}
        onClick={p.onPickFile}
      />
      {p.onOpenFile && (
        <ListItem
          before={<ToneIcon icon={FileText} tone="blue" />}
          title={c.openReceipt}
          chevron
          onClick={p.onOpenFile}
        />
      )}
    </Section>
  );
}

/** Summa va nimaga ketgani. */
function What({ form, onForm }: Pick<ExpenseViewProps, 'form' | 'onForm'>) {
  return (
    <>
      <MoneyAmount
        label={c.amount}
        hint={c.amountHint}
        value={form.amount}
        onChange={(amount) => onForm({ ...form, amount })}
      />
      <div className="flex flex-col gap-2">
        <SectionTitle>{c.category}</SectionTitle>
        <PillChoice
          label={c.category}
          value={form.category}
          options={EXPENSE_CATEGORIES.map((k) => ({ value: k, label: c.categories[k] }))}
          onChange={(category) => category && onForm({ ...form, category })}
        />
      </div>
    </>
  );
}

/** Sana, izoh, chek va (tahrirlashda) xato yozuvni chiqarish. */
function Details({ p, onRemove }: { p: ExpenseViewProps; onRemove: () => void }) {
  const { form, onForm } = p;
  return (
    <>
      <Section>
        <StartDateRow
          label={c.date}
          value={form.date}
          today={p.today}
          max={p.today}
          onPick={(date) => onForm({ ...form, date })}
        />
        <RowArea
          label={c.note}
          placeholder={c.optional}
          maxLength={1000}
          value={form.note}
          onChange={(e) => onForm({ ...form, note: e.target.value })}
        />
      </Section>
      <Receipt p={p} />
      {p.onDelete ? (
        <Section>
          <ListItem
            before={<ToneIcon icon={Archive} tone="red" />}
            title={<span className="text-danger">{c.remove}</span>}
            subtitle={c.removeHint}
            chevron
            onClick={onRemove}
          />
        </Section>
      ) : (
        <p className="px-3 text-[15px] text-text-muted">{c.salaryHint}</p>
      )}
    </>
  );
}

/** MS-18 Xarajat (T-142, FR-FIN-1): summa → nimaga → sana → MainButton. */
export function ExpenseView(p: ExpenseViewProps) {
  const { form, onForm } = p;
  const [confirm, setConfirm] = useState(false);
  const sum = form.amount === null ? '' : formatMoney(form.amount);
  useMainButton({
    text: p.onDelete || !sum ? c.save : c.saveSum.replace('{sum}', sum),
    // Chek yuklanayotganda saqlansa — cheksiz qolardi.
    disabled: !expenseReady(form, p.today) || p.file.kind === 'uploading',
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={p.title} subtitle={p.subtitle}>
      <Pair
        left={<What form={form} onForm={onForm} />}
        right={<Details p={p} onRemove={() => setConfirm(true)} />}
      />
      <ConfirmSheet
        open={confirm}
        title={c.removeTitle}
        action={c.removeAction}
        danger
        onClose={() => setConfirm(false)}
        onConfirm={() => p.onDelete?.()}
      />
    </Screen>
  );
}
