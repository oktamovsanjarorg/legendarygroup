import { miniappMessages as t } from '@lg/i18n';
import { BottomSheet, ListItem, SearchField, Section, ToneIcon } from '@lg/ui-tg';
import { useState } from 'react';
import {
  HELP_LOOKS,
  type HelpItemView,
  POPULAR,
  popularLook,
  popularTitle,
} from '../../data/help-look.js';
import { helpFor, type HelpSectionView } from '../../data/staff-help.js';
import { Screen } from './form-kit.js';

const c = t.staffHelp;

type Open = (item: HelpItemView) => void;

const Question = ({ item, onOpen }: { item: HelpItemView; onOpen: Open }) => (
  <ListItem title={item.q} chevron onClick={() => onOpen(item)} />
);

function Answer({ item, onClose }: { item: HelpItemView; onClose: () => void }) {
  return (
    <BottomSheet label={item.q} onClose={onClose}>
      <h2 className="text-lg font-bold text-text">{item.q}</h2>
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-base text-text">
        {item.steps.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      {item.note && <p className="text-sm text-text-muted">{item.note}</p>}
    </BottomSheet>
  );
}

function Popular({ sections, onOpen }: { sections: HelpSectionView[]; onOpen: Open }) {
  const all = sections.flatMap((s) => s.items);
  const items = POPULAR.flatMap((id) => all.filter((i) => i.id === id));
  if (items.length === 0) return null;
  return (
    <Section title={c.popular}>
      {items.map((i) => {
        const look = popularLook(i.id);
        return (
          <ListItem
            key={i.id}
            before={<ToneIcon icon={look.icon} tone={look.tone} />}
            title={popularTitle(i.id)}
            chevron
            onClick={() => onOpen(i)}
          />
        );
      })}
    </Section>
  );
}

/** Boʻlim bosilsa — savollari ostida ochiladi. */
function Sections({ sections, onOpen }: { sections: HelpSectionView[]; onOpen: Open }) {
  const [shown, setShown] = useState<string | null>(null);
  return (
    <Section title={c.sectionsTitle}>
      {sections.flatMap((s) => {
        const look = HELP_LOOKS[s.id];
        return [
          <ListItem
            key={s.id}
            before={look && <ToneIcon icon={look.icon} tone={look.tone} />}
            title={s.title}
            chevron
            onClick={() => setShown((x) => (x === s.id ? null : s.id))}
          />,
          ...(shown === s.id
            ? s.items.map((i) => <Question key={i.id} item={i} onOpen={onOpen} />)
            : []),
        ];
      })}
    </Section>
  );
}

/** MS-34 Yordam (T-163): qidiruv, koʻp soʻraladiganlar, boʻlimlar; savol bosilsa — qadamlar. */
export function HelpView(p: { permissions: readonly string[] }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<HelpItemView | null>(null);
  const sections = helpFor(p.permissions, query);
  return (
    <Screen title={c.title} narrow>
      <SearchField value={query} placeholder={c.search} clearLabel={c.clear} onChange={setQuery} />
      {sections.length === 0 && <p className="px-1 text-sm text-text-muted">{c.empty}</p>}
      {query.trim() === '' ? (
        <>
          <Popular sections={sections} onOpen={setOpen} />
          <Sections sections={sections} onOpen={setOpen} />
        </>
      ) : (
        sections.map((s) => (
          <Section key={s.id} title={s.title}>
            {s.items.map((i) => (
              <Question key={i.id} item={i} onOpen={setOpen} />
            ))}
          </Section>
        ))
      )}
      {open && <Answer item={open} onClose={() => setOpen(null)} />}
    </Screen>
  );
}
