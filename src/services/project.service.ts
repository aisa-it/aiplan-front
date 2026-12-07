import type {
  AiplanCreateProjectRequest,
  AiplanProjectNotificationRequest,
  DtoProject,
  TypesViewProps,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { projectsApi } from './clients';

type ProjectListQuery = Parameters<typeof projectsApi.getProjectList>[1];

export type ProjectDetails = DtoProject & {
  member_attachments_allowed?: boolean;
  member_properties_allowed?: boolean;
  admin_rules_enforced?: boolean;
};

export const ProjectService = {
  async getProjects(
    workspaceSlug: string,
    query?: ProjectListQuery,
    signal?: AbortSignal,
  ) {
    return (await projectsApi.getProjectList(workspaceSlug, query, { signal })).data;
  },

  async getProject(
    workspaceSlug: string,
    projectId: string,
    signal?: AbortSignal,
  ) {
    return (await projectsApi.getProject(workspaceSlug, projectId, { signal }))
      .data;
  },

  async getProjectStats(
    workspaceSlug: string,
    projectId: string,
    signal: AbortSignal,
  ) {
    return (
      await projectsApi.getProjectStats(workspaceSlug, projectId, undefined, {
        signal,
      })
    ).data;
  },

  async getMeInProject(
    workspaceSlug: string,
    projectId: string,
    signal?: AbortSignal,
  ) {
    return (
      await projectsApi.getProjectCurrentMembership(workspaceSlug, projectId, {
        signal,
      })
    ).data;
  },

  async updateMyNotifications(
    workspaceSlug: string,
    projectId: string,
    settings: AiplanProjectNotificationRequest,
  ) {
    await projectsApi.updateMyNotifications(workspaceSlug, projectId, settings);
  },

  async createProject(workspaceSlug: string, data: AiplanCreateProjectRequest) {
    return (await projectsApi.createProject(workspaceSlug, data)).data;
  },

  async updateProject(workspaceSlug: string, projectId: string, data: ProjectDetails, signal: AbortSignal) {
    return (await projectsApi.updateProject(workspaceSlug, projectId, data, { signal })).data;
  },

  async uploadLogo(workspaceSlug: string, projectId: string, file: File, signal: AbortSignal) {
    return (await projectsApi.updateProjectLogo(workspaceSlug, projectId, { file }, { signal })).data;
  },

  async deleteLogo(workspaceSlug: string, projectId: string, signal: AbortSignal) {
    return (await projectsApi.deleteProjectLogo(workspaceSlug, projectId, { signal })).data;
  },

  async deleteProject(workspaceSlug: string, projectId: string, signal: AbortSignal) {
    await projectsApi.deleteProject(workspaceSlug, projectId, { signal });
  },

  async addToFavorites(workspaceSlug: string, projectId: string) {
    await projectsApi.addProjectToFavorites(workspaceSlug, {
      project: projectId,
    });
  },

  async removeFromFavorites(workspaceSlug: string, projectId: string) {
    await projectsApi.removeProjectFromFavorites(workspaceSlug, projectId);
  },

  async updateViewSettings(
    workspaceSlug: string,
    projectId: string,
    settings: TypesViewProps,
  ): Promise<void> {
    await projectsApi.updateProjectView(workspaceSlug, projectId, settings);
  },
};
