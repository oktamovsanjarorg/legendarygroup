// i18n package - rasmiy oʻzbek lotin imlosi boʻyicha
import { botMessages } from './bot.js';
import { chatMessages } from './chat.js';
import { errorMessages } from './errors.js';
import { miniappMessages } from './miniapp.js';
import { webMessages } from './web.js';

export * from './absence.js';
export * from './approval-rows.js';
export * from './bot.js';
export * from './chat.js';
export * from './invite-sheet.js';
export * from './errors.js';
export * from './format.js';
export * from './test-excel.js';
export * from './test-import.js';
export * from './month-list.js';
export * from './miniapp.js';
export * from './normalize.js';
export * from './reports.js';
export * from './results.js';
export * from './site.js';
export * from './web-help.js';
export * from './web.js';
export * from './words.js';

export const I18N_DEFAULT_LOCALE = 'uz-Latn';

export const messages = {
  common: {
    appName: 'Legendary Group',
    loading: 'Yuklanmoqda…',
    save: 'Saqlash',
    cancel: 'Bekor qilish',
    error: 'Xatolik yuz berdi',
  },
  errors: errorMessages,
  bot: botMessages,
  chat: chatMessages,
  web: webMessages,
  miniapp: miniappMessages,
} as const;
