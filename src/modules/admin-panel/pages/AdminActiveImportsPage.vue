<template>
  <section class="min-w-0 pb-4">
    <header class="p-3">
      <h1 class="text-lg font-semibold">{{ t('adminPanel.activeImports.count', { count: imports.length }) }}</h1>
    </header>
    <p id="active-imports-caption" class="mt-4 mb-1 px-4">{{ t('adminPanel.activeImports.users') }}</p>

    <v-data-table
      aria-describedby="active-imports-caption"
      :headers="headers"
      :items="imports"
      :loading="loading"
      :items-per-page="5"
      :row-props="rowProps"
      :hide-no-data="!loadFailed"
      disable-sort
      hide-default-footer
      class="active-imports-table bg-background"
    >
      <template #item.project_key="{ item }">
        <RouterLink
          v-if="item.actor_id && item.project_key"
          :to="adminUserSettingsRoute(item.actor_id)"
          class="hover:underline focus-visible:underline"
          @click.stop
        >
          {{ item.project_key }}
        </RouterLink>
        <template v-else>{{ item.project_key }}</template>
      </template>

      <template #loading>
        <div class="flex justify-center p-8" role="status" :aria-label="t('adminPanel.activeImports.loading')">
          <DefaultLoader />
        </div>
      </template>
      <template #no-data>
        <div class="flex min-h-12 flex-wrap items-center gap-2 px-4">
          <p role="alert">{{ t('adminPanel.catalog.loadError') }}</p>
          <v-btn variant="text" color="primary" @click="loadImports">{{ t('adminPanel.catalog.retry') }}</v-btn>
        </div>
      </template>
      <template #bottom>
        <div v-if="!loading && !loadFailed && !imports.length" class="flex min-h-12 items-center justify-end gap-2 border-t border-border px-4">
          {{ t('adminPanel.activeImports.empty') }}
          <v-icon icon="mdi-alert" size="24" aria-hidden="true" />
        </div>
      </template>
    </v-data-table>
  </section>
</template>

<script setup lang="ts">
import type { IssuesImportImportStatus } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DataTableHeader } from 'vuetify';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { adminPanelApi } from '@/services/clients';
import { adminUserFullName, adminUserSettingsRoute } from '../model/admin-user';

const { t } = useI18n();
const router = useRouter();
const imports = shallowRef<IssuesImportImportStatus[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const controller = new AbortController();

const headers = computed<DataTableHeader<IssuesImportImportStatus>[]>(() => [
  {
    key: 'name',
    title: t('adminPanel.users.name'),
    value: ({ actor_details }) => actor_details ? adminUserFullName(actor_details) : '',
  },
  { key: 'username', title: t('adminPanel.users.username'), value: 'actor_details.username' },
  { key: 'email', title: t('common.fields.email'), value: 'actor_details.email' },
  { key: 'project_key', title: t('common.fields.name') },
  {
    key: 'progress',
    title: t('adminPanel.activeImports.progress'),
    value: ({ progress }) => typeof progress === 'number' ? `${progress} %` : '',
  },
]);

function rowProps({ item }: { item: IssuesImportImportStatus }) {
  const { actor_id } = item;
  if (!actor_id) return {};
  return {
    class: 'cursor-pointer',
    onClick: () => {
      if (!window.getSelection()?.toString()) void router.push(adminUserSettingsRoute(actor_id));
    },
  };
}

async function loadImports() {
  const { signal } = controller;
  loading.value = true;
  loadFailed.value = false;
  try {
    const { data } = await adminPanelApi.getRunningImportList({ signal });
    if (!signal.aborted) imports.value = data ?? [];
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

onMounted(loadImports);
onScopeDispose(() => controller.abort());
</script>

<style scoped>
.active-imports-table {
  --v-table-row-height: 48px;
  --v-table-header-height: 48px;
  font-size: 0.8125rem;
}

.active-imports-table :deep(.v-data-table__td),
.active-imports-table :deep(.v-data-table__th) {
  white-space: nowrap;
}

.active-imports-table :deep(.v-data-table__th) {
  font-size: 0.75rem;
  font-weight: 600;
}

.active-imports-table :deep(.v-data-table__tr.cursor-pointer:hover) {
  background-color: rgba(var(--v-theme-on-background), var(--v-hover-opacity));
}
</style>
