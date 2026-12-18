import type {
  AiplanCreateWorkspaceRequest,
  AiplanWorkspaceNotificationRequest,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { workspaceApi } from './clients';

export const WorkspaceService = {
  async getUserWorkspaces() {
    return (await workspaceApi.getUserWorkspaceList()).data ?? [];
  },

  async getWorkspace(workspaceSlug: string, signal?: AbortSignal) {
    return (await workspaceApi.getWorkspace(workspaceSlug, { signal })).data;
  },

  async getWorkspaceSummary(workspaceSlug: string) {
    return (await workspaceApi.getWorkspaceSummary(workspaceSlug)).data;
  },

  async getMeInWorkspace(workspaceSlug: string, signal?: AbortSignal) {
    return (
      await workspaceApi.getWorkspaceCurrentMembership(workspaceSlug, {
        signal,
      })
    ).data;
  },

  async updateMyNotifications(
    workspaceSlug: string,
    settings: AiplanWorkspaceNotificationRequest,
  ) {
    await workspaceApi.updateMyWorkspaceNotifications(workspaceSlug, settings);
  },

  async createWorkspace(data: AiplanCreateWorkspaceRequest) {
    return (await workspaceApi.createWorkspace(data)).data;
  },

  async addToFavorites(workspaceId: string) {
    await workspaceApi.addWorkspaceToFavorites({ workspace: workspaceId });
  },

  async removeFromFavorites(workspaceId: string) {
    await workspaceApi.removeWorkspaceFromFavorites(workspaceId);
  },
};
