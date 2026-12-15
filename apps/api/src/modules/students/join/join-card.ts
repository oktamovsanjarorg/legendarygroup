import type { JoinSuggestion } from '@lg/contracts';
import { formatPhone } from '@lg/i18n';
import type { NotifyActions } from '../../notifications/index.js';
import { joinData } from './join-codec.js';
import type { JoinRecipient } from './join-query.service.js';

export interface JoinCardRequest {
  id: string;
  fullName: string;
  phone: string;
  phoneVerified: boolean;
  username: string | null;
}

/**
 * T-229 ustoz/admin kartasi (Sherzod modeli): kim, raqami, oʻxshash oʻquvchilar; tugmalar —
 * «🔗 Bogʻlash», «➕ guruh», «🚫 Begona». Ustoz faqat oʻz guruhidagi oʻquvchini bogʻlaydi.
 */
export function joinCard(
  req: JoinCardRequest,
  suggestions: readonly JoinSuggestion[],
  to: JoinRecipient,
): { title: string; body: string; actions: NotifyActions } {
  const mine = (s: JoinSuggestion) => to.groups.some((g) => g.id === s.groupId);
  const phone = `${formatPhone(req.phone)}${req.phoneVerified ? '' : ' (qoʻlda yozilgan)'}`;
  const visible = to.manager ? suggestions : suggestions.filter(mine);
  // 47-band: aniq mos oʻquvchi bor — guruh tugmalari yoʻq (dublikat yaratilmasin).
  const strong = suggestions.some((s) => s.strong);
  const body = [
    `Telefon: ${phone}`,
    req.username ? `Telegram: @${req.username}` : null,
    '',
    strong
      ? '⚠️ Bu oʻquvchi bazada bor. Oʻsha boʻlsa — «Bogʻlash» (yangi yozuv ochilmaydi). Boshqa bola boʻlsa — ilovada «Yangi oʻquvchilar»dan qoʻshing.'
      : visible.length
        ? 'Bazada oʻxshash oʻquvchi bor. Oʻsha boʻlsa — «Bogʻlash».'
        : 'Bazada mos oʻquvchi topilmadi. Yangi boʻlsa — guruhini tanlang.',
  ]
    .filter((x): x is string => x !== null)
    .join('\n');
  const groupButtons = (strong ? [] : to.groups).map((g) => ({
    text: `➕ ${g.name}`,
    data: joinData.group(req.id, g.id),
  }));
  const actions: NotifyActions = [
    ...visible.map((s) => [
      {
        text: `🔗 Bogʻlash: ${s.fullName}${s.groupName ? ` · ${s.groupName}` : ''}`,
        data: joinData.link(req.id, s.studentId),
      },
    ]),
    ...Array.from({ length: Math.ceil(groupButtons.length / 2) }, (_, i) =>
      groupButtons.slice(i * 2, i * 2 + 2),
    ),
    [{ text: '🚫 Begona', data: joinData.reject(req.id) }],
  ];
  return { title: `🆕 Yangi oʻquvchi: ${req.fullName}`, body, actions };
}
