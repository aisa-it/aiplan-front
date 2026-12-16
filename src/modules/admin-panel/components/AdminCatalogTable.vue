<template>
  <section class="min-w-0 pb-4">
    <header v-if="title || !hideSearch" class="flex items-center gap-3 p-3 max-[400px]:flex-col max-[400px]:items-start">
      <component :is="sectionHeading ? 'h2' : 'h1'" v-if="title" class="shrink-0 text-lg font-semibold">
        {{ title }}
      </component>
      <v-text-field
        v-if="!hideSearch"
        v-model="search"
        :aria-label="t('common.actions.search')"
        :placeholder="t('common.actions.search')"
        class="min-w-0 max-w-[360px] flex-1 max-[400px]:w-full"
        density="compact"
        hide-details
        single-line
      >
        <template #prepend-inner><SearchIcon :width="20" :height="20" /></template>
      </v-text-field>
    </header>

    <v-data-table-server
      :headers="headers"
      :items="rows"
      :items-length="total"
      :items-per-page="pageSize"
      :page="page"
      :sort-by="sortBy"
      :loading="loading"
      :expanded="expanded"
      :row-props="rowProps"
      :hide-default-header="hideHeader"
      item-value="id"
      :hover="Boolean(openRow)"
      class="admin-catalog-table bg-background"
      @update:sort-by="changeSort"
      v-on="openRow ? { 'click:row': onRowClick } : {}"
    >
      <template #item.avatar="{ item }"><slot name="avatar" :row="item" /></template>
      <template #item.name="{ item }">
        <component
          :is="openRow ? 'button' : 'span'"
          :type="openRow ? 'button' : undefined"
          :class="{ 'cursor-pointer text-left hover:underline focus-visible:underline': openRow }"
          @click.stop="onNameClick($event, item)"
        >
          <AdminCatalogName :name="item.name" :highlighted="item.name_highlighted" />
        </component>
      </template>
      <template #item.created_at="{ item }">{{ formatTimestamp(item.created_at) }}</template>
      <template #item.updated_at="{ item }">{{ formatTimestamp(item.updated_at) }}</template>
      <template #item.settings="{ item }"><slot name="actions" :row="item" /></template>
      <template v-for="cell in getCellSlots()" #[cell.name]="{ item }" :key="cell.name">
        <slot :name="cell.slot" :row="item" />
      </template>
      <template v-if="$slots.expanded" #expanded-row="{ columns, item }">
        <tr>
          <td :colspan="columns.length" class="whitespace-normal!">
            <slot name="expanded" :row="item" />
          </td>
        </tr>
      </template>

      <template #loading>
        <div class="flex justify-center p-8" role="status" :aria-label="t('common.states.loading')">
          <DefaultLoader />
        </div>
      </template>
      <template #no-data>
        <slot v-if="!loadFailed && $slots.empty" name="empty" />
        <div v-else class="flex min-h-[50vh] flex-col items-center justify-center gap-2 p-4">
          <template v-if="loadFailed">
            <p role="alert">{{ t('adminPanel.catalog.loadError') }}</p>
            <v-btn variant="text" color="primary" @click="reload">{{ t('adminPanel.catalog.retry') }}</v-btn>
          </template>
          <template v-else>
            <slot name="empty-icon"><DocumentIcon :width="56" :height="56" aria-hidden="true" /></slot>
            <p class="text-lg">{{ emptyText }}</p>
          </template>
        </div>
      </template>
      <template #bottom>
        <PaginationDefault
          v-if="total > 0 && !loadFailed"
          v-model:selected-page="page"
          v-model:rows-per-page="pageSize"
          :rows-number="total"
          class="px-3 pb-2"
        />
      </template>
    </v-data-table-server>
  </section>
</template>

<script setup lang="ts" generic="Row extends AdminCatalogRow">
import { watchDebounced } from '@vueuse/core';
import dayjs from 'dayjs';
import { ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableHeader } from 'vuetify';
import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import { formatDateTime } from '@/utils/time';
import type { AdminCatalogQuery, AdminCatalogRow } from '../model/admin-catalog';
import AdminCatalogName from './AdminCatalogName.vue';

