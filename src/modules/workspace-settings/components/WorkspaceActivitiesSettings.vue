<template>
  <ActivitiesList
    :rows="activities"
    :rows-count="activitiesCount"
    :loading="loading"
    :load-failed="loadFailed"
    :context="WORKSPACE_ACTIVITY_CONTEXT"
    :rows-per-page-options="[10, 25, 100]"
    @request="loadActivities"
  />
</template>

<script setup lang="ts">
import { onScopeDispose, ref } from 'vue';
import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import {
  ActivitiesList,
  type ActivitiesListRequest,
  type ActivityRenderContext,
} from '@/modules/activities';
import { workspaceApi } from '@/services/clients';

const props = defineProps<{ slug: string }>();

const WORKSPACE_ACTIVITY_CONTEXT = {
  scope: 'entity',
  entity: { type: 'workspace' },
} satisfies ActivityRenderContext;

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
    const { data } = await workspaceApi.getWorkspaceActivityList(
      props.slug,
      { offset: (page - 1) * rowsPerPage, limit: rowsPerPage },
      { signal },
    );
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
