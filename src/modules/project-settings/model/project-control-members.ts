import type {
  DtoProjectMemberLight,
  DtoUserLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

export const MEMBER_PAGE_SIZE = 15;

export interface ProjectMemberOption {
  id: string;
  user?: DtoUserLight;
}

export function projectMemberOption(member: DtoProjectMemberLight): ProjectMemberOption[] {
  const id = member.member_id || member.member?.id;
  return id ? [{ id, user: member.member ?? undefined }] : [];
}

export function projectMemberName(user: DtoUserLight | undefined, blockedLabel: string) {
  if (!user) return '';
  const name = [
    user.last_name?.trim(),
    user.first_name?.trim(),
    user.is_active === false ? `(${blockedLabel})` : undefined,
  ].filter(Boolean).join(' ');
  return name || user.email || user.username || '';
}

export function nextMemberOffset(offset: number, size: number, count?: number) {
  if (!size) return;
  const next = offset + size;
  if (count === undefined ? size === MEMBER_PAGE_SIZE : next < count) return next;
}
