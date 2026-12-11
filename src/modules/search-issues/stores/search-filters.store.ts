import { ref } from 'vue';
import { defineStore } from 'pinia';
import {
  deleteSearchFilter,
  getFilterCatalog,
  getPersonalFilters,
  removePersonalFilter,
} from '../api/search-filters.service';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import type { SearchFilter } from '../model/search.types';

export const useSearchFiltersStore = defineStore('search-filters', () => {
  const personal = ref<SearchFilter[]>([]);
  const catalog = ref<SearchFilter[]>([]);
  const loading = ref(false);
  let request = 0;

  const refresh = async () => {
    const current = ++request;
    loading.value = true;
    const [myFilters, allFilters] = await Promise.allSettled([getPersonalFilters(), getFilterCatalog()]);
    if (current !== request) return;
    if (myFilters.status === 'fulfilled') personal.value = myFilters.value;
    if (allFilters.status === 'fulfilled') catalog.value = allFilters.value;
    loading.value = false;
  };

  const removePersonal = async (id: string, owned = false) => {
    await (owned ? deleteSearchFilter(id) : removePersonalFilter(id));
    personal.value = personal.value.filter((filter) => filter.id !== id);
    if (owned) catalog.value = catalog.value.filter((filter) => filter.id !== id);
    await refresh();
  };

  const updatePersonalConditions = (id: string, filter: SearchIssueFilters | undefined) => {
    personal.value = personal.value.map((item) => item.id === id ? { ...item, filter } : item);
  };

  return { personal, catalog, loading, refresh, removePersonal, updatePersonalConditions };
});
