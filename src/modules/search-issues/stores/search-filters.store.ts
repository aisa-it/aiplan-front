import { ref } from 'vue';
import { defineStore } from 'pinia';
import { getFilterCatalog, getPersonalFilters } from '../api/search-filters.service';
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

  return { personal, catalog, loading, refresh };
});
