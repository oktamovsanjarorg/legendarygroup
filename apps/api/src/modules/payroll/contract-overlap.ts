import type { TeacherContractRow } from '@lg/db';

/** Shartnoma davri `from`–`to` bilan ustma-ust tushadimi (Q-104). */
export const overlaps = (c: TeacherContractRow, from: string, to: string | null): boolean =>
  (to === null || c.validFrom <= to) && (c.validTo === null || c.validTo >= from);
