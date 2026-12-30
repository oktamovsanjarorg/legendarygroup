import type { JoinSuggestion } from '@lg/contracts';
import { formatPhone } from '@lg/i18n';
import type { NotifyActions } from '../../notifications/index.js';
import { joinData } from './join-codec.js';
import type { JoinGroup, JoinRecipient } from './join-query.service.js';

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
  /** T-558: shu guruh havolasi bilan kelgan (tugmasi `to.groups`da birinchi). */
  invitedGroup: JoinGroup | null = null,
): { title: string; body: string; actions: NotifyActions } {
  const mine = (s: JoinSuggestion) => to.groups.some((g) => g.id === s.groupId);
  const phone = `📞 ${formatPhone(req.phone)}${req.phoneVerified ? '' : ' (qoʻlda yozilgan)'}`;
  const visible = to.manager ? suggestions : suggestions.filter(mine);
  // 47-band: aniq mos oʻquvchi bor — guruh tugmalari yoʻq (dublikat yaratilmasin).
  const strong = suggestions.some((s) => s.strong);
  const invited = suggestions.find((s) => s.invited);
  const body = [
    phone,
    req.username ? `✈️ @${req.username}` : null,
    invitedGroup ? `🔗 «${invitedGroup.name}» havolasi bilan keldi` : null,
    '',
    invited
      ? `🔗 ${invited.fullName} havolasi bilan keldi, lekin raqami bazadagidan boshqa.\nOʻzi boʻlsa — «Bogʻlash».`
      : strong
        ? '⚠️ Bazada bor.\nOʻsha bola — «Bogʻlash».\nBoshqa bola — ilovada «Yangi oʻquvchilar»dan qoʻshing.'
        : visible.length
          ? '🔎 Bazada oʻxshashi bor.\nOʻsha bola — «Bogʻlash».\nBoshqa bola — guruhini tanlang.'
          : '🔎 Bazada topilmadi.\nYangi boʻlsa — guruhini tanlang.',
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
