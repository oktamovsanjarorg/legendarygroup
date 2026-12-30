import type { PaymentCard } from '@lg/contracts';
import type { Transaction } from '@lg/db';
import type { ArchiveService } from '../archive/index.js';

/** Sozlama saqlanganda roʻyxatdan yoʻqolgan kartalar arxivga. */
export async function archiveRemovedCards(
  archive: ArchiveService,
  tx: Transaction,
  actorId: string | null,
  { before, after }: { before: readonly PaymentCard[]; after: readonly PaymentCard[] },
): Promise<void> {
  const kept = new Set(after.map((c) => c.id));
  for (const card of before.filter((c) => !kept.has(c.id))) {
    await archive.put(tx, actorId, {
      kind: 'payment_card',
      entityId: card.id,
      summary: { title: card.cardNumber, detail: `${card.holderName}, ${card.bankName}` },
      payload: card,
    });
  }
}
