import { Inject, Injectable } from '@nestjs/common';
import type { RoleCode } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { errors, jwtVerify, SignJWT } from 'jose';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { EnvService } from '../../config/env.service.js';

export const ACCESS_TTL_S = 15 * 60; // FR-AUTH-4
const ISSUER = 'lg-api';

/** Access token: foydalanuvchi, faol rol, sessiya va ruxsatlar versiyasi. */
export interface AccessClaims {
  sub: string;
  role: RoleCode;
  /** Web sessiyasi; Mini App tokenida `null` (sessiyasiz, initData bilan qayta olinadi). */
  sid: string | null;
  /** `users.permissions_version` — o'zgarsa token darhol yaroqsiz (02 §1). */
  pv: number;
  /** «Ko'rish rejimi» tokeni: `sub` — ko'rilayotgan foydalanuvchi, `view` — uni ochgan xodim. */
  view?: ViewActor;
}

/** Ko'rish rejimini ochgan xodim (token ichida; har so'rovda holati qayta tekshiriladi). */
export interface ViewActor {
  id: string;
  role: RoleCode;
  pv: number;
}

/** Ko'rish rejimi tokeni muddati: qisqa, yangilanmaydi (Sanjar, 2026-12-18 — ≤ 30 daq). */
export const VIEW_TTL_S = 30 * 60;

/** HS256 JWT (`jose`). Vaqt — `Clock`dan (testda muzlatiladi). */
@Injectable()
export class TokensService {
  private readonly key: Uint8Array;

  constructor(
    @Inject(EnvService) env: EnvService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {
    this.key = new TextEncoder().encode(env.get('JWT_ACCESS_SECRET'));
  }

  signAccess(claims: AccessClaims & { sid: string }): Promise<string> {
    return this.sign(
      { role: claims.role, sid: claims.sid, pv: claims.pv, typ: 'access' },
      claims.sub,
      ACCESS_TTL_S,
    );
  }

  /** Mini App (T-007): sessiyasiz access token, 15 daq. */
  signMiniApp(claims: { sub: string; role: RoleCode; pv: number }): Promise<string> {
    return this.sign({ role: claims.role, pv: claims.pv, typ: 'tg' }, claims.sub, ACCESS_TTL_S);
  }

  /** Ko'rish rejimi: ko'rilayotgan foydalanuvchi nomidan, faqat o'qish (guard majburlaydi). */
  signView(claims: { sub: string; role: RoleCode; pv: number; actor: ViewActor }): Promise<string> {
    const { actor } = claims;
    return this.sign(
      {
        role: claims.role,
        pv: claims.pv,
        act: actor.id,
        arole: actor.role,
        apv: actor.pv,
        typ: 'view',
      },
      claims.sub,
      VIEW_TTL_S,
    );
  }

  async verifyAccess(token: string): Promise<AccessClaims | null> {
    const viewed = await this.verify(token, 'view');
    if (viewed) return this.viewClaims(viewed);
    const p = (await this.verify(token, 'access')) ?? (await this.verify(token, 'tg'));
    if (!p || typeof p['pv'] !== 'number' || typeof p['role'] !== 'string') return null;
    const sid = p['typ'] === 'access' && typeof p['sid'] === 'string' ? p['sid'] : null;
    if (p['typ'] === 'access' && !sid) return null;
    return { sub: String(p.sub), role: p['role'] as RoleCode, sid, pv: p['pv'] };
  }

  private viewClaims(p: Record<string, unknown>): AccessClaims | null {
    const { pv, role, act, arole, apv } = p;
    if (typeof pv !== 'number' || typeof role !== 'string') return null;
    if (typeof act !== 'string' || typeof arole !== 'string' || typeof apv !== 'number')
      return null;
    return {
      sub: String(p.sub),
      role: role as RoleCode,
      sid: null,
      pv,
      view: { id: act, role: arole as RoleCode, pv: apv },
    };
  }

  private sign(payload: Record<string, unknown>, sub: string, ttl: number): Promise<string> {
    const now = Math.floor(this.clock.now().getTime() / 1000);
    return new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(sub)
      .setIssuer(ISSUER)
      .setIssuedAt(now)
      .setExpirationTime(now + ttl)
      .sign(this.key);
  }

  private async verify(token: string, typ: string) {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        issuer: ISSUER,
        algorithms: ['HS256'],
        currentDate: this.clock.now(),
      });
      return payload['typ'] === typ ? payload : null;
    } catch (err) {
      if (err instanceof errors.JOSEError) return null;
      throw err;
    }
  }
}
