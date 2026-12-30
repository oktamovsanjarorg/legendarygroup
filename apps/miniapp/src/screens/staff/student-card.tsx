import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section, TONE_COLORS } from '@lg/ui-tg';
import { Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { groupMark } from '../../data/student-card.js';
import { EmptyRow } from './form-kit.js';
import type { StudentHit } from './search.js';
import { StudentGone } from './student-gone.js';
import {
  ArchiveSection,
  ManageGroups,
  PastGroups,
  type StudentManageProps,
} from './student-manage.js';

const c = t.studentHome;

export interface Guardian {
  id?: string;
  isPrimary?: boolean;
  notify?: boolean;
  name: string;
  relation: string;
  phone: string;
  telegramLinked: boolean;
  /** T-523: botni bloklagan (faqat direktor/admin ko'radi). */
  botBlocked?: boolean;
}

/** «Asosiy» faqat bir nechta ota-ona boʻlsa yoziladi — bittasida ortiqcha. */
const guardianText = (g: Guardian, many: boolean) =>
  [
    g.relation,
    g.botBlocked ? `🚫 ${t.botBlocked.guardianBadge}` : g.telegramLinked ? c.inBot : c.notInBot,
    g.phone && formatPhone(g.phone),
    many && g.isPrimary && t.staffProfile.primary,
    g.notify === false && t.staffProfile.muted,
  ]
    .filter(Boolean)
    .join(' · ');

function GuardianRow({ g, many, onEdit }: { g: Guardian; many: boolean; onEdit?: () => void }) {
  const body = (
    <>
      <Avatar name={g.name} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="leading-snug font-semibold break-words text-text">{g.name}</span>
        <span className="text-sm text-text-muted">{guardianText(g, many)}</span>
      </span>
    </>
  );
  const cls = 'flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left';
  return (
    <li className="flex items-center gap-2 px-3.5 py-2">
      {onEdit ? (
        <button type="button" className={`${cls} active:opacity-60`} onClick={onEdit}>
          {body}
        </button>
      ) : (
        <span className={cls}>{body}</span>
      )}
      {g.phone && (
        <a
          href={`tel:${g.phone}`}
          aria-label={`${t.studentCard.call}: ${g.name}`}
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-white active:opacity-70"
          style={{ backgroundColor: TONE_COLORS.green }}
        >
          <Phone className="size-5" aria-hidden />
        </a>
      )}
    </li>
  );
}

function Guardians(p: {
  guardians: readonly Guardian[];
  onEdit?: (guardianId: string) => void;
  onAdd?: () => void;
}) {
  const many = p.guardians.length > 1;
  return (
    <Section title={c.parents} action={p.onAdd && { label: c.addParent, onClick: p.onAdd }}>
      {p.guardians.length === 0 && <EmptyRow text={t.staffProfile.noGuardians} />}
      {p.guardians.map((g) => {
        const { id } = g;
        const edit = id && p.onEdit ? () => p.onEdit?.(id) : undefined;
        return <GuardianRow key={g.phone || g.name} g={g} many={many} onEdit={edit} />;
      })}
    </Section>
  );
}

/** Boshqaruvsiz (ruxsati yoʻq) xodimga guruhlar — faqat nomi. */
const GroupNames = ({ groups }: { groups: readonly string[] }) =>
  groups.length === 0 ? null : (
    <Section title={groups.length > 1 ? c.groups : c.group}>
      {groups.map((g) => (
        <ListItem key={g} before={<Avatar name={g} text={groupMark(g)} />} title={g} />
      ))}
    </Section>
  );

/** Eng pastda: «Ketdi» (guruhda oʻqiyotgan) yoki arxiv amallari (T-530). */
function LeaveOrArchive(p: {
  manage: StudentManageProps;
  s: StudentHit;
  billingPending?: boolean;
}) {
  const { m, today, busy, onLeave } = p.manage;
  if (m.leaveFrom === null || !onLeave || !today) return <ArchiveSection {...p.manage} />;
  return (
    <StudentGone
      name={p.s.name}
      groups={m.groups.map((g) => g.name)}
      from={m.leaveFrom}
      today={today}
      debt={p.s.debt}
      billingPending={p.billingPending}
      busy={busy}
      onLeave={onLeave}
    />
  );
}

export interface StudentCardProps {
  s: StudentHit;
  guardians: readonly Guardian[];
  /** Toʻrtta son (`StudentNumbers`) va toʻlovlari (`StudentPayments`). */
  numbers?: ReactNode;
  /** `student.manage` bo'lsa — guruhdan chiqarish va arxiv (T-144). */
  manage?: StudentManageProps;
  /** T-554: titul kodi — guruhlari ostida. */
  titul?: ReactNode;
  /** Oxirgi kelmagan darslari va sababi (BR-31a). */
  absences?: ReactNode;
  /** MS-23: shaxsiy ma'lumotlar (T-152). */
  info?: ReactNode;
  /** T-234: `student.manage`siz xodim — ota-onani ochib uzadi. */
  onGuardian?: (guardianId: string) => void;
  billingPending?: boolean; // T-527: birinchi oy hisobi hali yozilmoqda
}

/** MS-05 oʻquvchi kartasi, «Umumiy» boʻlagi (T-552); tepasi — `StudentHead`. */
export function StudentCardView(p: StudentCardProps) {
  const { s, manage } = p;
  const active = manage && !manage.m.archived ? manage : undefined;
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-4 pb-6 desk:@container">
      {/* Kompyuterda: sonlar tepada, boʻlimlar ikki ustunda (tartibi telefondagidek). */}
      <div className="flex flex-col gap-4 @xl:block @xl:columns-2 @xl:gap-x-5 @xl:[&>*]:mb-5 @xl:[&>*]:break-inside-avoid">
        {p.numbers}
        {manage ? <ManageGroups {...manage} /> : <GroupNames groups={s.groups} />}
        {p.titul}
        {p.absences}
        <Guardians
          guardians={p.guardians}
          onEdit={active?.onGuardian ?? p.onGuardian}
          onAdd={active?.onAddGuardian}
        />
        {p.info}
        {manage && <PastGroups m={manage.m} onOpen={manage.onOpen} />}
        {manage && <LeaveOrArchive manage={manage} s={s} billingPending={p.billingPending} />}
      </div>
    </main>
  );
}
