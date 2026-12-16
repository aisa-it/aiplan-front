<template>
  <section class="my-4">
    <slot name="header">
      <div class="flex items-center justify-between gap-4 px-4">
        <h4 class="text-2xl font-medium">
          {{
            currentDay
              ? t('activities.ui.titleWithDate', { date: currentDay })
              : t('activities.ui.title')
          }}
        </h4>

        <v-btn
          v-if="currentDay"
          icon="mdi-close"
          size="x-small"
          variant="text"
          :aria-label="t('activities.ui.closeDay')"
          @click="closeCurrentDay"
        />
      </div>
    </slot>

    <div v-if="loading" class="flex min-h-32 items-center justify-center">
      <DefaultLoader />
    </div>

    <template v-else>
      <div v-if="loadFailed" class="flex flex-wrap items-center gap-x-3 px-4 py-2">
        <div role="status">
          <p>{{ t('activities.ui.loadFailed', { page }) }}</p>
          <p v-if="renderedActivities.length" class="text-sm text-medium-emphasis">
            {{ t('activities.ui.showingLastLoadedPage') }}
          </p>
        </div>
        <v-btn color="primary" variant="text" @click="requestActivities()">
          {{ t('activities.ui.retry') }}
        </v-btn>
      </div>

      <ul v-if="renderedActivities.length" class="m-0 px-4 py-2">
        <ActivityItem
          v-for="item in renderedActivities"
          class="mb-3"
          :key="item.activity.id ?? item.index"
          :activity="item.activity"
          :message="item.message"
        />
      </ul>

      <slot v-else-if="!loadFailed" name="empty">
        <div class="flex min-h-24 items-center px-4">
          {{ t('activities.ui.noData') }}
        </div>
      </slot>
    </template>

    <PaginationDefault
      v-if="rowsCount > 0"
      v-model:selected-page="page"
      class="justify-end px-4"
      :rows-number="rowsCount"
      :rows-per-page="rowsPerPage"
      :rows-per-page-options="rowsPerPageOptions"
      @request="requestActivities"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';

import ActivityItem from './ActivityItem.vue';
import { renderActivity } from '../renders/renderActivity';

import type {
  ActivitiesListRequest,
  ActivityRenderContext,
} from '../model/activity.types';
import type { DtoActivityEventFull } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const props = withDefaults(
  defineProps<{
    rows: DtoActivityEventFull[];
    rowsCount: number;
    loading?: boolean;
    loadFailed?: boolean;
    currentDay?: string;
    context?: ActivityRenderContext;
    rowsPerPageOptions?: readonly number[];
  }>(),
  {
    loading: false,
    currentDay: '',
    context: () => ({ scope: 'overview' }),
  },
);

const emit = defineEmits<{
  request: [options: ActivitiesListRequest];
  closeCurrentDay: [];
}>();

const { t } = useI18n();

const page = ref(1);
const rowsPerPage = ref(10);

const renderedActivities = computed(() =>
  props.rows.map((activity, index) => ({
    activity,
    index,
    message: renderActivity(activity, props.context),
  })),
);

const pagesCount = computed(() =>
  Math.max(1, Math.ceil(props.rowsCount / rowsPerPage.value)),
);

const requestActivities = (options?: Partial<ActivitiesListRequest>) => {
  rowsPerPage.value = options?.rowsPerPage ?? rowsPerPage.value;
  emit('request', {
    page: options?.page ?? page.value,
    rowsPerPage: rowsPerPage.value,
  });
};

const closeCurrentDay = () => {
  emit('closeCurrentDay');
};

watch(
  () => props.currentDay,
  () => {
    page.value = 1;
    requestActivities();
  },
);

watch(pagesCount, (count) => {
  if (page.value <= count) return;

  page.value = count;
  requestActivities();
});

onMounted(requestActivities);
</script>
