import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { emptyGuardian, studentForm } from '../../data/staff-profile.js';
import { DiscountFormView } from './discount-form.js';
import { DiscountsView } from './discounts.js';
import { PaymentDetailView, ReverseView } from './payment-detail.js';
import { PaymentsView } from './payments.js';
import { StudentAttendanceView } from './student-attendance.js';
import { StudentEditView } from './student-edit-form.js';
import { DatesView } from './student-dates.js';
import { EnrollView } from './enroll-form.js';
import { EnrollmentView } from './student-enroll.js';
import { FreezeView } from './student-freeze.js';
import { TransferView } from './student-transfer.js';
import { InvoiceView } from './invoice.js';
import { RefundView } from './refund.js';
import { StudentFinanceView } from './student-finance.js';
import { GuardianEditView, GuardianNewView } from './student-guardian.js';
import {
  attendanceItems,
  enrollment,
  finance,
  groupOptions,
  cancelledItems,
  paidItems,
  unpaidItems,
  invoice,
  paymentView,
  studentDetail,
  TODAY,
} from './student-mock.js';

const noop = () => undefined;
const A = { student: studentDetail.fullName, saving: false, onSave: noop };
const meta: Meta = { title: 'miniapp/Xodim/MS-17, MS-23, MS-24 Oʻquvchi va toʻlovlar' };
export default meta;
type Story = StoryObj<typeof meta>;

function Edit() {
  const [f, setF] = useState(() => studentForm(studentDetail));
  return (
    <StudentEditView
      student={A.student}
      form={f}
      today={TODAY}
      saving={false}
      onForm={setF}
      onSave={noop}
      telegram={{ linked: true, busy: false, onUnlink: noop }}
    />
  );
}
export const MS23_Edit: Story = { render: () => <Edit /> };

function Guardian({ edit }: { edit: boolean }) {
  const [f, setF] = useState({
    ...emptyGuardian,
    phone: '+998901234567',
    fullName: edit ? 'Karimova Zuhra' : '',
  });
  const props = { student: A.student, form: f, saving: false, onForm: setF, onSave: noop };
  if (edit)
    return <GuardianEditView {...props} name="Karimova Zuhra" linked={false} onUnlink={noop} />;
  const found = { id: 'g1', fullName: 'Karimova Zuhra', phone: f.phone, children: [] };
  return <GuardianNewView {...props} found={found} />;
}
export const MS23_GuardianNew: Story = { render: () => <Guardian edit={false} /> };
export const MS23_GuardianEdit: Story = { render: () => <Guardian edit /> };

export const MS23_Attendance: Story = {
  render: () => (
    <StudentAttendanceView
      student={A.student}
      today={TODAY}
      grades={[]}
      period="2026-11"
      current="2026-11"
      items={attendanceItems}
      onStep={noop}
    />
  ),
};
export const MS23a_Enrollment: Story = {
  tags: ['primary'],
  render: () => (
    <EnrollmentView
      e={enrollment}
      today={TODAY}
      canManage
      busy={false}
      onDates={noop}
      onTransfer={noop}
      onFreeze={noop}
      onLeave={noop}
      onDiscount={noop}
      onFreezeEnd={noop}
      onFreezeCancel={noop}
    />
  ),
};
const ENROLL = {
  ...A,
  today: TODAY,
  form: { groupId: '', startDate: TODAY },
  onForm: noop,
};
export const MS23a_Enroll: Story = {
  render: () => <EnrollView {...ENROLL} groups={groupOptions} />,
};
export const MS23a_NoGroups: Story = {
  render: () => <EnrollView {...ENROLL} groups={[]} />,
};
export const MS23a_Transfer: Story = {
  render: () => (
    <TransferView
      {...A}
      fromGroup="IELTS-1"
      minDate="2026-09-01"
      today={TODAY}
      groups={groupOptions}
      choice={{ toGroupId: 'g2', date: TODAY }}
      preview={{ kept: null, next: { period: '2026-12', amount: '800000' } }}
      onChoice={noop}
    />
  ),
};
export const MS23a_Freeze: Story = {
  render: () => (
    <FreezeView
      {...A}
      group="IELTS-1"
      minDate="2026-09-01"
      today={TODAY}
      range={{ from: TODAY, to: '2026-12-20' }}
      preview={{ lessons: 6 }}
      onRange={noop}
    />
  ),
};

