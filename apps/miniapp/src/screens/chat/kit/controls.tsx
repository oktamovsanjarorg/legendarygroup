import { type ReactNode, useEffect, useRef } from 'react';
import { cx } from './cx.js';
import { Icon, type IconName } from './icon.js';
import { tabKeys } from './keys.js';

/** Asosiy tugma. */
export function Button({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="u-btn" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

export const ButtonRow = ({ children }: { children: ReactNode }) => (
  <div className="u-btns">{children}</div>
);

export interface Option<V extends string> {
  value: V;
  label: string;
}

/** 2–4 variantdan bittasi. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly Option<V>[];
  /** `null` — hech biri: qiymat boshqa joyda tanlangan (masalan «Oraliq»). */
  value: V | null;
  onChange: (v: V) => void;
  label: string;
}) {
  return (
    <div className="u-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Ko'p tanlov. */
export function Chips<V extends string>({
  options,
  selected,
  onToggle,
  label,
}: {
  options: readonly Option<V>[];
  selected: readonly V[];
  onToggle: (v: V) => void;
  label: string;
}) {
  return (
    <div className="u-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={selected.includes(o.value)}
          onClick={() => onToggle(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Bitta belgili dumaloq tugma. */
export function IconButton(p: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="u-round"
      aria-label={p.label}
      title={p.label}
      onClick={p.onClick}
    >
      <Icon name={p.icon} />
    </button>
  );
}

/** Qidiruv maydoni; o'ngdagi belgi filtr oynasini ochadi (`filterOn` — filtr yoki saralash tanlangan). */
export function SearchBar(props: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  label: string;
  filterLabel?: string;
  filterOn?: boolean;
  onFilter?: (() => void) | undefined;
}) {
  return (
    <div className="u-find">
      <Icon name="search" />
      <input
        type="search"
        value={props.query}
        placeholder={props.placeholder}
        aria-label={props.label}
        enterKeyHint="search"
        autoComplete="off"
        onChange={(e) => props.onQuery(e.target.value)}
      />
      {props.onFilter ? (
        <button
          type="button"
          className={cx('u-find-f', props.filterOn && 'u-find-on')}
          aria-label={props.filterLabel}
          title={props.filterLabel}
          onClick={props.onFilter}
        >
          <Icon name="filter" />
        </button>
      ) : null}
    </div>
  );
}

export interface StripOption<V extends string> {
  value: V;
  label: string;
  /** 0 dan katta bo'lsa nom yonida doirachada. */
  count?: number | undefined;
}

/** Papkalar (Telegram kabi): gorizontal aylanadi, tanlangani tagida chiziq va doim koʻrinadi. */
export function Strip<V extends string>({
  options,
  selected,
  onSelect,
  label,
}: {
  options: readonly StripOption<V>[];
  selected: V;
  onSelect: (v: V) => void;
  label: string;
}) {
  const on = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // jsdom'da yoʻq; haqiqiy brauzerda tanlangan papka chetda qolib ketmasin.
    on.current?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [selected]);
  return (
    <div className="u-strip" role="tablist" aria-label={label} onKeyDown={tabKeys}>
      {options.map((o) => {
        const active = o.value === selected;
        return (
          <span key={o.value} className="u-strip-i">
            <button
              ref={active ? on : undefined}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className={cx('u-strip-b', active && 'u-strip-on')}
              onClick={() => onSelect(o.value)}
            >
              {o.label}
              {o.count ? <em>{o.count}</em> : null}
            </button>
          </span>
        );
      })}
    </div>
  );
}
