import type { FirstMonthQuote, GroupListItem, StudentJoinRequestItem } from '@lg/contracts';
import { useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useAskFirstMonth } from '../data/first-month.js';
import { QueryView } from '../data/query-view.js';
import { useDecideJoin, useJoinRequests } from '../data/staff-joins.js';
import { useLinkRequests } from '../data/staff-links.js';
import { useGroups } from '../data/staff-org.js';
import { JoinMonthView, JoinRequestsView, strongOf } from '../screens/staff/join-requests.js';
import { JoinSheet } from '../screens/staff/join-sheet.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';

type Decision = Parameters<ReturnType<typeof useDecideJoin>['mutate']>[0];

/** Qaror: muvaffaqiyat — roʻyxatga (`replace`: orqaga bosilsa guruh tanlashga qaytmaydi). */
function useDecision(done?: () => void) {
  const haptic = useHaptic();
  const navigate = useNavigate();
  const decide = useDecideJoin();
  const run = (d: Decision) =>
    decide.mutate(d, {
      onSuccess: () => {
        haptic.success();
        if (done) done();
        else void navigate({ to: '/staff/join-requests', replace: true });
      },
      onError: () => haptic.error(),
    });
  return { decide, run };
}

type Target = Pick<GroupListItem, 'id' | 'name'> & Partial<GroupListItem>;

/**
 * Guruh bosildi. Direktor/Admin oy oʻrtasida qabul qilsa — avval «qancha toʻlaydi?» (T-532);
 * savol kerak boʻlmasa yoki ustoz qabul qilsa — bosilgan zahoti qoʻshiladi (qolgan darslar).
 */
export function useJoinGroup(confirmNew: boolean, done?: () => void) {
  const today = useClock().today();
  const canAsk = useMe().permissions.includes('student.manage');
  const ask = useAskFirstMonth();
  const [step, setStep] = useState<{ id: string; group: Target; quote: FirstMonthQuote } | null>(
    null,
  );
  const { decide, run } = useDecision(done);
  /** 47-band: `confirmNew` — ogohlantirish koʻrsatilgan sahifadan, «boshqa bola» tasdigʻi. */
  const accept = (id: string, groupId: string, firstMonthFull = false, sure = confirmNew) =>
    run({
      id,
      decision: {
        action: 'group',
        groupId,
        ...(sure ? { confirmNew: sure } : {}),
        ...(firstMonthFull ? { firstMonthFull } : {}),
      },
    });
  const pick = (id: string, group: Target, sure = confirmNew) => {
    const add = () => accept(id, group.id, false, sure);
    if (!canAsk) return add();
    ask.mutate(
      { groupId: group.id, startDate: today },
      {
        onSuccess: (quote) => (quote.askFullMonth ? setStep({ id, group, quote }) : add()),
      },
    );
  };
  return {
    step,
    pick,
    accept,
    decide: run,
    back: () => setStep(null),
    busy: decide.isPending || ask.isPending,
    error: decide.error ?? ask.error,
  };
}

/** Ochiq oyna: bogʻlash, guruhga qoʻshish (oy oʻrtasida — summa bilan), rad etish. */
function Sheet({ req, onClose }: { req: StudentJoinRequestItem; onClose: () => void }) {
  const groups = useGroups('current');
  // 47-band: aniq mos bola boʻlsa, oynada ogohlantirish turadi — guruh tanlash «boshqa bola» tasdigʻi.
  const sure = strongOf(req).length > 0;
  const { step, ...join } = useJoinGroup(sure, onClose);
  const error = join.error ?? groups.error;
  return (
    <JoinSheet
      req={req}
      groups={groups.data ?? []}
      month={step ? { groupId: step.group.id, quote: step.quote } : null}
      busy={join.busy}
      notice={error ? <ErrorNotice error={error} /> : null}
      onClose={onClose}
      onLink={(studentId) => join.decide({ id: req.id, decision: { action: 'link', studentId } })}
      onAdd={(g) => join.pick(req.id, g)}
      onSaveMonth={(full) => step && join.accept(req.id, step.group.id, full)}
      onRepick={join.back}
      onReject={() => join.decide({ id: req.id, decision: { action: 'reject' } })}
    />
  );
}

/** Sahifa ochiq oynasi: eski `/group` havolasidan kelganda — oʻsha odam bilan. */
function useOpen(initial: string | undefined) {
  const navigate = useNavigate();
  const [id, setId] = useState<string | null>(initial ?? null);
  const close = () => {
    setId(null);
    // `replace`: orqaga bosilsa yopilgan oyna qayta ochilmaydi.
    if (initial) void navigate({ to: '/staff/join-requests', replace: true });
  };
  return { id, open: setId, close };
}

function Intake(p: { openId?: string; parentsFirst?: boolean }) {
  const navigate = useNavigate();
  const today = useClock().today();
  const canLink = useMe().permissions.includes('student.manage');
  const list = useJoinRequests();
  const links = useLinkRequests(canLink);
  const sheet = useOpen(p.openId);
  const quick = useDecision();
  const invited = useJoinGroup(false);
  const busy = quick.decide.isPending || invited.busy;
  const error = quick.decide.error ?? invited.error ?? links.error;
  return (
    <>
      <ErrorNotice error={error} />
      <QueryView query={list}>
        {(items) => {
          const open = items.find((r) => r.id === sheet.id);
          const asking = invited.step && items.find((r) => r.id === invited.step?.id);
          const step = invited.step;
          if (step && asking)
            return (
              <JoinMonthView
                req={asking}
                {...step}
                saving={invited.busy}
                onBack={invited.back}
                onSave={(full) => invited.accept(asking.id, step.group.id, full)}
              />
            );
          return (
            <>
              <JoinRequestsView
                items={items}
                links={links.data ?? []}
                parentsFirst={p.parentsFirst}
                today={today}
                busy={busy}
                onOpen={(r) => sheet.open(r.id)}
                onParent={(r) =>
                  void navigate({ to: '/staff/link-requests/$id/link', params: { id: r.id } })
                }
                onInvited={(r, group) => invited.pick(r.id, group)}
                onLink={(r, studentId) =>
                  quick.run({ id: r.id, decision: { action: 'link', studentId } })
                }
              />
              {open && <Sheet key={open.id} req={open} onClose={sheet.close} />}
            </>
          );
        }}
      </QueryView>
    </>
  );
}

/** «Yangi oʻquvchilar» (T-229, T-624). */
export const StaffJoinRequestsPage = () => <Intake />;

/** Eski «Bogʻlanish soʻrovlari» havolasi (bot xabarlari, MS-11) — shu sahifa, ota-onalar tepada. */
export const StaffLinkRequestsPage = () => <Intake parentsFirst />;

/** Eski «Qaysi guruhga?» havolasi — oʻsha odamning oynasi ochiq holda. */
export function StaffJoinGroupPage() {
  const { id } = useParams({ from: '/staff/join-requests/$id/group' });
  return <Intake openId={id} />;
}
