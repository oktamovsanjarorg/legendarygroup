import { DraftNotice, ErrorNotice, OkNotice } from './notice.js';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useAssistantDraft } from '../data/assistant.js';
import { useReceiptPdf } from '../data/guardian.js';
import { usePayMethod } from '../data/pay-method.js';
import { QueryView } from '../data/query-view.js';
import { useCreatePayment, usePayPreview } from '../data/staff-pay.js';
import { useStudentCard } from '../data/staff.js';
import { PAY_METHODS, PayDoneView, PayView } from '../screens/staff/pay.js';
import { coverText } from '../screens/staff/payments.js';
import { StudentListScreen } from './student-list-screen.js';

function PayForm({ id, student }: { id: string; student: { name: string; code: string } }) {
  const navigate = useNavigate();
  const [key] = useState(() => crypto.randomUUID());
  const draft = useAssistantDraft('pay', id);
  const [amount, setAmount] = useState<bigint | null>(() =>
    draft?.amount ? BigInt(draft.amount) : null,
  );
  const [method, setMethod, remember] = usePayMethod(PAY_METHODS, 'cash');
  const preview = usePayPreview(id, amount);
  const create = useCreatePayment(key);
  const pdf = useReceiptPdf();
  const receipt = create.data?.receiptNumber;
  if (receipt)
    return (
      <>
        <ErrorNotice error={pdf.error} />
        <OkNotice text={pdf.isSuccess ? t.receiptSent : null} />
        <PayDoneView
          receipt={receipt}
          cover={create.data && coverText(create.data)}
          notified={create.data?.guardiansNotified}
          onReceipt={() => pdf.mutate(receipt)}
          onFinish={() => void navigate({ to: '/staff/student/$id', params: { id } })}
        />
      </>
    );
  return (
    <>
      <DraftNotice on={!!draft} text={t.assistant.draftNote} />
      {create.isError && (
        <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {errorText(create.error)}
        </p>
      )}
      <ErrorNotice error={preview.error} />
      <PayView
        student={student}
        preview={preview.data ?? null}
        amount={amount}
        method={method}
        saving={create.isPending}
        onAmount={setAmount}
        onMethod={setMethod}
        checking={preview.isPlaceholderData}
        onSave={() =>
          amount &&
          create.mutate(
            { studentId: id, amount: amount.toString(), method },
            { onSuccess: () => remember(method) },
          )
        }
      />
    </>
  );
}

/** MS-07 To'lov kiritish (T-131): o'quvchi kartochkasidan yoki qidiruvdan. */
export function StaffPayPage() {
  const { id } = useParams({ from: '/staff/student/$id/pay' });
  const card = useStudentCard(id);
  return (
    <QueryView query={card}>
      {(d) => <PayForm id={id} student={{ name: d.hit.name, code: d.hit.code }} />}
    </QueryView>
  );
}

/** Koʻproq → «Toʻlov kiritish»: avval o'quvchini topish. */
export function StaffPaySearchPage() {
  const navigate = useNavigate();
  return (
    <StudentListScreen
      title={t.staffPay.searchTitle}
      onOpen={(s) => void navigate({ to: '/staff/student/$id/pay', params: { id: s.id } })}
    />
  );
}
