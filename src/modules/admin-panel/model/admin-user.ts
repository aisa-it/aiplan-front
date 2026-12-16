import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export type AdminUserPatch = Partial<Pick<DtoUserLight,
  'first_name' | 'last_name' | 'email' | 'username' | 'telegram_id' | 'is_active' | 'is_superuser'
>>;
export type AdminUserAction = 'block' | 'unblock' | 'delete';

export function adminUserFullName(user: DtoUserLight) {
  return [user.last_name?.trim(), user.first_name?.trim()].filter(Boolean).join(' ');
}

export function adminUserName(user: DtoUserLight) {
  return adminUserFullName(user) || user.username || user.email || '';
}

export function adminUserBlockedUntil(user: DtoUserLight, now = Date.now()) {
  return user.blocked_until && Date.parse(user.blocked_until) > now ? user.blocked_until : undefined;
}

export function isAdminUserActive(user: DtoUserLight, now = Date.now()) {
  return Boolean(user.is_active) && !adminUserBlockedUntil(user, now);
}

export function adminUserSettingsRoute(userId: string) {
  return { name: 'admin-user-settings', params: { adminUserId: userId } };
}
