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
import type { CoverRange } from '../screens/staff/pay-coverage.js';
import { StudentListScreen } from './student-list-screen.js';

// BR-40: tuzatilmagan bo'lsa server taklifni o'zi yozadi (qulf ichida — aniqroq).
const coverBody = (c: CoverRange | null) => (c ? { coversFrom: c.from, coversUntil: c.until } : {});

function PayForm({ id, student }: { id: string; student: { name: string; code: string } }) {
  const navigate = useNavigate();
  const [key] = useState(() => crypto.randomUUID());
  const draft = useAssistantDraft('pay', id);
  const [amount, setAmount] = useState<bigint | null>(() =>
    draft?.amount ? BigInt(draft.amount) : null,
  );
  const [method, setMethod, remember] = usePayMethod(PAY_METHODS, 'cash');
  const [cover, setCover] = useState<CoverRange | null>(null);
  const preview = usePayPreview(id, amount, cover);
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
        cover={cover}
        checking={preview.isPlaceholderData}
        onCover={setCover}
        onSave={() =>
          amount &&
          create.mutate(
            { studentId: id, amount: amount.toString(), method, ...coverBody(cover) },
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
