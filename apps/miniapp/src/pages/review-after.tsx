import { miniappMessages as t } from '@lg/i18n';
import { RowValue } from '@lg/ui-tg';
import { useReviewAfter } from '../data/review-after.js';

/** Chek tasdiqlansa nima boʻladi; hisoblab boʻlmasa — qator chiqmaydi. */
export function AfterRow(p: { studentId: string; amount: bigint }) {
  const { data } = useReviewAfter(p.studentId, p.amount);
  if (!data) return null;
  return (
    <li>
      <RowValue label={t.review.after} value={data} />
    </li>
  );
}
