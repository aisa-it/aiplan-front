import type {
  AiplanJiraInfoRequest,
  IssuesImportImportStatus,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { integrationsApi } from '@/services/clients';

const JIRA_INVALID_CREDENTIALS = 8002;
export const JIRA_IMPORT_ALREADY_RUNNING = 3017;

export type JiraImportJob = IssuesImportImportStatus & { id: string };
export type JiraCredentials = Required<Pick<AiplanJiraInfoRequest, 'jira_url' | 'username' | 'token'>>;
export type JiraImportRequest = JiraCredentials &
  Required<Pick<AiplanJiraInfoRequest, 'target_workspace_id' | 'priorities_mapping' | 'relates_link_id'>> &
  Pick<AiplanJiraInfoRequest, 'block_link_id'>;

export const jiraImportService = {
  async getInfo(credentials: JiraCredentials, signal: AbortSignal) {
    return (await integrationsApi.getJiraInfo(credentials, {
      signal,
      localErrorCodes: [JIRA_INVALID_CREDENTIALS],
    })).data;
  },

  async list(signal: AbortSignal): Promise<JiraImportJob[]> {
    const { data } = await integrationsApi.getMyImportList({ signal });
    const imports = data?.imports as IssuesImportImportStatus[] | undefined;
    return Array.isArray(imports)
      ? imports.filter((job): job is JiraImportJob => typeof job?.id === 'string' && !!job.id)
      : [];
  },

  async start(projectKey: string, request: JiraImportRequest, signal: AbortSignal) {
    const { data } = await integrationsApi.startJiraImport(projectKey, request, {
      signal,
      localErrorCodes: [JIRA_IMPORT_ALREADY_RUNNING],
    });
    if (typeof data?.id !== 'string' || !data.id) throw new Error('Missing Jira import ID');
    return data.id;
  },

  async getStatus(id: string, signal: AbortSignal): Promise<JiraImportJob> {
    const { data } = await integrationsApi.getJiraImportStatus(id, { signal });
    return { ...data, id };
  },

  async cancel(id: string, signal: AbortSignal) {
    await integrationsApi.cancelJiraImport(id, { signal });
  },
};
