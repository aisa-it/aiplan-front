import { SearchFilters } from '@aisa-it/aiplan-api-ts/src/SearchFilters';
import type {
  AiplanFilterParams,
  DtoLabelLight,
  DtoProjectLight,
  DtoStateLight,
  DtoUserLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { httpClient, projectsApi, usersApi } from '@/services/clients';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import { ProjectService } from '@/services/project.service';
import { toSearchIssueFilters, type SearchIssueFiltersInput } from '../model/search-issue-filters';
import type { SearchFilter } from '../model/search.types';

const api = new (withInterceptors(SearchFilters))();

type SearchFilterResponse = Omit<SearchFilter, 'filter'> & { filter?: SearchIssueFiltersInput };

const readSearchFilter = ({ filter, ...metadata }: SearchFilterResponse): SearchFilter => ({
  ...metadata,
  filter: filter && toSearchIssueFilters(filter),
});

export const getFilterCatalog = async (): Promise<SearchFilter[]> => {
  const { data } = await api.getSearchFilterList();
  return (data.result ?? []).map(readSearchFilter);
};

export const getPersonalFilters = async (): Promise<SearchFilter[]> => {
  const { data } = await api.getMySearchFilterList();
  return (data ?? []).map(readSearchFilter);
};

export const getSearchFilter = async (id: string, signal?: AbortSignal): Promise<SearchFilter> => {
  const { data } = await api.getSearchFilter(encodeURIComponent(id), { signal });
  return readSearchFilter(data);
};

export const writeSearchFilter = (
  id: string | undefined,
  filter: Pick<SearchFilter, 'name' | 'description' | 'public' | 'filter'>,
) => id
  ? httpClient.patch('/api/auth/filters/' + encodeURIComponent(id) + '/', filter)
  : httpClient.post('/api/auth/filters/', filter);

export const addPersonalFilter = (id: string) => api.addSearchFilterToMe(id);
export const removePersonalFilter = (id: string) => api.deleteSearchFilterFromMe(id);
export const deleteSearchFilter = (id: string) => api.deleteSearchFilter(id);

const limit = { limit: 1000 };

export const getFilterProjects = async (workspaceSlugs: string[], term?: string, signal?: AbortSignal): Promise<DtoProjectLight[]> => {
  if (!workspaceSlugs.length) {
    return (await usersApi.getCurrentUserAllProjectList({ search_query: term }, { signal })).data ?? [];
  }
  const projects = await Promise.all(workspaceSlugs.map((slug) =>
    ProjectService.getProjects(slug, { search_query: term }, signal),
  ));
  return projects.flat();
};

export const getFilterMembers = async (filters: AiplanFilterParams, signal?: AbortSignal): Promise<DtoUserLight[]> =>
  (await projectsApi.getFilterMemberList(filters, limit, { signal })).data.result ?? [];
export const getFilterLabels = async (filters: AiplanFilterParams, signal?: AbortSignal): Promise<DtoLabelLight[]> =>
  (await projectsApi.getFilterLabelList(filters, limit, { signal })).data.result ?? [];
export const getFilterStates = async (filters: AiplanFilterParams, signal?: AbortSignal): Promise<DtoStateLight[]> =>
  (await projectsApi.getFilterStateList(filters, limit, { signal })).data.result ?? [];
