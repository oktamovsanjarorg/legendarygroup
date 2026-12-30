import { Avatar } from './avatar.js';

export interface ChildTab {
  id: string;
  /** Toʻliq ism («Tursunova Malika») — tugmada faqat ismi. */
  name: string;
}

interface Props {
  items: readonly ChildTab[];
  selected: string;
  onSelect: (id: string) => void;
  label: string;
}

/** Familiya avval yoziladi: aka-uka va opa-singilning familiyasi bir xil, ismi farq qiladi. */
const firstName = (name: string): string => name.trim().split(/\s+/)[1] ?? name;

/** Farzand almashtirgich (MG-01/02/05): bitta bo'lsa — chizilmaydi. */
export function ChildSwitcher({ items, selected, onSelect, label }: Props) {
  if (items.length < 2) return null;
  return (
    <div role="tablist" aria-label={label} className="-mx-3.5 flex gap-2 overflow-x-auto px-3.5">
      {items.map((c) => {
        const on = c.id === selected;
        return (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(c.id)}
            className={`flex min-h-12 shrink-0 items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-base ${on ? 'bg-primary/15 font-semibold text-primary' : 'bg-bg font-medium text-text hover:bg-surface-alt'}`}
          >
            <Avatar name={c.name} size="sm" />
            {firstName(c.name)}
          </button>
        );
      })}
    </div>
  );
}
