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

const START_PARAM = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * T-276: xabar tugmasi Mini App'ni kerakli ekranda ochadi — `payload.appLink` (`otst_<id>` …) URL'ga
 * `startapp` boʻlib qoʻshiladi (Mini App `start_param` boʻlmasa shuni oʻqiydi). Notoʻgʻri — oddiy URL.
 */
export function appUrl(base: string, appLink: unknown): string {
  if (typeof appLink !== 'string' || !START_PARAM.test(appLink)) return base;
  const url = new URL(base);
  url.searchParams.set('startapp', appLink);
  return url.toString();
}
