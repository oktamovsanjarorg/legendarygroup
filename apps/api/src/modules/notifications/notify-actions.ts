/** Bildirishnomadagi callback tugmalari: `[[{ text, data }]]` (Telegram: `data` ≤ 64 bayt). */
export type NotifyActions = { text: string; data: string }[][];

export function parseActions(v: unknown): NotifyActions {
  if (!Array.isArray(v)) return [];
  return v
    .filter((row): row is unknown[] => Array.isArray(row))
    .map((row) =>
      row.filter(
        (b): b is { text: string; data: string } =>
          typeof b === 'object' &&
          b !== null &&
          typeof (b as { text?: unknown }).text === 'string' &&
          typeof (b as { data?: unknown }).data === 'string',
      ),
    )
    .filter((row) => row.length > 0);
}
