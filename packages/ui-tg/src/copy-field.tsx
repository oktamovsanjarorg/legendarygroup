import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

interface Props {
  value: string;
  caption?: string;
  copyLabel: string;
  copiedLabel: string;
  /** Test/Storybook uchun almashtiriladi. */
  copy?: (text: string) => Promise<void>;
  onCopied?: () => void;
  /** Karta raqami: yirik yozuv, «Nusxalash» — rangli tugmacha. */
  strong?: boolean;
}

/** Nusxalanadigan qiymat (karta raqami, MG-06): butun qator bosiladi, natija ko'rinadi. */
export function CopyField(p: Props) {
  const { value, caption, copyLabel, copiedLabel, copy, onCopied, strong } = p;
  const [done, setDone] = useState(false);
  const run = async () => {
    await (copy ?? ((s: string) => navigator.clipboard.writeText(s)))(value.replace(/\s/g, ''));
    setDone(true);
    onCopied?.();
    setTimeout(() => setDone(false), 2000);
  };
  const Icon = done ? Check : Copy;
  return (
    <button
      type="button"
      onClick={() => void run()}
      className={`flex min-h-14 w-full items-center text-left transition-colors hover:bg-surface active:bg-surface ${strong ? 'gap-2 rounded-[18px] bg-bg px-3.5 py-3.5 desk:border desk:border-border' : 'gap-3 rounded-xl bg-bg px-4 py-2'}`}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        {/* Uzun havola (boʻshliqsiz) oʻz ustunida sinadi — «Nusxalash» ustiga chiqmaydi. */}
        <span
          className={`text-text tabular-nums [overflow-wrap:anywhere] ${strong ? 'text-[19px] font-bold max-[374px]:text-[15px]' : 'font-mono text-lg tracking-wide max-[359px]:text-base max-[359px]:tracking-normal'}`}
        >
          {value}
        </span>
        {caption && <span className="text-sm text-text-muted">{caption}</span>}
      </span>
      <span
        className={`flex shrink-0 items-center gap-1 text-sm ${strong ? 'min-h-9 rounded-xl bg-primary/10 px-3 font-semibold text-primary max-[374px]:px-2.5' : 'font-medium text-link'}`}
      >
        {!strong && <Icon className="size-4" aria-hidden />}
        {done ? copiedLabel : copyLabel}
      </span>
    </button>
  );
}
