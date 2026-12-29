<template>
  <div class="px-2 pt-3" :class="{ 'discussion-pattern': items.length }">
    <div v-if="loading && !activities.length" :aria-label="t('common.states.loading')" role="status">
      <div v-for="index in 3" :key="index" class="mb-2 flex items-center gap-2">
        <v-skeleton-loader class="shrink-0" type="avatar" />
        <v-skeleton-loader class="min-w-0 flex-1" type="list-item-two-line" />
      </div>
    </div>
    <ul v-if="items.length">
      <template v-for="(activity, index) in items" :key="activity.id ?? index">
        <slot name="item" :activity="activity">
          <ActivityItem :activity="activity" :message="renderActivity(activity, context)"
            :show-avatar-hat="isIssueFeed" card />
        </slot>
      </template>
    </ul>
    <div v-if="loadFailed" class="flex flex-wrap items-center gap-2" role="status">
      <p>{{ t('activities.ui.feedLoadFailed') }}</p>
      <v-btn variant="text" color="primary" @click="refresh()">{{ t('activities.ui.retry') }}</v-btn>
    </div>
    <p v-else-if="!loading && !items.length" class="mt-3 mb-4 text-medium-emphasis">{{ emptyText }}</p>
    <div v-if="activitiesCount > activities.length && !loadFailed" class="flex justify-center py-2">
      <v-btn variant="outlined" color="primary" class="activity-feed__load-more" :loading="loading" @click="loadMore">
        {{ t('activities.ui.loadMore') }}
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { computed, ref, useSlots, watch } from 'vue';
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
const slots = useSlots();
const limit = ref(25);
const visibility = useDocumentVisibility();
const { activities, activitiesCount, loading, loadFailed, loadActivities, cancelLoad } = useActivityPage(props.load);
const isIssueFeed = computed(() => props.context.scope === 'entity' && props.context.entity.type === 'issue');
const items = computed(() => slots.item ? activities.value : activities.value.filter(
  (activity) => activity.field !== 'state' && (!isIssueFeed.value || activity.field !== 'status'),
));

const { pause, resume } = useIntervalFn(() => { void refresh(true); }, 5000, { immediate: false });
watch(() => props.active && visibility.value === 'visible', (active) => {
  if (active) {
    void refresh(!loading.value && !loadFailed.value);
    resume();
  } else {
    pause();
    cancelLoad();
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

<style scoped>
.activity-feed__load-more {
  background-color: rgb(var(--v-theme-surface));
}
</style>
