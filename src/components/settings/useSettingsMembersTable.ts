import { ref, shallowRef, watch } from 'vue';
import { watchDebounced } from '@vueuse/core';
import type { SettingsMembersSortItem } from './settings-members';

interface MembersQuery {
  offset: number;
  limit: number;
  search_query?: string;
  order_by?: string;
  desc?: boolean;
}

export function useSettingsMembersTable<Member>(
  active: () => boolean,
  load: (query: MembersQuery, signal: AbortSignal) =>
    Promise<{ result?: Member[]; count?: number }>,
) {
  const search = ref('');
  const query = ref('');
  const sortBy = ref<SettingsMembersSortItem[]>([]);
  const page = ref(1);
  const pageSize = ref(10);
  const rows = shallowRef<Member[]>([]);
  const filteredCount = ref(0);
  const totalCount = ref<number>();
  const loading = ref(false);
  const loadFailed = ref(false);
  const revision = ref(0);
  let countRevision = -1;
  const reload = () => revision.value++;

  watchDebounced(search, (value) => {
    query.value = value.trim();
    page.value = 1;
  }, { debounce: 700 });

  watch(
    [active, query, sortBy, page, pageSize, revision],
    async ([visible, searchQuery, sorting, currentPage, limit, version], _old, onCleanup) => {
      if (!visible) {
        loading.value = false;
        return;
      }

      const controller = new AbortController();
      const { signal } = controller;
      onCleanup(() => controller.abort());
      const sort = sorting[0];
      const offset = (currentPage - 1) * limit;
      loading.value = true;
      loadFailed.value = false;
      try {
        const [response, unfiltered] = await Promise.all([
          load({
            offset,
            limit,
            search_query: searchQuery,
            order_by: sort?.key ?? 'last_name',
            desc: sort?.order !== 'asc',
          }, signal),
          searchQuery && countRevision !== version
            ? load({ offset: 0, limit: 1 }, signal).catch(() => undefined)
            : undefined,
        ]);
        if (signal.aborted) return;

        const entries = response.result ?? [];
        const count = response.count ?? offset + entries.length;
        const unfilteredCount = searchQuery ? unfiltered?.count : count;
        if (unfilteredCount !== undefined) {
          totalCount.value = unfilteredCount;
          countRevision = version;
        }
        filteredCount.value = count;
        const lastPage = Math.max(1, Math.ceil(count / limit));
        if (currentPage > lastPage) {
          page.value = lastPage;
          return;
        }
        rows.value = entries;
      } catch {
        if (!signal.aborted) loadFailed.value = true;
      } finally {
        if (!signal.aborted) loading.value = false;
      }
    },
    { immediate: true },
  );

  const changeSort = (sort: SettingsMembersSortItem[]) => {
    sortBy.value = sort;
    page.value = 1;
  };

  return {
    search, sortBy, changeSort, page, pageSize, rows,
    filteredCount, totalCount, loading, loadFailed, reload,
  };
}
