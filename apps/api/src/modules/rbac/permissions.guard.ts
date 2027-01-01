import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Permission } from '@lg/contracts';
import type { FastifyRequest } from 'fastify';
import {
  ANY_PERMISSION_KEY,
  AUTHENTICATED_KEY,
  CENTER_WIDE_KEY,
  PARENT_LOCK_KEY,
  type ParentLock,
  PERMISSIONS_KEY,
} from '../../common/decorators/access.decorators.js';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { ParentLinkService } from './parent-link.service.js';
import { PermissionsService } from './permissions.service.js';

/**
 * RBAC qatlami (02 §1). `AccessTokenGuard`dan keyin ishlaydi. Deny by default:
 * `@Public`/`@Authenticated`/`@RequirePermission` dan biri bo'lmagan endpoint — 403
 * (CI testi bunday endpoint'ni build bosqichida ushlaydi: `access.int.test.ts`).
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new Logger(PermissionsGuard.name);

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
    @Inject(ParentLinkService) private readonly parents: ParentLinkService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const user = context.switchToHttp().getRequest<FastifyRequest & { user?: RequestUser }>().user;
    if (!user) throw new AppException(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED');

    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(
      PERMISSIONS_KEY,
      targets,
    );
    if (!required) {
      if (this.reflector.getAllAndOverride<boolean>(AUTHENTICATED_KEY, targets)) return true;
      this.logger.error(
        `Ruxsat dekoratori yo'q: ${context.getClass().name}.${context.getHandler().name}`,
      );
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    }
    const granted = await this.permissions.forUser(user.id, user.role, user.pv);
    const any = this.reflector.getAllAndOverride<boolean>(ANY_PERMISSION_KEY, targets);
    const allowed = any
      ? required.some((p) => granted.has(p))
      : required.every((p) => granted.has(p));
    if (!allowed) throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    const centerWide = this.reflector.getAllAndOverride<boolean>(CENTER_WIDE_KEY, targets);
    if (centerWide && user.role !== 'director' && user.role !== 'admin')
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    await this.assertParentLinked(user, required, targets);
    return true;
  }

  /** BR-52: natija endpoint'i ota-onasi ulanmagan oʻquvchiga yopiq (`results.view` — oʻzi yopiq). */
  private async assertParentLinked(
    user: RequestUser,
    required: readonly Permission[],
    targets: Parameters<Reflector['getAllAndOverride']>[1],
  ): Promise<void> {
    const lock =
      this.reflector.getAllAndOverride<ParentLock | undefined>(PARENT_LOCK_KEY, targets) ??
      (required.includes('results.view') ? 'closed' : undefined);
    if (lock === 'closed' && (await this.parents.resultsLocked(user)))
      throw new AppException(HttpStatus.FORBIDDEN, 'PARENT_REQUIRED');
  }
}
