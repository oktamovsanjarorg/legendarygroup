import type { ChildNotificationSettings, ChildNotificationType } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { ChildSwitcher, ListItem, Section, Segmented } from '@lg/ui-tg';
import { useState } from 'react';

const m = t.notifySettings;
const DAYS = m.days.map((label, i) => ({ value: String(i + 1), label }));

export interface NotifyChange {
  weeklyReportDay?: number;
  child?: { studentId: string; type: ChildNotificationType; enabled: boolean };
}

interface Props {
  data: ChildNotificationSettings;
  saving?: boolean;
  onChange: (c: NotifyChange) => void;
}

function Toggle({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${on ? 'justify-end bg-primary' : 'justify-start bg-surface-alt'}`}
    >
      <span className="size-5 rounded-full bg-bg shadow-sm" />
    </span>
  );
}

/** C-04 ota-ona: farzand chiplari → xabar turlari (yoqish/oʻchirish), haftalik hisobot kuni (T-266). */
export function NotifySettingsView({ data, saving, onChange }: Props) {
  const [selected, setSelected] = useState(data.children[0]?.studentId ?? '');
  const child = data.children.find((c) => c.studentId === selected) ?? data.children[0];
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-3">
      <h1 className="px-1 text-2xl font-bold text-text">{m.title}</h1>
      <ChildSwitcher
        items={data.children.map((c) => ({ id: c.studentId, name: c.studentName }))}
        selected={child?.studentId ?? ''}
        onSelect={setSelected}
        label={m.child}
      />
      {child && (
        <Section title={m.types} footer={m.typesHint}>
          {child.preferences.map((p) => (
            <ListItem
              key={p.type}
              title={p.titleUz}
              disabled={saving}
              after={
                <>
                  <span className="sr-only">{p.enabled ? m.on : m.off}</span>
                  <Toggle on={p.enabled} />
                </>
              }
              onClick={() =>
                onChange({
                  child: { studentId: child.studentId, type: p.type, enabled: !p.enabled },
                })
              }
            />
          ))}
        </Section>
      )}
      <section className="flex flex-col gap-1.5 px-1">
        <h2 className="px-1 text-[15px] font-semibold text-text-muted">{m.weekly}</h2>
        <Segmented
          label={m.weekly}
          value={String(data.weeklyReportDay)}
          options={DAYS}
          onChange={(v) => onChange({ weeklyReportDay: Number(v) })}
        />
        <p className="px-1 text-sm text-text-muted">{m.weeklyHint}</p>
      </section>
    </main>
  );
}
