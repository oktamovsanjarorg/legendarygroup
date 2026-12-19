/** Mini App — savollar bilan test: import (Excel/CSV/Word), tekshirish, saqlash (F-07). */
export const questionTestMessages = {
  questionTest: {
    importButton: 'Fayldan test yuklash',
    importTitle: 'Tayyor testni yuklash',
    importHint:
      'Excel (.xlsx), CSV yoki Word (.docx) fayl. Excel: Savol | A | B | C | D | Toʻgʻri | Ball. Word: «1. savol», «A) variant», oxirida «Javoblar: 1-A 2-C».',
    name: 'Test nomi',
    namePlaceholder: 'Masalan: 5-mavzu boʻyicha test',
    pickFile: 'Fayl tanlash',
    changeFile: 'Boshqa fayl tanlash',
    sendTemplate: 'Excel shablonni botga yuborish',
    templateSent: 'Shablon bot chatiga yuborildi.',
    reading: 'Fayl tekshirilmoqda…',
    found: '{n} ta savol topildi · jami {p} ball',
    errorsTitle: 'Xatolar: {n} ta',
    errorLine: '{line}-qator',
    errorGeneral: 'Fayl',
    fixHint: 'Xatolarni faylda tuzatib, qayta yuklang. Toʻgʻri savollar saqlanadi.',
    save: 'Saqlash ({n} savol)',
    saving: 'Saqlanmoqda…',
    correct: 'Toʻgʻri javob',
    points: '{p} ball',
    previewTitle: 'Savollar',
  },
} as const;
