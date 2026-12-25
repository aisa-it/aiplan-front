import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { onScopeDispose, ref } from 'vue';
import type { ActivitiesListRequest } from '../model/activity.types';

export type LoadActivityPage = (
  query: { offset: number; limit: number },
  signal: AbortSignal,
) => Promise<{ result?: DtoActivityEventFull[]; count?: number }>;

export function useActivityPage(load: LoadActivityPage) {
  const activities = ref<DtoActivityEventFull[]>([]);
  const activitiesCount = ref(0);
  const loading = ref(true);
  const loadFailed = ref(false);
  let pendingRequest: AbortController | undefined;

  onScopeDispose(() => pendingRequest?.abort());

  async function loadActivities({ page, rowsPerPage }: ActivitiesListRequest, background = false) {
    if (background && (pendingRequest || loadFailed.value)) return;
    pendingRequest?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    pendingRequest = controller;
    if (!background) {
      loading.value = true;
      loadFailed.value = false;
    }

    try {
      const { result, count } = await load({ offset: (page - 1) * rowsPerPage, limit: rowsPerPage }, signal);
      if (signal.aborted) return;
      activities.value = result ?? [];
      activitiesCount.value = count ?? 0;
    } catch {
      if (!signal.aborted && !background) loadFailed.value = true;
    } finally {
      if (!signal.aborted) {
        pendingRequest = undefined;
        loading.value = false;
      }
    }
  }

  return { activities, activitiesCount, loading, loadFailed, loadActivities };
}
