import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { maskPhone, type SmsSender } from './sms-sender.js';

/**
 * T-314: staging/test uchun — SMS hech qayerga ketmaydi, faqat logga yoziladi (raqam yashirilgan, matn
 * uzunligi bilan). Butun quvur (navbat, holat, W-22) provayder kalitlarisiz tekshiriladi.
 */
export class LogSmsSender implements SmsSender {
  readonly name = 'log';
  private readonly logger = new Logger('LogSmsSender');
  readonly sent: { phone: string; text: string }[] = [];

  send(phone: string, text: string): Promise<{ providerId: string }> {
    this.sent.push({ phone, text });
    this.logger.log(`SMS (log) ${maskPhone(phone)}: ${text.length} belgi`);
    return Promise.resolve({ providerId: `log-${randomUUID()}` });
  }
}
