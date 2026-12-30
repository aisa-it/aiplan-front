import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { onScopeDispose, ref } from 'vue';
import type { ActivitiesListRequest } from '../model/activity.types';

export type LoadActivityPage = (
  query: { offset: number; limit: number },
  signal: AbortSignal,
) => Promise<{ result?: DtoActivityEventFull[]; count?: number }>;

const activityRequestTimeoutMs = 8000;

export function useActivityPage(load: LoadActivityPage) {
  const activities = ref<DtoActivityEventFull[]>([]);
  const activitiesCount = ref(0);
  const loading = ref(true);
  const loadFailed = ref(false);
  let pendingRequest: AbortController | undefined;

  function cancelLoad() {
    pendingRequest?.abort();
    pendingRequest = undefined;
  }

  onScopeDispose(cancelLoad);

  async function loadActivities({ page, rowsPerPage }: ActivitiesListRequest, background = false) {
    if (background && (pendingRequest || loadFailed.value)) return;
    pendingRequest?.abort();
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(activityRequestTimeoutMs)]);
    pendingRequest = controller;
    if (!background) {
      loading.value = true;
      loadFailed.value = false;
    }

    try {
      const { result, count } = await load({ offset: (page - 1) * rowsPerPage, limit: rowsPerPage }, signal);
      signal.throwIfAborted();
      activities.value = result ?? [];
      activitiesCount.value = count ?? 0;
    } catch {
      if (pendingRequest === controller && !background) loadFailed.value = true;
    } finally {
      if (pendingRequest === controller) {
        pendingRequest = undefined;
        loading.value = false;
      }
    }
  }

  return { activities, activitiesCount, loading, loadFailed, loadActivities, cancelLoad };
}
