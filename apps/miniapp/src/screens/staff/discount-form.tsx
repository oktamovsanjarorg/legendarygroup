import type { DiscountPreview } from '@lg/contracts';
import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import {
  ListItem,
  PillChoice,
  RowField,
  Section,
  SectionTitle,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CalendarDays, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { parsePercent } from '../../data/staff-payments.js';
import { Screen } from './form-kit.js';
import { Amount, Change, sum } from './money-kit.js';

const c = t.staffDiscounts;
const s = t.studentForms;
const QUICK = [0, 5, 10, 15, 25] as const;
const OTHER = 'other';

export interface DiscountFormProps {
  student: string;
  group: string;
  initial: number;
  /** `null` — cheklov yoʻq (Director). */
  limit: number | null;
  /** Server hisobi — tanlangan foiz uchun; `undefined` — hali kelmagan. */
  preview?: DiscountPreview | undefined;
  /** Tanlangan foiz oʻzgardi (`null` — notoʻgʻri yozilgan). */
  onPercent: (percent: number | null) => void;
  saving: boolean;
  onSave: (v: { percent: number; reason: string; direct: boolean }) => void;
}

function Preview({ v, percent }: { v: DiscountPreview; percent: number }) {
  const line = percent > 0 ? s.percentLine.replace('{n}', String(percent)) : s.noDiscountLine;
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={CalendarDays} tone="blue" />}
        title={s.fromMonth.replace('{month}', capitalize(monthName(v.period)))}
        subtitle={line}
        after={<Change from={BigInt(v.before)} to={BigInt(v.after)} />}
      />
      {v.current && (
        <ListItem
          before={<ToneIcon icon={ReceiptText} tone="slate" />}
          title={s.monthBill.replace('{month}', capitalize(monthName(v.current.period)))}
          subtitle={s.unchanged}
          after={<Amount value={BigInt(v.current.amount)} />}
        />
      )}
    </Section>
  );
}

function buttonText(p: DiscountFormProps, direct: boolean): string {
  if (!direct) return c.sendRequest;
  if (!p.preview) return c.save;
  const monthly = sum(BigInt(p.preview.after));
  return s.saveWith.replace('{what}', s.perMonth.replace('{amount}', monthly));
}

/** Doimiy chegirma: limitdan yuqorisi — Directorga soʻrov (BR-18). */
export function DiscountFormView(p: DiscountFormProps) {
  const quick = (QUICK as readonly number[]).includes(p.initial);
  const [choice, setChoice] = useState(quick ? String(p.initial) : OTHER);
  const [custom, setCustom] = useState(quick ? '' : String(p.initial));
  const [reason, setReason] = useState('');
  const percent = choice === OTHER ? parsePercent(custom) : Number(choice);
  const direct = p.limit === null || percent === null || percent <= p.limit;
  useMainButton({
    text: buttonText(p, direct),
    disabled: percent === null || percent === p.initial || reason.trim().length < 3,
    loading: p.saving,
    onClick: () => percent !== null && p.onSave({ percent, reason: reason.trim(), direct }),
  });
  return (
    <Screen title={s.discountTitle} subtitle={`${p.student} · ${p.group}`} narrow>
      <div className="flex flex-col gap-2">
        <SectionTitle>{s.howMuch}</SectionTitle>
        <PillChoice
          label={s.howMuch}
          value={choice}
          options={[
            ...QUICK.map((n) => ({ value: String(n), label: n === 0 ? s.none : `${n}%` })),
            { value: OTHER, label: s.other },
          ]}
          onChange={(v) => {
            if (!v) return;
            setChoice(v);
            p.onPercent(v === OTHER ? parsePercent(custom) : Number(v));
          }}
        />
      </div>
      <Section footer={p.limit === null ? undefined : c.limit.replace('{n}', String(p.limit))}>
        {choice === OTHER && (
          <RowField
            label={s.percentField}
            inputMode="numeric"
            maxLength={3}
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value);
              p.onPercent(parsePercent(e.target.value));
            }}
          />
        )}
        <RowField
          label={c.reason}
          maxLength={500}
          autoComplete="off"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Section>
      {percent !== null && p.preview && <Preview v={p.preview} percent={percent} />}
    </Screen>
  );
}
