/** T-605: «oʻchirilgan» yozuvlar arxivi — bazadan yoʻqolmaydi, qaytarsa boʻladi. */
export const ARCHIVE_KINDS = [
  'expense',
  'contract',
  'oral_check',
  'payment_card',
  'enrollment',
] as const;
export type ArchiveKind = (typeof ARCHIVE_KINDS)[number];

/** Roʻyxatda koʻrinadigan qismi: nom va (boʻlsa) izoh, toifa, summa, sana. */
export interface ArchiveSummary {
  title: string;
  detail?: string | undefined;
  category?: string | undefined;
  /** Soʻm, bigint satr koʻrinishida. */
  amount?: string | undefined;
  date?: string | undefined;
}

export interface ArchivedItem extends ArchiveSummary {
  id: string;
  archivedAt: string;
  archivedBy: string | null;
}

export interface ArchiveResponse {
  items: ArchivedItem[];
}
