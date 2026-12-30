/** `YYYY-MM-DD` (Toshkent kuni) → ISO hafta kuni: 1 — dushanba … 7 — yakshanba. */
export function isoWeekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
}
