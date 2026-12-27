import {
  applyDecorators,
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import type { AttemptView, MyOnlineTestItem } from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import { map, type Observable } from 'rxjs';
import { ParentLocked } from '../../common/decorators/access.decorators.js';
import type { RequestUser } from '../auth/index.js';
import { ParentLinkService } from './parent-link.service.js';

type Scored = Partial<Pick<AttemptView, 'score' | 'review'>> &
  Partial<Pick<MyOnlineTestItem, 'attempt'>>;

/** Ball va javoblar tahlili — `null`; test, vaqt va oʻz javoblari joyida qoladi. */
function hideScores(row: Scored): Scored {
  const out = { ...row };
  if (out.score) out.score = null;
  if (out.review) out.review = null;
  if (out.attempt) out.attempt = { ...out.attempt, score: null };
  return out;
}

export const withoutScores = (body: Scored | Scored[]): Scored | Scored[] =>
  Array.isArray(body) ? body.map(hideScores) : hideScores(body);

@Injectable()
export class ScoreLockInterceptor implements NestInterceptor {
  constructor(@Inject(ParentLinkService) private readonly parents: ParentLinkService) {}

  async intercept(ctx: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const { user } = ctx.switchToHttp().getRequest<FastifyRequest & { user: RequestUser }>();
    const locked = await this.parents.resultsLocked(user);
    return locked
      ? next.handle().pipe(map((b) => withoutScores(b as Scored | Scored[])))
      : next.handle();
  }
}

/** BR-52: test ishlash ochiq, lekin ota-onasi ulanmagan oʻquvchiga ball va tahlil berilmaydi. */
export const ScoreLock = () =>
  applyDecorators(ParentLocked('scores'), UseInterceptors(ScoreLockInterceptor));
