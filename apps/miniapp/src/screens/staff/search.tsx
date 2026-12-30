export interface StudentHit {
  id: string;
  code: string;
  name: string;
  phone: string;
  groups: readonly string[];
  debt: bigint;
  /** T-187: bugungi fani (ro'yxatda «Fan bo'yicha» bo'limi). */
  course?: string | null;
  /** Roʻyxat teglari (kartani ochmasdan): muzlatilgan, bot, ota-ona boti, oy davomati. */
  frozen?: boolean;
  telegram?: boolean;
  guardianTelegram?: boolean;
  month?: { absent: number; late: number } | null;
}
