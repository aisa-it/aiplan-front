import type {
  AiplanPostFeedbackRequest,
  AiplanUserUpdateRequest,
  DtoUser,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { usersApi } from './clients';
import type { RequestParams } from '@aisa-it/aiplan-api-ts/src/http-client';

export type UpdateCurrentUserRequest = AiplanUserUpdateRequest & {
  tutorial?: DtoUser['tutorial'];
};

export const UserService = {
  async getCurrentUser() {
    return (await usersApi.getCurrentUser()).data;
  },

  async getMyFeedback(signal?: AbortSignal) {
    const response = await usersApi.getMyFeedback({ signal });
    return response.status === 204 ? null : response.data;
  },

  async saveMyFeedback(feedback: AiplanPostFeedbackRequest) {
    await usersApi.createMyFeedback(feedback);
  },

  async getCurrentUserProjectMemberships(projectIds: string[], signal?: AbortSignal) {
    return (await usersApi.getCurrentUserProjectMemberships(projectIds, { signal })).data;
  },

  async getCurrentUserWorkspaceMemberships(workspaceIds: string[], signal?: AbortSignal) {
    return (await usersApi.getCurrentUserWorkspaceMemberships(workspaceIds, { signal })).data;
  },

  async updateCurrentUser(
    data: UpdateCurrentUserRequest,
    params?: RequestParams,
  ) {
    return (await usersApi.updateCurrentUser(data, params)).data;
  },
};
