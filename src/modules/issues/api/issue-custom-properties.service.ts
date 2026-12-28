import { IssueProperties } from '@aisa-it/aiplan-api-ts/src/IssueProperties';
import type { DtoIssueProperty } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { httpClient } from '@/services/clients';
import type { ProjectDictionaryRow } from '@/services/project-dictionaries.service';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import type { IssueTarget } from './issue-service';

export type CustomPropertyValue = string | boolean | string[] | { name: string; url: string } | null;
export type IssueCustomProperty = Omit<DtoIssueProperty, 'template_id' | 'value'> & {
  template_id: string;
  value?: unknown;
  value_label?: string | null;
  unique_values?: boolean;
  dependency?: { parent_template_id?: string } | null;
};

interface AvailableValues {
  options?: string[] | null;
  restricted?: boolean;
  rows?: { count?: number; result?: ProjectDictionaryRow[] } | null;
}

const api = new (withInterceptors(IssueProperties))();
export const INCOMPATIBLE_PROPERTY_VALUE = 4518;

export const issueCustomProperties = {
  async list({ workspaceSlug, projectId, issueId }: IssueTarget, signal: AbortSignal) {
    const { data } = await api.getIssueProperties(workspaceSlug, projectId, issueId, { signal });
    return (data ?? []).filter((property): property is IssueCustomProperty => !!property.template_id);
  },

  async save({ workspaceSlug, projectId, issueId }: IssueTarget, templateId: string, value: CustomPropertyValue) {
    const { data } = await api.setIssueProperty(workspaceSlug, projectId, issueId, templateId, { value }, {
      localErrorCodes: [INCOMPATIBLE_PROPERTY_VALUE],
    });
    return data as Partial<IssueCustomProperty> & { reset_properties?: string[] };
  },

  async available(
    { workspaceSlug, projectId, issueId }: IssueTarget,
    templateId: string,
    signal: AbortSignal,
    params?: { offset?: number; limit?: number; search_query?: string },
  ) {
    const [workspace, project, issue, template] = [workspaceSlug, projectId, issueId, templateId].map(encodeURIComponent);
    // The installed SDK does not yet include available-values or the dependency metadata.
    const { data } = await httpClient.get<AvailableValues>(
      `/api/auth/workspaces/${workspace}/projects/${project}/issues/${issue}/properties/${template}/available-values/`,
      { params, signal },
    );
    return data;
  },
};
