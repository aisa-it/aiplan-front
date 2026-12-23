<template>
  <div class="px-2 pt-3" :class="{ 'discussion-pattern': items.length }">
    <div v-if="loading && !activities.length" :aria-label="t('common.states.loading')" role="status">
      <div v-for="index in 3" :key="index" class="mb-2 flex items-center gap-2">
        <v-skeleton-loader class="shrink-0" type="avatar" />
        <v-skeleton-loader class="min-w-0 flex-1" type="list-item-two-line" />
      </div>
    </div>
    <ul v-if="items.length">
      <ActivityItem v-for="{ activity, message, index } in items" :key="activity.id ?? index"
        :activity="activity" :message="message" card />
    </ul>
    <div v-if="loadFailed" class="flex flex-wrap items-center gap-2" role="status">
      <p>{{ t('activities.ui.feedLoadFailed') }}</p>
      <v-btn variant="text" color="primary" @click="refresh()">{{ t('activities.ui.retry') }}</v-btn>
    </div>
    <p v-else-if="!loading && !items.length" class="mt-3 mb-4 text-medium-emphasis">{{ emptyText }}</p>
    <div v-if="activitiesCount > activities.length && !loadFailed" class="flex justify-center py-2">
      <v-btn variant="outlined" color="primary" :loading="loading" @click="loadMore">
        {{ t('activities.ui.loadMore') }}
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useActivityPage, type LoadActivityPage } from '../composables/useActivityPage';
import type { ActivityRenderContext } from '../model/activity.types';
import { renderActivity } from '../renders/renderActivity';
import ActivityItem from './ActivityItem.vue';

const props = defineProps<{
  load: LoadActivityPage;
  context: ActivityRenderContext;
  emptyText: string;
  active: boolean;
}>();
const { t } = useI18n();
const limit = ref(25);
const visibility = useDocumentVisibility();
const { activities, activitiesCount, loading, loadFailed, loadActivities } = useActivityPage(props.load);
const items = computed(() => activities.value.flatMap((activity, index) => activity.field === 'state' ? [] : [{
  activity, index, message: renderActivity(activity, props.context),
}]));

const { pause, resume } = useIntervalFn(() => { void refresh(true); }, 5000, { immediate: false });
watch(() => props.active && visibility.value === 'visible', (active) => {
  if (active) {
    void refresh(!loading.value && !loadFailed.value);
    resume();
  } else {
    pause();
  }
}, { immediate: true });

function refresh(background = false) {
  return loadActivities({ page: 1, rowsPerPage: limit.value }, background);
}

function loadMore() {
  if (loading.value) return;
  limit.value += 100;
  void refresh();
}
</script>
