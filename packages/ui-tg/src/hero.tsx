import type { ReactNode } from 'react';

export interface HeroStat {
  value: ReactNode;
  label: string;
}

interface HeroProps {
  /** Kichik yorliq: «Bugungi dars», «Dekabr tushumi». */
  label?: string;
  /** Asosiy gap — oʻsha odamning hozirgi eng muhim savoliga javob. */
  title: ReactNode;
  /** `xl` — yirik son (42 px), `md` — gap (30 px). */
  size?: 'md' | 'xl';
  hint?: ReactNode;
  /** Eʼtibor kerak («Darsga kelmadi»): qizil hoshiya. */
  alert?: boolean;
  /** Tun ustidagi yagona amal — `nur` rangida. */
  action?: { label: string; onClick: () => void; disabled?: boolean };
  /** Juft sonlar (chiziq ostida, ko'pi bilan 3 ta). */
  stats?: readonly HeroStat[];
  /** Qoʻshimcha mazmun: nur tasmasi, izoh. */
  children?: ReactNode;
}

/**
 * «Tun» bloki (docs/redesign/DESIGN.md): sahifada ko'pi bilan bitta; muhim gap bo'lmasa — yo'q.
 * Sarlavha — serif; ikkinchi matn `night-muted` (9,5:1), amal `light` ustida `night` yozuv (9,6:1).
 */
export function Hero({
  label,
  title,
  size = 'md',
  hint,
  alert,
  action,
  stats,
  children,
}: HeroProps) {
  return (
    <section
      data-alert={alert ? '' : undefined}
      className={`flex flex-col gap-3.5 rounded-[22px] bg-night p-5 text-night-text ${alert ? 'shadow-[inset_0_0_0_2px_var(--color-night-danger)]' : ''}`}
    >
      <div>
        {label && <p className="text-sm text-night-muted">{label}</p>}
        <h2
          className={`font-serif font-semibold leading-[1.12] tracking-[-0.01em] ${size === 'xl' ? 'text-[42px] tabular-nums' : 'text-[30px]'}`}
        >
          {title}
        </h2>
        {hint && <p className="mt-1 text-[15px] text-night-muted">{hint}</p>}
      </div>
      {children}
      {stats && stats.length > 0 && (
        <dl className="flex gap-5 border-t border-night-alt pt-3.5">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-1 flex-col-reverse">
              <dt className="mt-[3px] text-[13px] text-night-muted">{s.label}</dt>
              <dd className="font-serif text-2xl font-semibold leading-[1.1] tabular-nums">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.disabled}
          className="min-h-[50px] rounded-[14px] bg-light px-4 text-base font-semibold text-night active:opacity-80 disabled:opacity-60"
        >
          {action.label}
        </button>
      )}
    </section>
  );
}
