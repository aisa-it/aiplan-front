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
import { computed } from 'vue';
import { projectsApi, workspaceApi } from '@/services/clients';
import { useActivityPage } from '../composables/useActivityPage';
import ActivitiesList from './ActivitiesList.vue';
import type { ActivityRenderContext } from '../model/activity.types';

type ActivitySource =
  | { type: 'workspace' }
  | { type: 'project'; id: string; identifier: string };

const props = defineProps<{ workspaceSlug: string; entity: ActivitySource }>();
const context = computed<ActivityRenderContext>(() => ({
  scope: 'entity',
  entity: props.entity,
}));

const { activities, activitiesCount, loading, loadFailed, loadActivities } = useActivityPage(
  async (query, signal) => {
    const { workspaceSlug, entity } = props;
    const { data } = entity.type === 'project'
      ? await projectsApi.getProjectActivityList(workspaceSlug, entity.id, query, { signal })
      : await workspaceApi.getWorkspaceActivityList(workspaceSlug, query, { signal });
    return data;
  },
);
</script>
