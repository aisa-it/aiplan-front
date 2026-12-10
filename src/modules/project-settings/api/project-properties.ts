import { PropertyTemplates } from '@aisa-it/aiplan-api-ts/src/PropertyTemplates';
import type { DtoCreatePropertyTemplateRequest } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { httpClient } from '@/services/clients';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import type { ProjectProperty, ProjectPropertyForm } from '../model/project-properties';

const api = new (withInterceptors(PropertyTemplates))();

export interface PropertyDictionary {
  id: string;
  name: string;
}

type PropertyResponse = Omit<ProjectProperty, 'id'> & { id?: string };
type PropertyListResponse = PropertyResponse[] | { result?: PropertyResponse[] } | null;

export const projectPropertiesApi = {
  async list(workspace: string, project: string, signal: AbortSignal) {
    const { data } = await api.getPropertyTemplateList(workspace, project, { signal });
    const response = data as PropertyListResponse;
    const properties = Array.isArray(response) ? response : response?.result ?? [];
    return properties
      .filter((property): property is ProjectProperty => !!property.id)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  },
  create(workspace: string, project: string, payload: ProjectPropertyForm & { sort_order: number }) {
    // The generated client passes the body through without transforming it.
    return api.createPropertyTemplate(workspace, project, payload as DtoCreatePropertyTemplateRequest);
  },
  update(workspace: string, project: string, id: string, payload: Partial<ProjectPropertyForm> & { sort_order?: number }) {
    return api.updatePropertyTemplate(workspace, project, id, payload);
  },
  remove(workspace: string, project: string, id: string) {
    return api.deletePropertyTemplate(workspace, project, id);
  },
  async dictionaries(workspace: string, project: string, signal: AbortSignal) {
    const { data } = await httpClient.get<PropertyDictionary[]>(
      `/api/auth/workspaces/${encodeURIComponent(workspace)}/projects/${encodeURIComponent(project)}/dictionaries/`,
      { signal },
    );
    return data ?? [];
  },
};
