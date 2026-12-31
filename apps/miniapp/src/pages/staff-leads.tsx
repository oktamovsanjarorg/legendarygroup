import type { LeadDto, LeadStatus } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { QueryView } from '../data/query-view.js';
import {
  useLead,
  useLeadCounts,
  useLeadSave,
  useLeads,
  useLeadStats,
} from '../data/staff-leads.js';
import { useOpenGroups } from '../data/staff-new.js';
import { useUpcomingLessons } from '../data/staff-org.js';
import { LostSheet, TrialSheet } from '../screens/staff/lead-sheets.js';
import { LeadsView, LeadView } from '../screens/staff/leads.js';
import { ErrorNotice } from './notice.js';

/** «Qiziqqanlar» (MS-09, T-133). */
export function StaffLeadsPage() {
  const navigate = useNavigate();
  const today = useClock().today();
  const [status, setStatus] = useState<LeadStatus>('new');
  const [q, setQ] = useState('');
  const query = useLeads(status, q);
  const total = useLeadStats().data?.total;
  const counts = useLeadCounts(q).data;
  return (
    <QueryView query={query}>
      {(items) => (
        <LeadsView
          items={items}
          status={status}
          counts={counts}
          query={q}
          today={today}
          summary={total ? t.leads.month.replace('{n}', String(total.total)) : null}
          onStatus={setStatus}
          onQuery={setQ}
          onOpen={(l) => void navigate({ to: '/staff/leads/$id', params: { id: l.id } })}
          onAdd={() => void navigate({ to: '/staff/leads/new' })}
        />
      )}
    </QueryView>
  );
}

interface SheetProps {
  lead: LeadDto;
  onClose: () => void;
}

function Trial({ lead, onClose }: SheetProps) {
  const groups = useOpenGroups();
  const [groupId, setGroupId] = useState<string | null>(null);
  const lessons = useUpcomingLessons(groupId);
  const save = useLeadSave(lead.id);
  const error = save.error ?? groups.error ?? lessons.error;
  return (
    <TrialSheet
      name={lead.fullName}
      groups={groups.data ?? []}
      groupId={groupId}
      lessons={lessons.data ?? []}
      saving={save.isPending}
      notice={error ? <ErrorNotice error={error} /> : null}
      onClose={onClose}
      onGroup={setGroupId}
      onSave={(lessonId) =>
        save.mutate({ path: 'trial', body: { lessonId } }, { onSuccess: onClose })
      }
    />
  );
}

function Lost({ lead, onClose }: SheetProps) {
  const save = useLeadSave(lead.id);
  return (
    <LostSheet
      name={lead.fullName}
      saving={save.isPending}
      notice={save.error ? <ErrorNotice error={save.error} /> : null}
      onClose={onClose}
      onSave={(lostReason) =>
        save.mutate(
          { path: 'status', body: { status: 'lost', lostReason } },
          { onSuccess: onClose },
        )
      }
    />
  );
}

type Sheet = 'trial' | 'lost';

function LeadPage({ id, initial }: { id: string; initial?: Sheet }) {
  const navigate = useNavigate();
  const today = useClock().today();
  const query = useLead(id);
  const save = useLeadSave(id);
  const [sheet, setSheet] = useState<Sheet | null>(initial ?? null);
  const params = { id };
  const close = () => {
    setSheet(null);
    // Eski havoladan kelgan: manzil kartochkaniki boʻladi, orqaga bosilsa oyna qaytmaydi.
    if (initial) void navigate({ to: '/staff/leads/$id', params, replace: true });
  };
  return (
    <QueryView query={query}>
      {(lead) => {
        const open = lead.status !== 'won' && lead.status !== 'lost';
        return (
          <>
            <ErrorNotice error={save.error} />
            <LeadView
              lead={lead}
              today={today}
              busy={save.isPending}
              onStatus={(status) => save.mutate({ path: 'status', body: { status } })}
              onLost={() => setSheet('lost')}
              onTrial={() => setSheet('trial')}
              onConvert={() => void navigate({ to: '/staff/leads/$id/convert', params })}
              onEdit={() => void navigate({ to: '/staff/leads/$id/edit', params })}
              onStudent={(studentId) =>
                void navigate({ to: '/staff/student/$id', params: { id: studentId } })
              }
            />
            {open && sheet === 'trial' && <Trial lead={lead} onClose={close} />}
            {open && sheet === 'lost' && <Lost lead={lead} onClose={close} />}
          </>
        );
      }}
    </QueryView>
  );
}

export function StaffLeadPage() {
  const { id } = useParams({ from: '/staff/leads/$id' });
  return <LeadPage key={id} id={id} />;
}

/** Eski «Sinov darsiga yozish» havolasi — kartochka, oyna ochiq. */
export function StaffLeadTrialPage() {
  const { id } = useParams({ from: '/staff/leads/$id/trial' });
  return <LeadPage key={id} id={id} initial="trial" />;
}

/** Eski «Rad etdi» havolasi — kartochka, oyna ochiq. */
export function StaffLeadLostPage() {
  const { id } = useParams({ from: '/staff/leads/$id/lost' });
  return <LeadPage key={id} id={id} initial="lost" />;
}
