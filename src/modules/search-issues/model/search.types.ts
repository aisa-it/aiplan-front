import type {
  DtoIssueWithCount,
  DtoSearchFilterFull,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { ISSUE_GROUP_FIELDS } from '@/modules/issues/model/issue-groups';
import type { SearchIssueFilters } from './search-issue-filters';

export const SEARCH_COLUMNS = [
  'sequence_id', 'name', 'priority', 'state', 'target_date', 'created_at',
  'updated_at', 'author', 'assignees', 'watchers', 'labels',
] as const;
export type SearchColumn = (typeof SEARCH_COLUMNS)[number];

export const SEARCH_OPTIONAL_COLUMNS = SEARCH_COLUMNS.filter((key) => key !== 'sequence_id');

export const withSearchIdColumn = (columns: readonly string[]): SearchColumn[] => [
  'sequence_id',
  ...columns.filter((key): key is SearchColumn => SEARCH_OPTIONAL_COLUMNS.some((column) => column === key)),
];

export const SEARCH_SELECTION_COLUMNS: SearchColumn[] = ['sequence_id', 'name', 'priority', 'state'];

export const SEARCH_GROUPS = [...ISSUE_GROUP_FIELDS, 'project'] as const;
export type SearchGroupBy = (typeof SEARCH_GROUPS)[number];

export interface SearchScope {
  workspaceSlug?: string;
  workspaceId?: string;
}

export interface SearchPage {
  page: number;
  rowsPerPage: number;
}

export interface SearchSort {
  column?: SearchColumn;
  descending: boolean;
}

export interface SearchFilter extends Omit<DtoSearchFilterFull, 'filter'> {
  filter?: SearchIssueFilters;
  aql?: string;
}

export interface AqlQueryError {
  message: string;
  start: number;
  end: number;
}

export const hasSearchConditions = (filter?: SearchIssueFilters) =>
  Object.values(filter ?? {}).some((value) => {
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'number') return value > 0;
    return Boolean(value);
  });

export const selectedOnPage = (
  selected: DtoIssueWithCount[],
  rows: DtoIssueWithCount[],
  ids: string[],
) => {
  const pageIds = new Set(rows.map(({ id }) => id));
  const checked = new Set(ids);
  return [
    ...selected.filter(({ id }) => !pageIds.has(id)),
    ...rows.filter(({ id }) => id && checked.has(id)),
  ];
};
