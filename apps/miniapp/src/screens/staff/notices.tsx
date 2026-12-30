import {
  GUARDIAN_NOTICE_TYPES,
  type NoticeAudience,
  type NoticeSettings,
  type NoticeType,
  STUDENT_NOTICE_TYPES,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section, Switch } from '@lg/ui-tg';
import { useState } from 'react';
import { ConfirmSheet } from './kit.js';

const n = t.staffNotices;

export interface NoticeChange {
  audience: NoticeAudience;
  type: NoticeType;
  on: boolean;
}

/** Boʻlimlar tartibi — maketdagidek; bitta tur bitta qatorda. */
const GROUPS: readonly { title: keyof typeof n.groups; types: readonly NoticeType[] }[] = [
  { title: 'attendance', types: ['attendance_absent', 'attendance_late'] },
  {
    title: 'tests',
    types: [
      'grade_recorded',
      'online_test_opened',
      'online_test_reminder',
      'test_results_published',
    ],
  },
  { title: 'payment', types: ['billing_reminder', 'billing_payment_confirmed'] },
  { title: 'reports', types: ['weekly_parent_report', 'monthly_parent_report', 'announcement'] },
];

const SENT: Record<NoticeAudience, readonly NoticeType[]> = {
  student: STUDENT_NOTICE_TYPES,
  guardian: GUARDIAN_NOTICE_TYPES,
};

/** Oʻchirishdan oldin bir marta soʻraladigan muhim xabarlar (egasi, 2026-12-29: ogohlantirish, taqiq emas). */
const IMPORTANT: readonly NoticeType[] = ['attendance_absent', 'billing_payment_confirmed'];

/** Kalit yoʻq — yoqilgan (serverdagi `noticeAllowed` bilan bir xil qoida). */
const isOn = (v: NoticeSettings, audience: NoticeAudience, type: NoticeType): boolean =>
  (v[audience] as Partial<Record<NoticeType, boolean>>)[type] ?? true;

const COL = 'flex w-[58px] shrink-0 justify-center min-[366px]:w-[66px]';

function Cell(p: {
  audience: NoticeAudience;
  type: NoticeType;
  value: NoticeSettings;
  onToggle: (c: NoticeChange) => void;
}) {
  const { audience, type } = p;
  if (!SENT[audience].includes(type))
    return (
      <span className={`${COL} text-text-muted`}>
        <span aria-hidden>—</span>
        <span className="sr-only">
          {n.audience[audience]}: {n.never}
        </span>
      </span>
    );
  return (
    <span className={COL}>
      <Switch
        on={isOn(p.value, audience, type)}
        label={`${n.types[type]}: ${n.audience[audience]}`}
        onChange={(on) => p.onToggle({ audience, type, on })}
      />
    </span>
  );
}

function NoticeRow(p: {
  type: NoticeType;
  value: NoticeSettings;
  onToggle: (c: NoticeChange) => void;
}) {
  const { type } = p;
  const day = n.days[p.value.weeklyReportDay - 1];
  const note = (n.notes as Partial<Record<NoticeType, string>>)[type];
  return (
    <li className="flex min-h-14 items-center py-1 pr-1.5 pl-3.5">
      <span className="min-w-0 flex-1 py-1">
        <span className="block text-base leading-snug font-semibold text-text">
          {type === 'weekly_parent_report'
            ? n.types[type].replace('{day}', day?.toLowerCase() ?? '')
            : n.types[type]}
        </span>
        {note && <span className="block text-sm text-text-muted">{note}</span>}
      </span>
      <Cell {...p} audience="student" />
      <Cell {...p} audience="guardian" />
    </li>
  );
}

/** «Oʻquvchi / Ota-ona» — ustunlar nomi; telefonda faqat birinchi boʻlim ustida. */
const Columns = ({ first }: { first: boolean }) => (
  <span
    aria-hidden
    className={`pr-1.5 text-[13px] font-semibold text-text-muted ${first ? 'flex' : 'hidden desk:flex'}`}
  >
    <span className={COL}>{n.audience.student}</span>
    <span className={COL}>{n.audience.guardian}</span>
  </span>
);

function WeeklyDay(p: { day: number; onDay: (day: number) => void }) {
  return (
    <Section title={n.weekly} footer={n.weeklyHint}>
      <li className="grid grid-cols-7 gap-1 p-2">
        {n.days.map((name, i) => {
          const on = p.day === i + 1;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              aria-label={name}
              onClick={() => !on && p.onDay(i + 1)}
              className={`min-h-11 rounded-xl text-[15px] font-semibold ${on ? 'bg-primary text-primary-text' : 'text-text hover:bg-surface active:bg-surface'}`}
            >
              {n.daysShort[i]}
            </button>
          );
        })}
      </li>
    </Section>
  );
}

/** T-568 (MS-32d) «Kimga qanday xabar boradi»: markaz boʻyicha bitta sozlama, darhol saqlanadi. */
export function NoticesView(p: {
  value: NoticeSettings;
  onToggle: (c: NoticeChange) => void;
  onDay: (day: number) => void;
}) {
  const [ask, setAsk] = useState<NoticeChange | null>(null);
  const toggle = (c: NoticeChange) =>
    !c.on && IMPORTANT.includes(c.type) ? setAsk(c) : p.onToggle(c);
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{n.title}</h1>
        <p className="text-sm text-text-muted">{n.subtitle}</p>
      </header>
      <div className="flex flex-col gap-4 desk:grid desk:grid-cols-2 desk:items-start desk:gap-x-5">
        {GROUPS.map((g, i) => (
          <section key={g.title} aria-label={n.groups[g.title]} className="flex flex-col gap-2">
            <div className="flex items-end justify-between">
              <h2 className="px-1 text-[15px] font-semibold text-text-muted">
                {n.groups[g.title]}
              </h2>
              <Columns first={i === 0} />
            </div>
            <Section>
              {g.types.map((type) => (
                <NoticeRow key={type} type={type} value={p.value} onToggle={toggle} />
              ))}
            </Section>
          </section>
        ))}
        <WeeklyDay day={p.value.weeklyReportDay} onDay={p.onDay} />
      </div>
      <p className="px-1 text-center text-sm text-text-muted">{n.always}</p>
      <ConfirmSheet
        open={ask !== null}
        danger
        title={n.offTitle}
        action={n.off}
        onClose={() => setAsk(null)}
        onConfirm={() => ask && p.onToggle(ask)}
      >
        {ask && (
          <p className="px-4 pb-2 text-sm text-text-muted">
            {n.offText
              .replace('{type}', n.types[ask.type])
              .replace('{who}', n.offWho[ask.audience])}
          </p>
        )}
      </ConfirmSheet>
    </main>
  );
}
