import type { StudentDetail } from '@lg/contracts';
import type { CardMonth } from '../../data/student-card.js';
import { GUARDIANS } from './mock.js';
import type { StudentHit } from './search.js';
import { StudentCardView } from './student-card.js';
import { StudentInfo } from './student-edit.js';
import { StudentHead } from './student-head.js';
import type { StudentManageProps } from './student-manage.js';
import { studentDetail } from './student-mock.js';
import { StudentNumbers, StudentPayments } from './student-numbers.js';

const noop = () => undefined;

const RESULTS = {
  ready: true,
  data: { attendancePct: 91.7, came: 11, marked: 12, homeworkPct: 88.2, lastTest: '29/30' },
};
const PAID = {
  tone: 'success',
  title: 'Sentabr toʻlangan',
  hint: '30.09.2026 gacha · chekni koʻrish',
  state: '30.09.2026 gacha',
  paymentId: 'p1',
  receiptNumber: 'LG-2026-000123',
} as const;
const MONTHS: CardMonth[] = [
  { invoiceId: 'i9', name: 'Sen', amount: '650', status: 'paid' },
  { invoiceId: 'i10', name: 'Okt', amount: '650', status: 'partially_paid' },
  { invoiceId: 'i11', name: 'Noy', amount: '650', status: 'open' },
];

/** Faqat Storybook: karta butunligicha — tepasi, sonlar, toʻlovlari va qolgani. */
export function CardStory({ s, manage }: { s: StudentHit; manage?: StudentManageProps }) {
  const archived = manage?.m.archived ?? false;
  const act = archived ? undefined : noop;
  const detail: StudentDetail = { ...studentDetail, fullName: s.name };
  return (
    <>
      <StudentHead
        name={s.name}
        code={s.code}
        groups={archived ? [] : s.groups}
        archived={archived}
        contacts={GUARDIANS}
        onPay={act}
        onInvite={act}
        onEdit={act}
        tab="overview"
        tabs={['overview', 'results', 'finance']}
        onTab={noop}
      />
      <StudentCardView
        s={s}
        guardians={GUARDIANS}
        manage={manage}
        info={<StudentInfo s={detail} />}
        numbers={
          <>
            <StudentNumbers
              debt={s.debt}
              results={RESULTS}
              onDebt={noop}
              onAttendance={noop}
              onResults={noop}
            />
            <StudentPayments months={MONTHS} paid={PAID} onMonth={noop} onReceipt={noop} />
          </>
        }
      />
    </>
  );
}
