import { AdminPanel } from '@aisa-it/aiplan-api-ts/src/AdminPanel';
import {
  DaoPaginationResponse,
  DtoProjectLight,
  DtoUserLight,
  DtoWorkspace,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { ContentType } from '@aisa-it/aiplan-api-ts/src/http-client';
import { IQueryParams } from 'src/shared/types/query-params';
import type { IUserReward } from 'src/composables/useUserRewards';
import { withInterceptors } from 'src/utils/interceptorsWithInstanceClass';

const apiAdminPanel = new (withInterceptors(AdminPanel))();

export const api = {
  getUser: async (userId: string): Promise<DtoUserLight> => {
    return apiAdminPanel.getUserById(userId).then((res) => res.data);
  },

  deleteUserFromWorkspace: async (
    userId: string,
    wsId: string,
  ): Promise<void> => {
    return apiAdminPanel
      .authAdminUsersWorkspacesMemberDelete(wsId, userId)
      .then((res) => res.data);
  },

  deleteUserFromProject: async (
    userId: string,
    wsId: string,
    projectId: string,
  ): Promise<void> => {
    return apiAdminPanel
      .authAdminUsersWorkspacesProjectsMemberDelete(wsId, userId, projectId)
      .then((res) => res.data);
  },

  getWorkspaces: async (
    userId: string,
    data?: IQueryParams,
  ): Promise<
    DaoPaginationResponse & {
      result?: DtoWorkspace[];
    }
  > => {
    return apiAdminPanel
      .geWorkspaceListByUser(userId, {
        ...data,
        all: true,
        order_by: 'role',
        desc: true,
      })
      .then((res) => res.data);
  },

  getProjects: async (
    userId: string,
    wsId: string,
    data?: IQueryParams,
  ): Promise<
    DaoPaginationResponse & {
      result?: DtoProjectLight[];
    }
  > => {
    return apiAdminPanel
      .getProjectListByUser(userId, wsId, {
        ...data,
        all: true,
        order_by: 'role',
        desc: true,
      })
      .then((res) => res.data);
  },

  getRewards: async (userId: string): Promise<IUserReward[]> => {
    return apiAdminPanel
      .request<IUserReward[]>({
        path: `/api/auth/admin/users/${userId}/rewards/`,
        method: 'GET',
        secure: true,
        type: ContentType.Json,
        format: 'json',
      })
      .then((res) => res.data ?? []);
  },

  createReward: async (
    userId: string,
    data: { title: string; icon: string },
  ): Promise<IUserReward> => {
    return apiAdminPanel
      .request<IUserReward>({
        path: `/api/auth/admin/users/${userId}/rewards/`,
        method: 'POST',
        body: data,
        secure: true,
        type: ContentType.Json,
        format: 'json',
      })
      .then((res) => res.data);
  },

  deleteReward: async (userId: string, rewardId: string): Promise<void> => {
    return apiAdminPanel
      .request<void>({
        path: `/api/auth/admin/users/${userId}/rewards/${rewardId}/`,
        method: 'DELETE',
        secure: true,
      })
      .then((res) => res.data);
  },
};
