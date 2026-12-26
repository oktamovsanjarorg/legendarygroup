import type { AbsenceReason } from '@lg/contracts';
import { formatAbsenceReasons } from '@lg/i18n';

interface Props {
  reasons?: readonly AbsenceReason[];
  /** Tayyor matn (`reasons` oʻrniga). */
  text?: string;
}

/** BR-31a: «Kasal, onasi aytdi» — roʻyxat qatorida, qisqartirilmaydi. */
export const AbsenceNote = ({ reasons, text }: Props) => (
  <span className="min-w-0 text-sm break-words text-text">
    {text ?? formatAbsenceReasons(reasons)}
  </span>
);
