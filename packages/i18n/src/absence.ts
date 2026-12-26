import { formatDate } from './format.js';

/** BR-31a, FR-ATT-7: kelmaslik sababi — bot, Mini App va API uchun bitta matn. */
export const absenceMessages = {
  kinds: { sick: 'Kasal', family: 'Oilaviy sabab', other: 'Boshqa' },
  /** «Kasal, onasi aytdi» — kim aytgani. */
  by: { student: 'oʻzi', father: 'otasi', mother: 'onasi', guardian: 'vasiysi', other: 'yaqini' },
  said: '{reason}, {who} aytdi',
  and: ' va ',
  unknown: 'Sababi aytilmagan',
  advance: 'Oldindan aytilgan: {reason}',
  frozen: 'Muzlatilgan: {reason}',
  day: { today: 'bugun', yesterday: 'kecha', other: '{date} kuni' },
} as const;

type AbsenceReasonKind = keyof typeof absenceMessages.kinds;

/** `@lg/contracts` `AbsenceReason` bilan bir xil (i18n contracts'ga bogʻliq emas). */
export interface SaidAbsenceReason {
  kind: AbsenceReasonKind;
  text: string | null;
  by: keyof typeof absenceMessages.by;
}

/** Oldindan aytilgan (`absence_notices.reason`) — bitta matn. */
export const absenceReasonText = (kind: AbsenceReasonKind, text?: string | null): string =>
  kind === 'other' && text ? text : absenceMessages.kinds[kind];

/**
 * «Kasal, onasi aytdi». Ikki kishi bir xil aytsa — «Kasal, onasi va oʻzi aytdi»; har xil aytsa
 * ikkalasi ham qoladi: «Kasal, onasi aytdi · Oilaviy sabab, oʻzi aytdi». Boʻsh — «Sababi aytilmagan».
 */
export function formatAbsenceReasons(reasons: readonly SaidAbsenceReason[] | undefined): string {
  if (!reasons?.length) return absenceMessages.unknown;
  const said = new Map<string, string[]>();
  for (const r of reasons) {
    const reason = absenceReasonText(r.kind, r.text);
    said.set(reason, [...(said.get(reason) ?? []), absenceMessages.by[r.by]]);
  }
  return [...said]
    .map(([reason, who]) =>
      absenceMessages.said
        .replace('{who}', () => [...new Set(who)].join(absenceMessages.and))
        .replace('{reason}', () => reason),
    )
    .join(' · ');
}

const DAY_MS = 86_400_000;

/** Dars sanasi xabar matnida: «bugun», «kecha» yoki «24-dekabr kuni» (`YYYY-MM-DD`, Toshkent). */
export function absenceDayLabel(date: string, today: string): string {
  const diff = (Date.parse(today) - Date.parse(date)) / DAY_MS;
  if (diff === 0) return absenceMessages.day.today;
  if (diff === 1) return absenceMessages.day.yesterday;
  const day = formatDate(new Date(`${date}T12:00:00+05:00`), { withYear: false });
  return absenceMessages.day.other.replace('{date}', day);
}
