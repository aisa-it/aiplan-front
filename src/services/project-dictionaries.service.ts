import { isAxiosError } from 'axios';
import { httpClient } from './clients';

export interface ProjectDictionary {
  id: string;
  name: string;
  rows_count?: number;
}

export interface ProjectDictionaryRow {
  id: string;
  value: string;
  attrs?: Record<string, unknown> | null;
  archived?: boolean;
}

export interface DictionaryRowInput {
  value: string;
  attrs?: Record<string, unknown> | null;
}

interface DictionaryRowsQuery {
  offset: number;
  limit: number;
  search_query?: string;
  include_archived?: boolean;
}

interface DictionaryRowsPage {
  count?: number;
  result?: ProjectDictionaryRow[];
}

export interface DictionaryImportResult {
  created: number;
  deleted: number;
  archived: number;
}

export const DICTIONARY_IN_USE = 4513;
export const DICTIONARY_ROW_IN_USE = 4514;

export function dictionaryErrorCode(error: unknown) {
  return isAxiosError<{ code?: number }>(error) ? error.response?.data?.code : undefined;
}

function collection(workspace: string, project: string) {
  return `/api/auth/workspaces/${encodeURIComponent(workspace)}/projects/${encodeURIComponent(project)}/dictionaries/`;
}

function rows(workspace: string, project: string, dictionary: string) {
  return `${collection(workspace, project)}${encodeURIComponent(dictionary)}/rows/`;
}

// Dictionary endpoints are not present in the installed generated SDK.
export const projectDictionaries = {
  async list(workspace: string, project: string, signal?: AbortSignal) {
    const { data } = await httpClient.get<ProjectDictionary[]>(collection(workspace, project), { signal });
    return data ?? [];
  },
  create(workspace: string, project: string, name: string) {
    return httpClient.post(collection(workspace, project), { name });
  },
  rename(workspace: string, project: string, dictionary: string, name: string) {
    return httpClient.patch(`${collection(workspace, project)}${encodeURIComponent(dictionary)}/`, { name });
  },
  remove(workspace: string, project: string, dictionary: string) {
    return httpClient.delete(`${collection(workspace, project)}${encodeURIComponent(dictionary)}/`, {
      localErrorCodes: [DICTIONARY_IN_USE],
    });
  },
  async listRows(workspace: string, project: string, dictionary: string, params: DictionaryRowsQuery, signal?: AbortSignal) {
    const { data } = await httpClient.get<DictionaryRowsPage>(rows(workspace, project, dictionary), { params, signal });
    return data;
  },
  createRow(workspace: string, project: string, dictionary: string, input: DictionaryRowInput) {
    return httpClient.post(rows(workspace, project, dictionary), input);
  },
  updateRow(workspace: string, project: string, dictionary: string, row: string, input: Partial<DictionaryRowInput> & { archived?: boolean }) {
    return httpClient.patch(`${rows(workspace, project, dictionary)}${encodeURIComponent(row)}/`, input);
  },
  removeRow(workspace: string, project: string, dictionary: string, row: string) {
    return httpClient.delete(`${rows(workspace, project, dictionary)}${encodeURIComponent(row)}/`, {
      localErrorCodes: [DICTIONARY_ROW_IN_USE],
    });
  },
  async importRows(workspace: string, project: string, dictionary: string, replace: boolean, input: DictionaryRowInput[]) {
    const { data } = await httpClient.post<Partial<DictionaryImportResult>>(
      `${rows(workspace, project, dictionary)}import/`, { replace, rows: input },
    );
    return { created: data?.created ?? 0, deleted: data?.deleted ?? 0, archived: data?.archived ?? 0 };
  },
};
