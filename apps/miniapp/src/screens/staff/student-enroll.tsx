import type { EnrollmentDto, FreezeDto } from '@lg/contracts';
import { formatMoney, formatYmd, miniappMessages as t, scoreText } from '@lg/i18n';
import {
  Avatar,
  type ChipTone,
  type IconTone,
  ListItem,
  Section,
  StatusChip,
  ToneIcon,
} from '@lg/ui-tg';
import {
  ArrowRightLeft,
  CalendarDays,
  LogOut,
  type LucideIcon,
  Percent,
  Snowflake,
} from 'lucide-react';
import { useState } from 'react';
import { freezeAction } from '../../data/staff-profile.js';
import { enrollmentDates } from '../../data/staff-student.js';
import { groupMark } from '../../data/student-card.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffEnroll;
const g = t.studentGroup;
const TONES: Record<EnrollmentDto['state'], ChipTone> = {
  upcoming: 'info',
  active: 'success',
  frozen: 'warning',
  ended: 'muted',
};

export const EnrollmentState = ({ state }: { state: EnrollmentDto['state'] }) => (
  <StatusChip tone={TONES[state]}>{c.states[state]}</StatusChip>
);

function FreezeRow(p: {
  f: FreezeDto;
  today: string;
  busy: boolean;
  onEnd: () => void;
  onCancel: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const action = freezeAction(p.f, p.today);
  const texts =
    action === 'cancel'
      ? { title: c.freezeCancelTitle, action: c.freezeCancel, run: p.onCancel }
      : { title: c.freezeEndTitle, action: c.freezeEnd, run: p.onEnd };
  return (
    <>
      <ListItem
        title={`${formatYmd(p.f.from)} – ${formatYmd(p.f.to)}`}
        subtitle={p.f.reason}
        after={action ? <span className="text-sm text-link">{texts.action}</span> : undefined}
        onClick={action && !p.busy ? () => setConfirm(true) : undefined}
      />
      <ConfirmSheet
        open={confirm}
        title={texts.title}
        action={texts.action}
        onClose={() => setConfirm(false)}
        onConfirm={texts.run}
      />
    </>
  );
}

export interface EnrollmentViewProps {
  e: EnrollmentDto;
  today: string;
  /** «Ustoz · Du, Ch 14:00–15:30». */
  info?: string | undefined;
  /** Chegirmadan keyingi oylik — serverdagi hisob (`discount.grant`siz — chegirmasiz narx). */
  monthly?: bigint | undefined;
  /** `student.manage`. */
  canManage: boolean;
  busy: boolean;
  /** T-537: kelgan/ketgan sanani tuzatish — tugagan aʼzolikda ham. */
  onDates: () => void;
  onTransfer: () => void;
  onFreeze: () => void;
  onLeave: () => void;
  /** `discount.grant` bo'lsa. */
  onDiscount?: () => void;
  onFreezeEnd: (freezeId: string) => void;
  onFreezeCancel: (freezeId: string) => void;
}

interface Action {
  icon: LucideIcon;
  tone: IconTone;
  title: string;
  sub?: string | undefined;
  danger?: boolean;
  run: (() => void) | undefined;
}

function actionsOf(p: EnrollmentViewProps): Action[] {
  const { e } = p;
  const open = e.endReason === null;
  const manage = p.canManage;
  const percent = e.discountPercent ? `${scoreText(e.discountPercent)}%` : g.noDiscount;
  const monthly =
    p.monthly === undefined
      ? undefined
      : g.perMonth.replace('{amount}', formatMoney(p.monthly, { withCurrency: false }));
  const list: (Action | false)[] = [
    manage && {
      icon: CalendarDays,
      tone: 'blue',
      title: g.startDate,
      sub: enrollmentDates(e),
      run: p.onDates,
    },
    {
      icon: Percent,
      tone: 'amber',
      title: c.discount,
      sub: [percent, monthly].filter(Boolean).join(', '),
      run: open ? p.onDiscount : undefined,
    },
    manage &&
      open && { icon: ArrowRightLeft, tone: 'violet', title: c.transfer, run: p.onTransfer },
    manage &&
      open && { icon: Snowflake, tone: 'teal', title: c.freeze, sub: g.freezeSub, run: p.onFreeze },
    manage &&
      open && {
        icon: LogOut,
        tone: 'red',
        title: c.leave,
        sub: g.removeSub,
        danger: true,
        run: p.onLeave,
      },
  ];
  return list.filter((x) => x !== false);
}

/** MS-23a Guruhi bosilganda (pastdan oyna): sana, chegirma, koʻchirish, muzlatish, chiqarish. */
export function EnrollmentView(p: EnrollmentViewProps) {
  const { e } = p;
  return (
    <>
      <div className="flex items-center gap-3 px-1 pt-1">
        <Avatar name={e.group.name} text={groupMark(e.group.name)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-lg leading-snug font-bold break-words text-text">{e.group.name}</h2>
          {p.info && <p className="text-sm text-text-muted">{p.info}</p>}
        </div>
        {e.state !== 'active' && <EnrollmentState state={e.state} />}
      </div>
      <Section>
        {actionsOf(p).map((a) => (
          <ListItem
            key={a.title}
            before={<ToneIcon icon={a.icon} tone={a.tone} />}
            title={a.danger ? <span className="text-danger">{a.title}</span> : a.title}
            subtitle={a.sub}
            chevron={a.run !== undefined}
            onClick={a.run}
          />
        ))}
      </Section>
      {e.freezes.length > 0 && (
        <Section title={c.freezes}>
          {e.freezes.map((f) => (
            <FreezeRow
              key={f.id}
              f={f}
              today={p.today}
              busy={p.busy || !p.canManage}
              onEnd={() => p.onFreezeEnd(f.id)}
              onCancel={() => p.onFreezeCancel(f.id)}
            />
          ))}
        </Section>
      )}
    </>
  );
}
