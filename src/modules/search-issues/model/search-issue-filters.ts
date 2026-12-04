import type { TypesFilterUUIDs, TypesIssuesListFilters } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { SearchGroupBy } from './search.types';

const ID_LIST_FIELDS = ['assignees', 'watchers', 'labels'] as const;
type IdListField = (typeof ID_LIST_FIELDS)[number];

type SearchFilterFields = Omit<TypesIssuesListFilters, IdListField | 'sprints' | 'workspace_slugs'> & {
  issue_types?: string[];
  sprints?: string[] | null;
  workspace_slugs?: string[] | null;
};

// Global search sends ID arrays. Project issue lists use TypesFilterUUIDs.
export type SearchIssueFilters = SearchFilterFields & Partial<Record<IdListField, string[]>>;
export type SearchIssueFiltersInput = SearchFilterFields & Partial<Record<IdListField, string[] | TypesFilterUUIDs | null>>;

export const searchFilterKey = (filter?: SearchIssueFilters) => filter && JSON.stringify(Object.fromEntries(
  Object.entries(filter).sort(([left], [right]) => left.localeCompare(right)),
));

export const toSearchIssueFilters = ({ assignees, watchers, labels, ...fields }: SearchIssueFiltersInput): SearchIssueFilters => {
  const filter: SearchIssueFilters = { ...fields };
  const idLists = { assignees, watchers, labels };
  for (const key of ID_LIST_FIELDS) {
    const value = idLists[key];
    if (value !== undefined) filter[key] = Array.isArray(value) ? value : value?.array ?? [];
  }
  return filter;
};

const GROUP_FILTER_FIELDS = {
  state: 'states',
  labels: 'labels',
  priority: 'priorities',
  watchers: 'watchers',
  assignees: 'assignees',
  author: 'authors',
  project: 'projects',
} as const satisfies Record<SearchGroupBy, keyof SearchIssueFilters>;

// Use the grouped response when an empty group or overlapping conditions
// cannot be expressed as a flat search with a single ID.
export const filterForSearchGroup = (
  base: SearchIssueFilters,
  groupBy: SearchGroupBy,
  id: string | undefined,
): SearchIssueFilters | undefined => {
  if (!id) return;
  const field = GROUP_FILTER_FIELDS[groupBy];
  const selected = base[field];
  const overlaps = (groupBy === 'labels' && selected?.length) ||
    (groupBy === 'assignees' && (selected?.length || base.assigned_to_me)) ||
    (groupBy === 'watchers' && (selected?.length || base.watched_by_me));
  if (overlaps || (selected?.length && !selected.includes(id))) return;
  return { ...base, [field]: [id] };
};
