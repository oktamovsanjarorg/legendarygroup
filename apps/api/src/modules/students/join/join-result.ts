/** Karta ostidagi natija qatori: «✅ … — <kim>, 10:15» (Asia/Tashkent). */
const HHMM = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tashkent',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export const withWho = (text: string, name: string, at: Date): string =>
  `${text} — ${name}, ${HHMM.format(at)}`;
