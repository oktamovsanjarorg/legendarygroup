import type { PaymentCard } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ListItem, RowField, Section, StatusChip, ToneIcon, useMainButton } from '@lg/ui-tg';
import { Archive, Plus, Star } from 'lucide-react';
import { type ChangeEvent, useState } from 'react';
import { type CardForm, cardText, cardValid } from '../../data/staff-settings.js';
import { NewButton, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffSettings;

/** MS-32b Ikki va undan koʻp karta. */
export function CardsView(p: {
  cards: readonly PaymentCard[];
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  return (
    <Screen
      title={c.sections.cards}
      action={<NewButton label={c.addCard} text={c.newCard} onClick={p.onAdd} />}
      narrow
    >
      <Section footer={c.primaryHint}>
        {p.cards.map((x) => (
          <ListItem
            key={x.id}
            title={cardText(x.cardNumber)}
            subtitle={`${x.holderName} · ${x.bankName}`}
            after={x.isPrimary ? <StatusChip tone="success">{c.primary}</StatusChip> : undefined}
            onClick={() => p.onOpen(x.id)}
          />
        ))}
      </Section>
    </Screen>
  );
}

/** Ota-ona koʻradigan karta (saqlangani). */
const Preview = ({ card }: { card: PaymentCard }) => (
  <div className="flex flex-col gap-4 rounded-[18px] bg-[#1f3f8f] p-4 text-white">
    <span className="text-sm opacity-80">{card.isPrimary ? c.primaryCard : c.cardTitle}</span>
    <span className="text-[19px] font-bold tracking-wide break-words tabular-nums">
      {cardText(card.cardNumber)}
    </span>
    <span className="flex flex-wrap justify-between gap-x-3 text-sm">
      <span className="min-w-0 break-words">{card.holderName}</span>
      <span className="min-w-0 break-words opacity-80">{card.bankName}</span>
    </span>
  </div>
);

export interface CardViewProps {
  form: CardForm;
  /** Yangi karta — `null`. */
  saved: PaymentCard | null;
  saving: boolean;
  onForm: (f: CardForm) => void;
  onSave: () => void;
  onPrimary: () => void;
  onRemove: () => void;
  /** Bitta kartali sahifada: ikkinchisini qoʻshish. */
  onAddAnother?: (() => void) | undefined;
}

function CardActions(p: CardViewProps & { saved: PaymentCard; onAsk: () => void }) {
  return (
    <Section>
      {!p.saved.isPrimary && (
        <ListItem
          before={<ToneIcon icon={Star} tone="amber" />}
          title={c.makePrimary}
          disabled={p.saving}
          chevron
          onClick={p.onPrimary}
        />
      )}
      {p.onAddAnother && (
        <ListItem
          before={<ToneIcon icon={Plus} tone="slate" />}
          title={c.addAnother}
          chevron
          onClick={p.onAddAnother}
        />
      )}
      <ListItem
        before={<ToneIcon icon={Archive} tone="red" />}
        title={<span className="text-danger">{c.removeCard}</span>}
        subtitle={c.removeHint}
        disabled={p.saving}
        chevron
        onClick={p.onAsk}
      />
    </Section>
  );
}

export function CardView(p: CardViewProps) {
  const [ask, setAsk] = useState(false);
  useMainButton({
    text: p.saved ? c.save : c.addCard,
    disabled: !cardValid(p.form),
    loading: p.saving,
    onClick: p.onSave,
  });
  const field = (k: keyof CardForm) => ({
    value: p.form[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => p.onForm({ ...p.form, [k]: e.target.value }),
  });
  return (
    <Screen title={c.cardTitle} subtitle={c.cardSubtitle} narrow>
      {p.saved && <Preview card={p.saved} />}
      <Section>
        <RowField
          label={c.cardNumber}
          inputMode="numeric"
          autoComplete="off"
          maxLength={24}
          {...field('cardNumber')}
        />
        <RowField label={c.holder} autoComplete="off" maxLength={100} {...field('holderName')} />
        <RowField label={c.bank} autoComplete="off" maxLength={100} {...field('bankName')} />
      </Section>
      {p.saved && <CardActions {...p} saved={p.saved} onAsk={() => setAsk(true)} />}
      <ConfirmSheet
        open={ask}
        danger
        title={c.removeCardTitle}
        action={c.removeCard}
        onClose={() => setAsk(false)}
        onConfirm={p.onRemove}
      />
    </Screen>
  );
}
