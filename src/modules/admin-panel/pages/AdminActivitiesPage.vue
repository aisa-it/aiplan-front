<template>
  <ActivitiesList
    :rows="activities"
    :rows-count="activitiesCount"
    :loading="loading"
    :load-failed="loadFailed"
    class="my-0! pb-4"
    @request="loadActivities"
  >
    <template #header>
      <header class="p-3">
        <h1 class="text-lg font-semibold">{{ t('adminPanel.sections.activities') }}</h1>
      </header>
    </template>
    <template #empty>
      <div class="flex min-h-[75vh] flex-col items-center justify-center gap-2 p-4">
        <DocumentIcon :width="56" :height="56" aria-hidden="true" />
        <p class="text-lg font-semibold">{{ t('adminPanel.users.empty') }}</p>
      </div>
    </template>
  </ActivitiesList>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import { ActivitiesList, useActivityPage } from '@/modules/activities';
import { workspaceApi } from '@/services/clients';

const { t } = useI18n();
const { activities, activitiesCount, loading, loadFailed, loadActivities } = useActivityPage(
  async (query, signal) => (await workspaceApi.geRootActivityList(query, { signal })).data,
);
</script>
