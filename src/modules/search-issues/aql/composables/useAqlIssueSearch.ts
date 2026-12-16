import { computed, onScopeDispose, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { toast } from '@/modules/toast';
import { exportAqlIssues, readAqlError, searchAqlIssues } from '../../api/search.service';
import { SEARCH_COLUMNS, type AqlQueryError, type SearchPage, type SearchSort } from '../../model/search.types';
import { useAqlHistoryStore } from '../stores/aql-history.store';
import { getOrderBy, setOrderBy } from '../utils/order';

export const useAqlIssueSearch = (defaultPageSize: number) => {
  const { t, locale } = useI18n();
  const historyStore = useAqlHistoryStore();
  const text = ref('');
  const executed = ref<string | null>(null);
  const pagination = ref<SearchPage>({ page: 1, rowsPerPage: defaultPageSize });
  const rows = ref<DtoIssueWithCount[]>([]);
  const count = ref(0);
  const duration = ref<number | null>(null);
  const loading = ref(false);
  const error = ref<AqlQueryError>();
  let request: AbortController | undefined;

  const sort = computed<SearchSort>(() => {
    const order = executed.value ? getOrderBy(executed.value) : null;
    return {
      column: SEARCH_COLUMNS.find((column) => column === order?.column),
      descending: order?.desc ?? false,
    };
  });

  const setText = (query: string) => {
    text.value = query;
    error.value = undefined;
  };

  const clearResults = () => {
    executed.value = null;
    rows.value = [];
    count.value = 0;
    duration.value = null;
  };

  const load = async (query: string, page: SearchPage) => {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    loading.value = true;
    try {
      const result = await searchAqlIssues(query, page, controller.signal);
      if (controller.signal.aborted) return false;
      rows.value = result.rows;
      count.value = result.count;
      duration.value = result.duration;
      pagination.value = page;
      executed.value = query;
      return true;
    } catch (reason) {
      if (controller.signal.aborted) return false;
      const problem = await readAqlError(reason, locale.value);
      if (controller.signal.aborted) return false;
      clearResults();
      if (problem.query && query === text.value) error.value = problem.query;
      else toast.error(problem.query?.message || problem.message);
      return false;
    } finally {
      if (!controller.signal.aborted) loading.value = false;
    }
  };

  const run = async (addToHistory = true) => {
    const query = text.value;
    if (!query.trim()) return;
    error.value = undefined;
    if (await load(query, { ...pagination.value, page: 1 }) && addToHistory) {
      historyStore.addToHistory(query);
    }
  };

  const select = (query: string) => {
    setText(query);
    if (query.trim()) void run();
    else {
      request?.abort();
      loading.value = false;
      clearResults();
    }
  };

  const setPage = (page: SearchPage) => {
    if (executed.value !== null) void load(executed.value, page);
  };

  const setSort = (sort: SearchSort) => {
    const query = setOrderBy(text.value, sort.column ?? null, sort.descending);
    setText(query);
    if (query.trim()) void run(false);
    else select('');
  };

  const download = async (includeProperties: boolean) => {
    const query = text.value;
    try {
      await exportAqlIssues(query, includeProperties);
      toast.success(t('searchIssues.downloaded'));
      return true;
    } catch (reason) {
      const problem = await readAqlError(reason, locale.value);
      if (problem.query && query === text.value) {
        error.value = problem.query;
        return true;
      }
      toast.error(problem.query?.message || problem.message || t('searchIssues.downloadFailed'));
      return false;
    }
  };
  onScopeDispose(() => request?.abort());

  return { text, executed, rows, pagination, count, duration, loading, error, sort, setText, run, select, setPage, setSort, download };
};
