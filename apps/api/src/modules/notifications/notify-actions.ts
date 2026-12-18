import type { NotificationType } from '@lg/contracts';
import { botMessages } from '@lg/i18n';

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
const ID = /^[A-Za-z0-9-]+$/;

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

type ActionKind = keyof typeof botMessages.notifyAction;

/** T-262: ota-ona/oʻquvchi xabari turi → bitta ish tugmasi. Roʻyxatda yoʻq tur — «Ilovani ochish». */
const ACTION_OF: Partial<Record<NotificationType, ActionKind>> = {
  test_results_published: 'result',
  test_result_changed: 'result',
  grade_recorded: 'result',
  weekly_parent_report: 'result',
  monthly_parent_report: 'result',
  billing_invoice_created: 'pay',
  billing_reminder: 'pay',
  chat_reply: 'reply',
  ticket_reply: 'reply',
  attendance_absent: 'reply',
  attendance_late: 'reply',
  online_test_opened: 'startTest',
  online_test_reminder: 'startTest',
};

/**
 * Deep link (`startapp`, miniapp `deep-link.ts`): `payload.appLink` boʻlsa — shu; aks holda turdan:
 * natija — farzand hisoboti `rep_<studentId>` (studentId yoʻq — `myres`, oʻquvchi ham ochadi),
 * toʻlov — `pay_<studentId>`, javob — `msg` (yozishma).
 */
function linkFor(kind: ActionKind | undefined, payload: Record<string, unknown>): unknown {
  if (payload['appLink'] !== undefined) return payload['appLink'];
  const sid = payload['studentId'];
  const student = typeof sid === 'string' && ID.test(sid) ? sid : null;
  if (kind === 'result') return student ? `rep_${student}` : 'myres';
  if (kind === 'pay') return student ? `pay_${student}` : undefined;
  if (kind === 'reply') return 'msg';
  return undefined;
}

/** Xabar ostidagi asosiy tugma: matn va Mini App URL'i (`web_app`). */
export function primaryButton(
  base: string,
  type: NotificationType | undefined,
  payload: Record<string, unknown>,
): { text: string; web_app: { url: string } } {
  const kind = type ? ACTION_OF[type] : undefined;
  return {
    text: kind ? botMessages.notifyAction[kind] : botMessages.openApp,
    web_app: { url: appUrl(base, linkFor(kind, payload)) },
  };
}
