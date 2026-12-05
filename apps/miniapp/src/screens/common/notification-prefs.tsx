import type { NotificationPreference, NotificationType } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section } from '@lg/ui-tg';

interface Props {
  items: readonly NotificationPreference[];
  /** Hozir saqlanayotgan tur (takroriy bosish — e'tiborsiz). */
  busy?: NotificationType | null;
  onToggle: (type: NotificationType, enabled: boolean) => void;
}

const labels: Partial<Record<NotificationType, string>> = t.undelivered.types;

/**
 * C-04 Bildirishnomalar (FR-RPT-4): har tur — kalit. Majburiy turlar (to'lov, davomat) —
 * o'chirib bo'lmaydi (server ham rad etadi).
 */
export function NotificationPrefsView({ items, busy, onToggle }: Props) {
  return (
    <Section title={t.settings.notifications} footer={t.settings.notificationsHint}>
      {items.map((p) => {
        const label = labels[p.type] ?? p.titleUz;
        const locked = p.isMandatory || busy === p.type;
        return (
          <label
            key={p.type}
            className="flex min-h-12 items-center justify-between gap-3 px-4 py-2"
          >
            <span className="flex flex-col">
              <span className="text-[15px] text-text">{label}</span>
              {p.isMandatory && (
                <span className="text-xs text-text-muted">{t.settings.mandatory}</span>
              )}
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label={label}
              checked={p.enabled}
              disabled={locked}
              onChange={(e) => !locked && onToggle(p.type, e.target.checked)}
              className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-border transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary checked:before:translate-x-4 disabled:cursor-default disabled:opacity-60"
            />
          </label>
        );
      })}
    </Section>
  );
}
