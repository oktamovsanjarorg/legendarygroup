import { DATES_MIN, type EnrollmentDto } from '@lg/contracts';
import { tidyLabel } from '@lg/i18n';
import { useHaptic } from '@lg/ui-tg';
import { useState } from 'react';
import { useClock } from '../data/deps.js';
import { useFirstMonth } from '../data/first-month.js';
import { useStaffCall } from '../data/staff-call.js';
import {
  atTransfer,
  closedMonthText,
  correctDatesCall,
  datesReady,
  useDatesPreview,
} from '../data/staff-dates.js';
import { StartDayView } from '../screens/staff/pay-dates.js';
import { ErrorNotice, WarnNotice } from './notice.js';

/** Ketgan kuni bor boʻlsa, kelgan kuni undan keyin boʻlmaydi. */
const lastDay = (e: EnrollmentDto, today: string) =>
  e.endDate !== null && e.endDate < today ? e.endDate : today;

/** Tanlangan kun, uning yangi hisobi va saqlash. */
function useStartDay(e: EnrollmentDto, onSaved: () => void) {
  const haptic = useHaptic();
  const call = useStaffCall();
  const [day, setDay] = useState(e.startDate);
  const value = { startDate: day, endDate: e.endDate };
  const ready = datesReady(e, value);
  // Saqlanayotganda soʻralmaydi; server «hisob oʻzgardi» desa — yangi summa oʻzi keladi
  const preview = useDatesPreview(e.id, value, ready && !call.isPending && !call.isSuccess);
  // Qayta soʻrov ketayotganda eski summa tasdiqlanmasin
  const seen = ready && preview.isSuccess && !preview.isFetching ? preview.data : null;
  const save = () => {
    if (!seen) return;
    call.mutate(correctDatesCall(e.id, value, seen), {
      onSuccess: () => {
        haptic.success();
        onSaved();
      },
      onError: () => haptic.error(),
    });
  };
  const pick = (d: string) => {
    call.reset();
    setDay(d);
  };
  const error = ready && preview.error ? preview.error : call.error;
  const counting = ready && preview.isFetching;
  return { day, ready, seen, counting, saving: call.isPending, error, save, pick };
}

const Notice = ({ error }: { error: unknown }) => {
  const closed = closedMonthText(error);
  return closed ? <WarnNotice text={closed} /> : <ErrorNotice error={error} />;
};

/** Toʻlov oynasi ichida kelgan kunni tuzatish (T-560, BR-51); `student.manage` — server ham. */
export function StartDay(p: {
  e: EnrollmentDto;
  name: string;
  all: readonly EnrollmentDto[];
  showGroup: boolean;
  onSaved: () => void;
}) {
  const { e } = p;
  const today = useClock().today();
  const s = useStartDay(e, p.onSaved);
  const lessons = useFirstMonth(e.group.id, s.ready ? s.day : '').view.quote;
  return (
    <StartDayView
      name={p.name}
      group={p.showGroup ? tidyLabel(e.group.name) : undefined}
      today={today}
      min={DATES_MIN}
      max={lastDay(e, today)}
      written={e.startDate}
      value={s.day}
      result={s.seen}
      counting={s.counting}
      saving={s.saving}
      lessons={lessons?.lessonsLeft ?? null}
      transferred={atTransfer(e, p.all)}
      notice={<Notice error={s.error} />}
      onChange={s.pick}
      onSave={s.save}
    />
  );
}
