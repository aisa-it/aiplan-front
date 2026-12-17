// Команды пространства и справочник ролей их участников.
// Клиент aiplan-api-ts ещё не перегенерирован под эти ручки, поэтому запросы
// идут через api.request с локальными типами. После перегенерации заменить
// на сгенерированные методы.
import { Workspace } from '@aisa-it/aiplan-api-ts/src/Workspace';
import { ContentType } from '@aisa-it/aiplan-api-ts/src/http-client';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { withInterceptors } from 'src/utils/interceptorsWithInstanceClass';

const api = new (withInterceptors(Workspace))();

export interface ITeam {
  id: string;
  workspace_id: string;
  name: string;
  lead_id: string | null;
  lead_detail?: DtoUserLight | null;
  created_at: string;
  updated_at: string;
}

export interface ITeamRole {
  id: string;
  workspace_id: string;
  name: string;
}

export interface ITeamMember {
  id: string;
  team_id: string;
  member_id: string;
  member_detail?: DtoUserLight | null;
  role_id: string | null;
  role_detail?: ITeamRole | null;
}

export interface ITeamWithMembers extends ITeam {
  members: ITeamMember[];
}

export interface ITeamRequest {
  name?: string;
  lead_id?: string | null;
}

const call = async <T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: unknown,
): Promise<T> => {
  const res = await api.request<T>({
    path: `/api/auth/workspaces/${path}`,
    method,
    body,
    secure: true,
    type: ContentType.Json,
    format: method === 'DELETE' ? undefined : 'json',
  });
  return res.data;
};

const ws = (slug: string) => encodeURIComponent(slug);

// команды; список отдаётся сразу с составом и ролями участников

export const getTeams = (slug: string) =>
  call<ITeamWithMembers[]>(`${ws(slug)}/teams/`, 'GET');

export const getTeam = (slug: string, teamId: string) =>
  call<ITeamWithMembers>(`${ws(slug)}/teams/${teamId}/`, 'GET');

export const createTeam = (slug: string, data: ITeamRequest) =>
  call<ITeam>(`${ws(slug)}/teams/`, 'POST', data);

export const updateTeam = (slug: string, teamId: string, data: ITeamRequest) =>
  call<ITeam>(`${ws(slug)}/teams/${teamId}/`, 'PATCH', data);

export const deleteTeam = (slug: string, teamId: string) =>
  call<void>(`${ws(slug)}/teams/${teamId}/`, 'DELETE');

// состав команды; memberId — ID пользователя

export const addTeamMember = (
  slug: string,
  teamId: string,
  memberId: string,
  roleId: string | null,
) =>
  call<ITeamMember>(`${ws(slug)}/teams/${teamId}/members/`, 'POST', {
    member_id: memberId,
    role_id: roleId,
  });

export const updateTeamMember = (
  slug: string,
  teamId: string,
  memberId: string,
  roleId: string | null,
) =>
  call<ITeamMember>(
    `${ws(slug)}/teams/${teamId}/members/${memberId}/`,
    'PATCH',
    { role_id: roleId },
  );

export const deleteTeamMember = (
  slug: string,
  teamId: string,
  memberId: string,
) => call<void>(`${ws(slug)}/teams/${teamId}/members/${memberId}/`, 'DELETE');

// роли

export const getTeamRoles = (slug: string) =>
  call<ITeamRole[]>(`${ws(slug)}/team-roles/`, 'GET');

export const createTeamRole = (slug: string, name: string) =>
  call<ITeamRole>(`${ws(slug)}/team-roles/`, 'POST', { name });

export const updateTeamRole = (slug: string, roleId: string, name: string) =>
  call<ITeamRole>(`${ws(slug)}/team-roles/${roleId}/`, 'PATCH', { name });

export const deleteTeamRole = (slug: string, roleId: string) =>
  call<void>(`${ws(slug)}/team-roles/${roleId}/`, 'DELETE');
