<template>
  <ActivitiesList
    :rows="activities"
    :rows-count="activitiesCount"
    :loading="loading"
    :load-failed="loadFailed"
    :context="context"
    :rows-per-page-options="[10, 25, 100]"
    @request="loadActivities"
  />
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue';
import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { projectsApi, workspaceApi } from '@/services/clients';
import ActivitiesList from './ActivitiesList.vue';
import type { ActivitiesListRequest, ActivityRenderContext } from '../model/activity.types';

type ActivitySource =
  | { type: 'workspace' }
  | { type: 'project'; id: string; identifier: string };

const props = defineProps<{ workspaceSlug: string; entity: ActivitySource }>();
const context = computed<ActivityRenderContext>(() => ({
  scope: 'entity',
  entity: props.entity,
}));

const activities = ref<DtoActivityEventFull[]>([]);
const activitiesCount = ref(0);
const loading = ref(true);
const loadFailed = ref(false);
let pendingRequest: AbortController | undefined;

onScopeDispose(() => pendingRequest?.abort());

const loadActivities = async ({ page, rowsPerPage }: ActivitiesListRequest) => {
  pendingRequest?.abort();
  const controller = new AbortController();
  const { signal } = controller;
  pendingRequest = controller;
  loading.value = true;
  loadFailed.value = false;

  try {
    const { workspaceSlug, entity } = props;
    const query = { offset: (page - 1) * rowsPerPage, limit: rowsPerPage };
    const { data } = entity.type === 'project'
      ? await projectsApi.getProjectActivityList(workspaceSlug, entity.id, query, { signal })
      : await workspaceApi.getWorkspaceActivityList(workspaceSlug, query, { signal });
    if (signal.aborted) return;
    activities.value = data.result ?? [];
    activitiesCount.value = data.count ?? 0;
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    if (!signal.aborted) {
      pendingRequest = undefined;
      loading.value = false;
    }
  }
};
</script>
