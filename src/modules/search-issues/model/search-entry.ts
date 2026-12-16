import type { LocationQuery, LocationQueryValue, Router } from 'vue-router';

export const AQL_SEARCH_ROUTE = 'issue-search-aql';
export const FILTER_SEARCH_ROUTE = 'issue-search-filter';
export const SEARCH_FILTER_QUERY = 'issueSearchFilter';

export type SearchEntry = { kind: 'filter'; id: string } | { kind: 'aql'; query: string };

export const readSearchEntry = (query: LocationQuery): SearchEntry | undefined => {
  const first = (value: LocationQueryValue | LocationQueryValue[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  const filter = first(query[SEARCH_FILTER_QUERY]);
  if (filter) return { kind: 'filter', id: filter };
  if ('aql' in query) return { kind: 'aql', query: first(query.aql) ?? '' };
};

export const getPendingSearchPath = (router: Router): string | undefined => {
  const saved = localStorage.getItem('next_url');
  if (!saved?.startsWith('/') || saved.startsWith('//')) return undefined;
  const route = router.resolve(saved);
  if (route.name === AQL_SEARCH_ROUTE || route.name === FILTER_SEARCH_ROUTE || readSearchEntry(route.query)) {
    return route.fullPath;
  }
};
