import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { PaymentCard } from '@lg/contracts';
import { ArchiveService, type RestoreContext } from '../archive/index.js';
import { SettingsService } from './settings.service.js';

/** T-605: roʻyxatdan olib tashlangan toʻlov kartasi arxivda. */
@Injectable()
export class CardArchive implements OnModuleInit {
  constructor(
    @Inject(ArchiveService) private readonly archive: ArchiveService,
    @Inject(SettingsService) private readonly settings: SettingsService,
  ) {}

  onModuleInit(): void {
    this.archive.register('payment_card', (payload, at) =>
      this.restore(payload as PaymentCard, at),
    );
  }

  private restore(card: PaymentCard, { tx, ctx }: RestoreContext): Promise<void> {
    return this.settings.restoreCard(tx, ctx, card);
  }
}
