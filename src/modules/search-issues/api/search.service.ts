import axios, { isAxiosError } from 'axios';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { httpClient } from '@/services/clients';
import type { IssueGroupEntity } from '@/modules/issues/model/issue-groups';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import type { AqlQueryError, SearchGroupBy, SearchPage, SearchSort } from '../model/search.types';

const BASIC_SEARCH = '/api/auth/issues/search/';
const AQL_SEARCH = '/api/auth/search/';

// Query validation errors belong to the editor and carry offsets in the submitted text.
const aqlClient = axios.create({ withCredentials: true });

export interface SearchGroupResponse {
  entity?: IssueGroupEntity;
  issues?: DtoIssueWithCount[];
  count?: number;
}

interface SearchResponse<Row> {
  count?: number;
  limit?: number;
  issues?: Row[];
}

export interface BasicSearchQuery extends SearchPage, SearchSort {
  groupBy?: SearchGroupBy;
}

const basicParams = (filters: SearchIssueFilters, query: BasicSearchQuery) => ({
  offset: (query.page - 1) * query.rowsPerPage,
  limit: query.rowsPerPage,
  order_by: query.column ?? (filters.search_query ? 'search_rank' : undefined),
  desc: query.descending,
  light: true,
  only_active: filters.only_active ?? false,
  group_by: query.groupBy,
});

const basicSearch = async <Row>(
  filters: SearchIssueFilters,
  query: BasicSearchQuery,
  signal: AbortSignal,
) => {
  const { data } = await httpClient.post<SearchResponse<Row>>(BASIC_SEARCH, filters, {
    params: basicParams(filters, query),
    signal,
  });
  return { rows: data.issues ?? [], count: data.count ?? 0, limit: data.limit };
};

export const searchIssues = basicSearch<DtoIssueWithCount>;
export const searchIssueGroups = basicSearch<SearchGroupResponse>;

const downloadArchive = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to consume the URL after the click.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const archiveName = (header: unknown) => {
  if (typeof header === 'string') {
    const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1];
    if (encoded) {
      try {
        return decodeURIComponent(encoded.trim());
      } catch {
        // Fall back to the plain filename.
      }
    }
    const filename = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(header);
    if (filename) return (filename[1] ?? filename[2] ?? '').trim();
  }
  return 'issues-export.zip';
};

export const exportIssues = async (
  filters: SearchIssueFilters,
  query: BasicSearchQuery,
  includeProperties: boolean,
) => {
  const response = await httpClient.post<Blob>(BASIC_SEARCH + 'export/', filters, {
    params: { ...basicParams(filters, query), include_properties: includeProperties || undefined },
    responseType: 'blob',
  });
  downloadArchive(response.data, archiveName(response.headers['content-disposition']));
};

export const searchAqlIssues = async (aql: string, page: SearchPage, signal: AbortSignal) => {
  const limit = Math.min(page.rowsPerPage, 100);
  const { data } = await aqlClient.get<SearchResponse<DtoIssueWithCount> & { duration_ms?: number }>(
    AQL_SEARCH,
    { params: { aql, limit, offset: (page.page - 1) * limit }, signal },
  );
  return { rows: data.issues ?? [], count: data.count ?? 0, duration: data.duration_ms ?? null };
};

export const exportAqlIssues = async (aql: string, includeProperties: boolean) => {
  const { data } = await aqlClient.get<Blob>(AQL_SEARCH + 'export/', {
    params: { aql, include_properties: includeProperties || undefined },
    responseType: 'blob',
  });
  downloadArchive(data, 'issues-export.zip');
};

export const saveAqlFilter = (id: string | undefined, body: {
  name: string;
  description: string;
  public: boolean;
  aql: string;
  filter?: SearchIssueFilters;
}) => id
  ? aqlClient.patch('/api/auth/filters/' + encodeURIComponent(id) + '/', body)
  : aqlClient.post('/api/auth/filters/', body);

type ApiError = {
  error?: string;
  ru_error?: string;
  aql?: { start?: number; end?: number; error?: string; ru_error?: string };
};

export const readAqlError = async (error: unknown, locale: string) => {
  const response = isAxiosError<ApiError | Blob>(error) ? error.response : undefined;
  if (response?.status === 401) window.location.assign('/signin');
  let data = response?.data;
  if (data instanceof Blob) {
    try {
      data = JSON.parse(await data.text()) as ApiError;
    } catch {
      data = undefined;
    }
  }
  const getMessage = (body?: ApiError) => locale === 'ru'
    ? body?.ru_error || body?.error
    : body?.error || body?.ru_error;
  const details = data?.aql;
  const query: AqlQueryError | undefined = details && {
    message: getMessage(details) ?? getMessage(data) ?? '',
    start: details.start ?? 0,
    end: details.end ?? 0,
  };
  return { query, message: getMessage(data) };
};