const list = {
  period: '2026-11',
  current: '2026-11',
  method: null,
  tab: 'paid' as const,
  counts: { paid: 2, unpaid: 2, cancelled: 1 },
  unpaid: unpaidItems,
  unpaidTotal: 900_000n,
  hasMore: false,
  loadingMore: false,
  onStep: noop,
  onMethod: noop,
  onTab: noop,
  onOpen: noop,
  onMore: noop,
};
export const MS24_Payments: Story = {
  render: () => <PaymentsView {...list} today={TODAY} total={600_000n} items={paidItems} />,
};
export const MS24_Unpaid: Story = {
  render: () => (
    <PaymentsView {...list} today={TODAY} tab="unpaid" total={0n} items={[]} onPay={noop} />
  ),
};
export const MS24_Cancelled: Story = {
  render: () => (
    <PaymentsView {...list} today={TODAY} tab="cancelled" total={0n} items={cancelledItems} />
  ),
};
export const MS24_Empty: Story = {
  render: () => <PaymentsView {...list} today={TODAY} total={0n} items={[]} />,
};
export const MS24a_Payment: Story = {
  render: () => (
    <PaymentDetailView
      v={paymentView}
      today={TODAY}
      onStudent={noop}
      onReceipt={noop}
      onReverse={noop}
    />
  ),
};
export const MS24a_Reverse: Story = {
  render: () => <ReverseView v={paymentView} saving={false} onSave={noop} />,
};
export const MS24b_Finance: Story = {
  render: () => (
    <StudentFinanceView f={finance} onInvoice={noop} onPayment={noop} onRefund={noop} />
  ),
};
export const MS24b_Invoice: Story = {
  render: () => (
    <InvoiceView student={A.student} today={TODAY} invoice={invoice} onPay={noop} onWaive={noop} />
  ),
};
export const MS24b_Refund: Story = {
  render: () => <RefundView {...A} advance={120_000n} direct />,
};
export const MS17_Discounts: Story = {
  render: () => (
    <DiscountsView
      items={[
        {
          enrollmentId: 'e1',
          studentId: 's1',
          student: A.student,
          group: 'IELTS-1',
          percent: 10,
          reason: 'Aka-uka oʻqiydi',
          by: 'Aliyeva Nodira',
        },
      ]}
      onOpen={noop}
    />
  ),
};
export const MS17_Form: Story = {
  render: () => (
    <DiscountFormView {...A} group="IELTS-1" initial={10} limit={10} onPercent={noop} />
  ),
};

const DATES = {
  student: 'Karimov Aziz',
  group: 'Matematika 9',
  today: '2026-12-26',
  transferred: false,
  counting: false,
  saving: false,
  onChange: noop,
  onSave: noop,
  now: { startDate: '2026-12-15', endDate: null },
};
/** T-537: yangi hisob saqlashdan oldin koʻrinadi. */
export const MS23b_Dates: Story = {
  render: () => (
    <DatesView
      {...DATES}
      value={{ startDate: '2026-12-01', endDate: null }}
      result={{
        months: [{ period: '2026-12', before: '103000', after: '450000' }],
        debt: { before: '0', after: '347000' },
        advance: { before: '0', after: '0' },
        repriced: false,
      }}
    />
  ),
};
export const MS23b_DatesPaid: Story = {
  render: () => (
    <DatesView
      {...DATES}
      transferred
      value={{ startDate: '2026-11-15', endDate: '2026-12-20' }}
      now={{ startDate: '2026-11-01', endDate: '2026-12-31' }}
      result={{
        months: [
          { period: '2026-11', before: '1200000', after: '1050000' },
          { period: '2026-12', before: '1450000', after: '0' },
        ],
        debt: { before: '1200000', after: '0' },
        advance: { before: '0', after: '1600000' },
        repriced: true,
      }}
    />
  ),
};
