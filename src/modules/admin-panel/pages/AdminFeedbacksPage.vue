<template>
  <header class="flex items-center justify-between gap-3 p-3">
    <h1 class="text-lg font-semibold">{{ t('adminPanel.sections.feedbacks') }}</h1>
    <v-btn variant="outlined" color="primary" height="40" :loading="exporting" @click="exportFeedbacks">
      {{ t('adminPanel.feedbacks.export') }}
    </v-btn>
  </header>
  <p v-if="exportFailed" role="alert" class="mx-3 mb-3 text-error">
    {{ t('adminPanel.feedbacks.exportError') }}
  </p>

  <AdminCatalogTable
    hide-search
    class="feedback-catalog"
    :empty-text="t('adminPanel.feedbacks.empty')"
    :headers="headers"
    :load="loadFeedbacks"
    :open-row="openFeedback"
  >
    <template #empty>
      <div class="flex min-h-12 items-center gap-2 border-t border-border px-4">
        <v-icon icon="mdi-alert" size="24" aria-hidden="true" />
        {{ t('adminPanel.feedbacks.empty') }}
      </div>
    </template>
    <template #cell-stars="{ row }">
      <button
        type="button"
        class="cursor-pointer hover:underline focus-visible:underline"
        :aria-label="t('adminPanel.feedbacks.view', { rating: row.stars ?? 0 })"
        @click.stop="openFeedback(row, $event.currentTarget)"
      >
        {{ row.stars ?? 0 }}
      </button>
    </template>
    <template #cell-feedback="{ row }">
      <span class="block max-w-[100px] truncate">{{ row.feedback }}</span>
    </template>
  </AdminCatalogTable>

  <AdminFeedbackDialog v-model="detailOpen" :feedback="selectedFeedback" :activator="activator" />
</template>

<script setup lang="ts">
import type { DtoUserFeedback } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableHeader } from 'vuetify';
import { adminPanelApi } from '@/services/clients';
import AdminCatalogTable from '../components/AdminCatalogTable.vue';
import AdminFeedbackDialog from '../components/AdminFeedbackDialog.vue';
import type { AdminCatalogQuery } from '../model/admin-catalog';
import { adminUserFullName } from '../model/admin-user';
import { downloadFeedbackExport } from '../services/feedback-export';

type FeedbackRow = DtoUserFeedback & { id?: string };

const { t } = useI18n();
const detailOpen = ref(false);
const selectedFeedback = shallowRef<DtoUserFeedback>();
const activator = shallowRef<HTMLElement>();
const exporting = ref(false);
const exportFailed = ref(false);
const exportController = new AbortController();
onScopeDispose(() => exportController.abort());

const headers = computed<DataTableHeader<FeedbackRow>[]>(() => [
  {
    key: 'last_name',
    title: t('adminPanel.feedbacks.user'),
    value: ({ user_detail }) => user_detail ? adminUserFullName(user_detail) : '',
  },
  { key: 'email', title: t('common.fields.email'), value: 'user_detail.email' },
  { key: 'stars', title: t('adminPanel.feedbacks.rating') },
  { key: 'feedback', title: t('common.fields.description') },
]);

async function loadFeedbacks({ offset, limit, order_by, desc }: AdminCatalogQuery, signal: AbortSignal) {
  const { data } = await adminPanelApi.getAllFeedbackList({ offset, limit, order_by, desc }, { signal });
  const feedbacks: DtoUserFeedback[] = data.result ?? [];
  const result = feedbacks.map((row): FeedbackRow => ({ ...row, id: row.user_id ?? row.user_detail?.id }));
  return { ...data, result };
}

function openFeedback(row: FeedbackRow, source?: EventTarget | null) {
  selectedFeedback.value = row;
  activator.value = source instanceof HTMLElement ? source : undefined;
  detailOpen.value = true;
}

async function exportFeedbacks() {
  if (exporting.value) return;
  exporting.value = true;
  exportFailed.value = false;
  const { signal } = exportController;
  try {
    await downloadFeedbackExport(signal);
  } catch {
    if (!signal.aborted) exportFailed.value = true;
  } finally {
    exporting.value = false;
  }
}
</script>

<style scoped>
.feedback-catalog :deep(.v-data-table) {
  --v-table-row-height: 48px;
  --v-table-header-height: 48px;
}
</style>
