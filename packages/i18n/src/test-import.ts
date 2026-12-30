/** FR-GRD-4: Excel qatori nega saqlanmasligi — Mini App va sayt uchun bitta matn. */
const REASONS: Record<string, string> = {
  STUDENT_NOT_FOUND: 'Guruhda topilmadi',
  AMBIGUOUS_NAME: 'Shu ismli oʻquvchi bir nechta, ballini qoʻlda yozing',
  ARCHIVED: 'Arxivda',
  OTHER_TEACHER: 'Boshqa ustozning guruhida, uni oʻsha ustoz yoki administrator saqlaydi',
  DUPLICATE_STUDENT: 'Faylda ikki marta yozilgan, qaysi ball toʻgʻriligi nomaʼlum',
  NO_SCORE: 'Ball yozilmagan',
  INVALID_SCORE: 'Ball notoʻgʻri',
  INVALID_ANSWER: 'Javoblarda tushunarsiz belgi bor',
  INVALID_SECTION_SCORE: 'Boʻlim balli notoʻgʻri',
};

export function importProblemText(u: { reason: string; groupName?: string | undefined }): string {
  if (u.reason === 'OTHER_GROUP')
    return u.groupName ? `Boshqa guruhda: ${u.groupName}` : 'Test kuni guruhda boʻlmagan';
  return REASONS[u.reason] ?? 'Guruhda topilmadi';
}
