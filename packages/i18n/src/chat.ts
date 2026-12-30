/**
 * Xabarlar (ADR 0012): bot kartalari, javoblar va Mini App ekranlari.
 * `{name}`, `{n}` — oʻrin egalari.
 */
export const chatMessages = {
  roles: { guardian: 'ota-ona', student: 'oʻquvchi' },
  card: {
    title: '💬 {name} · {role}',
    guardianAbout: 'Farzandi: {about}',
    studentAbout: 'Guruh: {about}',
    footer: '↩️ Javob berish: shu xabarga «Reply» (Ответить) qiling yoki ilovada «Xabarlar».',
    fromApp: 'ilovadan yozilgan',
  },
  reply: {
    title: '💬 Markaz javobi',
    teacherTitle: '💬 Ustoz javobi',
    footer: 'Javob yozish uchun shu chatga yozavering.',
  },
  media: {
    photo: '📷 Rasm',
    voice: '🎤 Ovozli xabar',
    video: '🎬 Video',
    document: '📎 Fayl',
    audio: '🎵 Audio',
  },
  /** Biriktirilgan fayl nomi kelmagan boʻlsa. */
  fileName: { photo: 'rasm.jpg', document: 'fayl.pdf' },
  bot: {
    delivered: '✅ Xabaringiz markazga yetkazildi. Javob shu chatga keladi.',
    receiptHint:
      'Toʻlov cheki boʻlsa — ilovadagi «Toʻlash» orqali yuboring, shunda tez tasdiqlanadi.',
    unsupported: 'Bu turdagi xabar qabul qilinmaydi. Matn, rasm, ovozli xabar yoki fayl yuboring.',
    sent: '✅ {name} ga yuborildi.',
    replyGone: 'Bu suhbat topilmadi — ilovadagi «Xabarlar»dan yozing.',
    unreachable: '⚠️ Bu odam botni bloklagan yoki ulanmagan — javob yetib bormaydi.',
  },
} as const;
