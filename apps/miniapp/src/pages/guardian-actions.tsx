import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { InlineButton } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useChildPayments, useChildren } from '../data/guardian.js';
import { useMySubmission, usePaymentCard, useSubmitReceipt } from '../data/guardian-actions.js';
import { QueryView } from '../data/query-view.js';
import { useSelectedChild } from '../data/selected-child.js';
import { PayView } from '../screens/guardian/pay.js';
import { SubmissionView } from '../screens/guardian/submission.js';
import { useFilePicker } from './use-file-picker.js';

/** MG-03 o'tkazma cheki (FR-PAY-3, T-206): karta → fayl (S3) → yuborish → holat. */
export function GuardianPayPage() {
  const navigate = useNavigate();
  const children = useChildren();
  const ids = children.data?.map((c) => c.id) ?? [];
  const [childId, selectChild] = useSelectedChild(ids);
  const card = usePaymentCard();
  const payments = useChildPayments(childId);
  const submit = useSubmitReceipt();
  const picker = useFilePicker('payment_receipt');

  return (
    <QueryView
      query={card}
      empty={{
        when: (c) => c === null,
        title: t.pay.noCard,
        hint: t.pay.noCardHint,
        action: (
          <InlineButton onClick={() => void navigate({ to: '/chat' })}>
            {t.pay.askCenter}
          </InlineButton>
        ),
      }}
    >
      {(c) =>
        c && (
          <>
            {picker.input}
            <PayView
              childTabs={(children.data ?? []).map((ch) => ({ id: ch.id, name: ch.fullName }))}
              childId={childId ?? ''}
              onChild={selectChild}
              debt={payments.data?.debt ?? 0n}
              owed={payments.data?.owed}
              card={c}
              file={picker.state}
              sending={submit.isPending}
              error={submit.isError ? errorText(submit.error) : null}
              onPickFile={picker.open}
              onSubmit={(form) =>
                picker.fileId &&
                submit.mutate(
                  { ...form, studentId: form.childId, fileId: picker.fileId },
                  {
                    onSuccess: (s) =>
                      void navigate({ to: '/submission/$id', params: { id: s.id }, replace: true }),
                  },
                )
              }
            />
          </>
        )
      }
    </QueryView>
  );
}

const NO_SUBMISSION = {
  when: (d: unknown) => d === null,
  title: t.submission.notFound,
  hint: t.submission.notFoundHint,
};

export function GuardianSubmissionPage() {
  const { id } = useParams({ from: '/submission/$id' });
  const navigate = useNavigate();
  const query = useMySubmission(id);
  return (
    <QueryView query={query} empty={NO_SUBMISSION}>
      {(d) =>
        d && (
          <SubmissionView
            s={d.submission}
            onResend={() => void navigate({ to: '/pay' })}
            onReceipt={() => void navigate({ to: '/payments' })}
            onWrite={() => void navigate({ to: '/chat' })}
          />
        )
      }
    </QueryView>
  );
}