type SortItem = { key: string; order?: boolean | 'asc' | 'desc' };

const props = defineProps<{
  title?: string;
  emptyText: string;
  headers: DataTableHeader<Row>[];
  load: (query: AdminCatalogQuery, signal: AbortSignal) => Promise<{ result?: Row[]; count?: number }>;
  openRow?: (row: Row) => void;
  dateOnly?: boolean;
  sectionHeading?: boolean;
  hideSearch?: boolean;
  hideHeader?: boolean;
  selectedRow?: string;
  expanded?: string[];
  refreshVersion?: number;
}>();
const slots = defineSlots<{
  avatar?: (props: { row: Row }) => unknown;
  actions?: (props: { row: Row }) => unknown;
  empty?: () => unknown;
  'empty-icon'?: () => unknown;
  expanded?: (props: { row: Row }) => unknown;
  [cell: `cell-${string}`]: ((props: { row: Row }) => unknown) | undefined;
}>();

function getCellSlots() {
  return Object.keys(slots)
    .filter((name): name is `cell-${string}` => name.startsWith('cell-'))
    .map((slot) => ({ slot, name: `item.${slot.slice('cell-'.length)}` }));
}

const { t } = useI18n();
const search = ref('');
const query = ref('');
const page = ref(1);
const pageSize = ref(10);
const sortBy = ref<SortItem[]>([]);
const rows = shallowRef<Row[]>([]);
const total = ref(0);
const loading = ref(false);
const loadFailed = ref(false);
const revision = ref(0);

watchDebounced(search, (value) => {
  query.value = value.trim();
  page.value = 1;
}, { debounce: 700 });

watch([query, page, pageSize, sortBy, revision, () => props.refreshVersion], async ([searchQuery, currentPage, limit, sorting], _, onCleanup) => {
  const controller = new AbortController();
  const { signal } = controller;
  onCleanup(() => controller.abort());

  const sort = sorting[0];
  const offset = (currentPage - 1) * limit;
  loading.value = true;
  loadFailed.value = false;
  rows.value = [];
  try {
    const data = await props.load({
      offset,
      limit,
      search_query: searchQuery || undefined,
      order_by: sort?.key,
      desc: sort && sort.order === 'desc',
    }, signal);
    if (signal.aborted) return;

    const result = data.result ?? [];
    total.value = data.count ?? offset + result.length;
    const lastPage = Math.max(1, Math.ceil(total.value / limit));
    if (currentPage > lastPage) page.value = lastPage;
    else rows.value = result;
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}, { immediate: true });

function changeSort(value: SortItem[]) {
  sortBy.value = value;
  page.value = 1;
}

function formatTimestamp(value?: string) {
  return value ? (props.dateOnly ? dayjs(value).format('DD.MM.YYYY') : formatDateTime(value)) : '';
}

function onNameClick(event: MouseEvent, row: Row) {
  if (event.detail === 0 || !window.getSelection()?.toString()) props.openRow?.(row);
}

function onRowClick(event: MouseEvent, { item }: { item: Row }) {
  if (props.openRow) onNameClick(event, item);
}

function rowProps({ item }: { item: Row }) {
  return props.selectedRow && item.id === props.selectedRow ? { class: 'admin-catalog-selected' } : {};
}

function reload() {
  revision.value++;
}

defineExpose({ reload });
</script>

<style scoped>
.admin-catalog-table {
  --v-table-row-height: 56px;
  font-size: 0.8125rem;
}

.admin-catalog-table :deep(.v-data-table__td),
.admin-catalog-table :deep(.v-data-table__th) {
  white-space: nowrap;
}

.admin-catalog-table :deep(.v-data-table__th) {
  font-size: 0.75rem;
  font-weight: 600;
}

.admin-catalog-table :deep(.v-data-table__tr--clickable) {
  cursor: pointer;
}

.admin-catalog-table :deep(.admin-catalog-selected) {
  background-color: rgb(var(--v-theme-border));
}
</style>
