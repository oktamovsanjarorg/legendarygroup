import { closeDb, createDb, type Database, roles, seed, userRoles, users } from '@lg/db';
import { createTempDb, type TempDb } from '@lg/db/testing';
import { SystemClock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { transferDirector } from './director-transfer.js';
import { createFirstDirector } from './first-director.js';
import { RbacService } from './rbac.service.js';

/**
 * 02 §2: tizim egasi (`users.is_owner`) Director rolida bo'ladi, lekin "bitta Director" (buyurtmachi)
 * hisobiga kirmaydi va buyurtmachi Director'iga hech bir yo'l bilan tegmaydi.
 */
let tmp: TempDb;
let db: Database;
let rbac: RbacService;
const now = new Date('2026-12-14T12:00:00Z');

const rolesOf = async (userId: string) =>
  (
    await db
      .select({ code: roles.code })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(userRoles.userId, userId))
  )
    .map((r) => r.code)
    .sort();

async function userWith(codes: string[], phone: string, isOwner = false): Promise<string> {
  const [u] = await db.insert(users).values({ fullName: 'X Y', phone, isOwner }).returning();
  for (const code of codes) {
    const [r] = await db
      .select()
      .from(roles)
      .where(eq(roles.code, code as 'admin'));
    await db.insert(userRoles).values({ userId: u!.id, roleId: r!.id });
  }
  return u!.id;
}

beforeAll(async () => {
  tmp = await createTempDb();
  await seed(tmp.url, { withTestDirector: false });
  db = createDb(tmp.url, { max: 2 });
  const clock = new SystemClock();
  rbac = new RbacService(db, clock, new AuditService(db, clock));
});
afterAll(async () => {
  await closeDb(db);
  await tmp.drop();
});

describe('Tizim egasi (02 §2)', () => {
  let owner = '';

  it('egasi Director bo‘lsa ham birinchi (buyurtmachi) Director yaratiladi', async () => {
    owner = await userWith(['admin', 'director'], '+998900000001', true);
    const { userId } = await createFirstDirector(
      db,
      { phone: '+998900000002', fullName: 'Buyurtmachi' },
      now,
    );
    expect(await rolesOf(userId)).toEqual(['director']);
    expect(await rolesOf(owner)).toEqual(['admin', 'director']);
  });

  it('transfer buyurtmachi Director‘ini almashtiradi, egasiga tegmaydi; egasiga o‘tkazib bo‘lmaydi', async () => {
    await expect(
      transferDirector(db, { phone: '+998900000001', fullName: 'Egasi' }, now),
    ).rejects.toMatchObject({ code: 'OWNER' });
    const r = await transferDirector(db, { phone: '+998900000003', fullName: 'Yangi' }, now);
    expect(await rolesOf(r.previousId)).toEqual(['admin']);
    expect(await rolesOf(r.directorId)).toEqual(['director']);
    expect(await rolesOf(owner)).toEqual(['admin', 'director']);
  });

  it('egasi bor bo‘lsa ham buyurtmachining oxirgi Director roli himoyalangan', async () => {
    const [client] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, '+998900000003'));
    await expect(rbac.removeRole(SYSTEM_ACTOR, client!.id, 'director')).rejects.toMatchObject({
      code: 'LAST_DIRECTOR',
    });
    await expect(rbac.blockUser(SYSTEM_ACTOR, client!.id)).rejects.toMatchObject({
      code: 'LAST_DIRECTOR',
    });
  });

  it('egasining Director rolini olish mumkin (eski holat: faqat Admin)', async () => {
    await rbac.removeRole(SYSTEM_ACTOR, owner, 'director');
    expect(await rolesOf(owner)).toEqual(['admin']);
  });
});
