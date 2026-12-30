import { HttpStatus } from '@nestjs/common';
import { canWriteOral } from '@lg/domain';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';

const decide = (user: RequestUser, date: string, now: Date) =>
  canWriteOral({ role: user.role === 'teacher' ? 'teacher' : 'admin', date }, now);

export const canWrite = (user: RequestUser, date: string, now: Date): boolean =>
  decide(user, date, now).allowed;

export function assertWindow(user: RequestUser, date: string, now: Date): void {
  const r = decide(user, date, now);
  if (r.allowed) return;
  if (r.reason === 'ORAL_DATE_IN_FUTURE')
    throw new AppException(HttpStatus.BAD_REQUEST, 'ORAL_DATE_IN_FUTURE');
  throw new AppException(HttpStatus.FORBIDDEN, 'ORAL_WINDOW_CLOSED');
}
