import { Module } from '@nestjs/common';
import { EnvService } from '../../config/env.service.js';
import { LogSmsSender } from './log-sms-sender.js';
import { SmsOutbox } from './sms-outbox.service.js';
import { SMS_SENDER, type SmsSender } from './sms-sender.js';

/** `SMS_PROVIDER`: `off` (standart) — SMS yo'q; `log` — faqat logga (staging). Eskiz — T-315. */
export const smsSenderFor = (provider: string): SmsSender | null =>
  provider === 'log' ? new LogSmsSender() : null;

@Module({
  providers: [
    {
      provide: SMS_SENDER,
      useFactory: (env: EnvService) => smsSenderFor(env.get('SMS_PROVIDER')),
      inject: [EnvService],
    },
    SmsOutbox,
  ],
  exports: [SMS_SENDER, SmsOutbox],
})
export class SmsModule {}
