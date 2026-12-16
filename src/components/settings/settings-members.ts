import type { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useTranslatedOptions } from '@/i18n/useTranslatedOptions';

export interface SettingsMember {
  id?: string;
  member_id?: string;
  member?: DtoUserLight | null;
  role?: number;
}

export interface SettingsMemberBadge {
  key: string;
  color: 'primary' | 'warning' | 'error';
}

export type SettingsMembersSortItem = { key: string; order?: boolean | 'asc' | 'desc' };

export const memberUserId = (member: SettingsMember) =>
  member.member_id || member.member?.id;

export const memberName = (member?: DtoUserLight | null) =>
  member?.first_name && member.last_name
    ? `${member.first_name} ${member.last_name}`
    : member?.email || member?.first_name || member?.last_name || member?.username || '';

export const useMemberRoles = () => useTranslatedOptions([
  { value: 5, labelKey: 'workspaceSettings.members.guest' },
  { value: 10, labelKey: 'workspaceSettings.members.member' },
  { value: 15, labelKey: 'workspaceSettings.members.admin' },
]);
