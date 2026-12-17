import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export const userLabel = (u?: DtoUserLight | null): string => {
  if (!u) return '';
  const name = [u.last_name, u.first_name].filter(Boolean).join(' ');
  return name || u.email || '';
};

export const userInitials = (u?: DtoUserLight | null): string =>
  [u?.last_name?.[0], u?.first_name?.[0]].filter(Boolean).join(' ');
