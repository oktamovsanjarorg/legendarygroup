import type { StudentGuardian, StudentListRow } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, Section, StatusChip, ToneIcon, ToneMark } from '@lg/ui-tg';
import { QrCode, Settings, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { groupMark } from '../../data/student-card.js';
import { DeskColumns } from '../common/desk-columns.js';

const sp = t.studentPanel;

function Who({ s }: { s: StudentListRow }) {
  const groups = s.groups.map((g) => g.name).join(', ') || sp.noGroups;
  return (
    <header className="flex flex-col items-center gap-0.5 px-1 text-center desk:flex-row desk:gap-4 desk:text-left">
      <Avatar name={s.fullName} size="lg" />
      <div className="flex max-w-full min-w-0 flex-col gap-0.5">
        <h1 className="mt-1.5 max-w-full desk:mt-0 text-2xl leading-tight font-bold break-words text-text">
          {s.fullName}
        </h1>
        <p className="max-w-full text-[15px] break-words text-text-muted">
          {groups} · {sp.code.replace('{n}', String(s.code))}
        </p>
        {s.phone && (
          <p className="text-[15px] text-text-muted tabular-nums">{formatPhone(s.phone)}</p>
        )}
      </div>
    </header>
  );
}

/** T-265: ulangan ota-onalar — ism, kimi, botdami (telefoni oʻquvchiga koʻrinmaydi). */
export function GuardianRows({ guardians }: { guardians: readonly StudentGuardian[] }) {
  return guardians.map((g) => (
    <ListItem
      key={g.guardianId}
      before={<Avatar name={g.fullName} />}
      title={g.fullName}
      subtitle={sp.relations[g.relation]}
      after={
        <StatusChip tone={g.linked ? 'success' : 'warning'}>
          {g.linked ? sp.inBot : sp.notInBot}
        </StatusChip>
      }
    />
  ));
}

export interface StudentProfileProps {
  student: StudentListRow;
  /** Yuklanmaguncha — boʻsh: «Ota-onani ulash» baribir turadi. */
  guardians: readonly StudentGuardian[];
  /** Guruh → ustoz ismi; hali kelmagan boʻlsa — yoʻq. */
  teachers: Readonly<Record<string, string>>;
  onInvite: () => void;
  onGroup: () => void;
  /** Faqat rol almashtirish kerak boʻlganda (bir nechta rol) — aks holda sahifa boʻsh. */
  onSettings?: (() => void) | undefined;
  /** «Markaz bilan bogʻlanish» qatori. */
  contact?: ReactNode;
  /** «Ulash» yozuvi shu boʻlimga olib keladi (BR-52). */
  parentSectionId?: string;
}

function Groups(p: Pick<StudentProfileProps, 'student' | 'teachers' | 'onGroup'>) {
  const { groups } = p.student;
  return (
    <Section title={groups.length > 1 ? sp.groupsTitle : sp.groupTitle}>
      {groups.length === 0 && (
        <ListItem title={<span className="font-normal text-text-muted">{sp.noGroups}</span>} />
      )}
      {groups.map((g) => {
        const mark = groupMark(g.name);
        return (
          <ListItem
            key={g.id}
            before={
              mark ? <ToneMark text={mark} tone="blue" /> : <ToneIcon icon={Users} tone="blue" />
            }
            title={g.name}
            subtitle={p.teachers[g.id]}
            chevron
            onClick={p.onGroup}
          />
        );
      })}
    </Section>
  );
}

/** M-STU-04 Profil (T-564): kimligi, ota-onasi, guruhi, markaz va sozlamalar. */
export function StudentProfileView(p: StudentProfileProps) {
  return (
    <main className="flex flex-col gap-5 px-3.5 pt-4 pb-6 desk:@container">
      <Who s={p.student} />
      <DeskColumns
        left={
          <div id={p.parentSectionId}>
            <Section
              title={t.guardianInvite.studentSection}
              action={{ label: sp.addGuardian, onClick: p.onInvite }}
            >
              <GuardianRows guardians={p.guardians} />
              <ListItem
                before={<ToneIcon icon={QrCode} tone="violet" />}
                title={sp.linkGuardian}
                subtitle={sp.linkGuardianHint}
                chevron
                onClick={p.onInvite}
              />
            </Section>
          </div>
        }
        right={
          <>
            <Groups student={p.student} teachers={p.teachers} onGroup={p.onGroup} />
            <Section>
              {p.contact}
              {p.onSettings && (
                <ListItem
                  before={<ToneIcon icon={Settings} tone="slate" />}
                  title={t.settings.title}
                  chevron
                  onClick={p.onSettings}
                />
              )}
            </Section>
          </>
        }
      />
    </main>
  );
}
