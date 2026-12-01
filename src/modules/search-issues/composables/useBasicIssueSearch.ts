import { computed, onScopeDispose, ref, watch } from 'vue';
import { watchDebounced } from '@vueuse/core';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import {
  getEntityId, getIssueGroupKey, type IssueGroup,
} from '@/modules/issues/model/issue-groups';
import { searchIssues, searchIssueGroups, type BasicSearchQuery, type SearchGroupResponse } from '../api/search.service';
import { filterForSearchGroup, type SearchIssueFilters } from '../model/search-issue-filters';
import type { SearchGroupBy, SearchPage, SearchScope, SearchSort } from '../model/search.types';

export interface SearchGroup extends IssueGroup {
  rowsPerPage: number;
  sort: SearchSort;
  failed: boolean;
}

export const useBasicIssueSearch = (
  scope: () => SearchScope | undefined,
  appliedFilter: () => SearchIssueFilters | undefined,
  enabled: () => boolean,
  defaultPageSize: () => number,
) => {
  const text = ref('');
  const query = ref<BasicSearchQuery>({
    page: 1, rowsPerPage: defaultPageSize(), descending: true,
  });
  const rows = ref<DtoIssueWithCount[]>([]);
  const groups = ref<SearchGroup[]>([]);
  const total = ref(0);
  const loading = ref(false);
  const failed = ref(false);
  let request: AbortController | undefined;
  const groupRequests = new Map<string, AbortController>();

  const showScopeHint = computed(() => {
    const filter = appliedFilter();
    return Boolean(
      !scope()?.workspaceId && scope()?.workspaceSlug &&
      !filter?.workspaces?.length && !filter?.workspace_slugs?.length && !filter?.projects?.length,
    );
  });

  const filters = (): SearchIssueFilters => {
    const filter = { ...appliedFilter(), search_query: text.value };
    const currentScope = scope();
    if (currentScope?.workspaceId) {
      delete filter.workspace_slugs;
      filter.workspaces = [currentScope.workspaceId];
    } else if (showScopeHint.value && currentScope?.workspaceSlug) {
      filter.workspace_slugs = [currentScope.workspaceSlug];
    }
    return filter;
  };

  const cancel = () => {
    request?.abort();
    for (const controller of groupRequests.values()) controller.abort();
    groupRequests.clear();
    loading.value = false;
  };

  const makeGroup = (groupBy: SearchGroupBy, data: SearchGroupResponse, rowsPerPage: number): SearchGroup => ({
    key: getIssueGroupKey(groupBy, data.entity ?? null),
    entity: data.entity ?? null,
    items: data.issues ?? [],
    total: data.count ?? 0,
    page: 1,
    rowsPerPage,
    sort: { descending: true },
    loading: false,
    failed: false,
  });

  const load = async () => {
    cancel();
    if (!enabled()) return;
    const controller = new AbortController();
    request = controller;
    loading.value = true;
    failed.value = false;
    const params = { ...query.value };
    const body = filters();
    try {
      if (params.groupBy) {
        const groupBy = params.groupBy;
        const result = await searchIssueGroups(body, { ...params, page: 1 }, controller.signal);
        if (controller.signal.aborted) return;
        groups.value = result.rows.filter((group) => group.count && group.issues)
          .map((group) => makeGroup(groupBy, group, result.limit || params.rowsPerPage));
        rows.value = [];
        total.value = result.count;
      } else {
        const result = await searchIssues(body, params, controller.signal);
        if (controller.signal.aborted) return;
        rows.value = result.rows;
        groups.value = [];
        total.value = result.count;
        if (result.limit && result.limit !== params.rowsPerPage) query.value.rowsPerPage = result.limit;
      }
    } catch {
      if (!controller.signal.aborted) failed.value = true;
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  };

  const patchGroup = (key: string, value: Partial<SearchGroup>) => {
    groups.value = groups.value.map((group) => group.key === key ? { ...group, ...value } : group);
  };

  const loadGroup = async (
    group: SearchGroup,
    page: SearchPage,
    sort: SearchSort = group.sort,
  ) => {
    const groupBy = query.value.groupBy;
    if (!groupBy) return;
    groupRequests.get(group.key)?.abort();
    const controller = new AbortController();
    groupRequests.set(group.key, controller);
    patchGroup(group.key, { loading: true, failed: false });
    const body = filters();
    const params = { ...page, ...sort };
    const groupedFilter = filterForSearchGroup(body, groupBy, getEntityId(group.entity));
    try {
      const result = groupedFilter
        ? await searchIssues(groupedFilter, params, controller.signal)
        : await searchIssueGroups(body, { ...params, groupBy }, controller.signal).then(({ rows }) => {
          const match = rows.find((row) => getIssueGroupKey(groupBy, row.entity ?? null) === group.key);
          return { rows: match?.issues ?? [], count: match?.count ?? 0 };
        });
      if (controller.signal.aborted) return;
      patchGroup(group.key, { items: result.rows, total: result.count, ...page, sort });
    } catch {
      if (!controller.signal.aborted) patchGroup(group.key, { failed: true });
    } finally {
      if (groupRequests.get(group.key) === controller) {
        groupRequests.delete(group.key);
        patchGroup(group.key, { loading: false });
      }
    }
  };

  const setPage = (page: SearchPage) => {
    Object.assign(query.value, page);
    void load();
  };
  const setSort = (sort: SearchSort) => {
    query.value = { ...query.value, ...sort, page: 1 };
    void load();
  };
  const setGroup = (groupBy?: SearchGroupBy) => {
    query.value = { ...query.value, groupBy, page: 1 };
    void load();
  };

  watchDebounced(text, () => setSort({ column: undefined, descending: true }), { debounce: 700 });
  watch([scope, appliedFilter, enabled], () => {
    query.value.page = 1;
    void load();
  }, { immediate: true, deep: true });
  onScopeDispose(cancel);

  return { text, query, rows, groups, total, loading, failed, showScopeHint, filters, load, loadGroup, setPage, setSort, setGroup };
};
