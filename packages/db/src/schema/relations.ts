import { relations } from 'drizzle-orm';
import { users } from './users.js';
import { permissions, rolePermissions, roles, userRoles } from './roles.js';

// Faqat relational so'rovlar (`db.query.*` + `with:`) ishlatadigan bog'lanishlar qoldirilgan
// (db.int.test.ts: roles → rolePermissions, users → userRoles → role). Bular SQL emas, migratsiya yaratmaydi.

export const usersRelations = relations(users, ({ many }) => ({
  userRoles: many(userRoles),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  rolePermissions: many(rolePermissions),
  userRoles: many(userRoles),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, {
    fields: [rolePermissions.roleId],
    references: [roles.id],
  }),
  permission: one(permissions, {
    fields: [rolePermissions.permissionCode],
    references: [permissions.code],
  }),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, {
    fields: [userRoles.userId],
    references: [users.id],
  }),
  role: one(roles, {
    fields: [userRoles.roleId],
    references: [roles.id],
  }),
}));
