<template>
  <div class="search-results flex min-h-0 min-w-0 flex-col" :class="{ 'flex-1': !grouped }">
    <div
      ref="tableRoot"
      :class="{ 'min-h-0 overflow-y-auto': !grouped, 'flex-1': !grouped && (loading || !rows.length) }"
    >
      <v-defaults-provider :defaults="{ VCheckboxBtn: searchCheckboxIcons }">
        <v-data-table-server
          v-show="rows.length && !loading"
          :headers="headers"
          :items="rows"
          :items-length="total"
          :items-per-page="pagination.rowsPerPage"
          :page="pagination.page"
          :sort-by="sortBy"
          :sort-asc-icon="quasarIcons.arrowUpward"
          :sort-desc-icon="quasarIcons.arrowDownward"
          :show-select="selected !== undefined"
          :model-value="pageSelection"
          select-strategy="page"
          item-value="id"
          :item-selectable="(row) => Boolean(row.id)"
          density="compact"
          hide-default-footer
          hide-no-data
          hover
          class="search-results__table"
          @update:model-value="updateSelection"
          @update:sort-by="updateSort"
          @click:row="openRow"
        >
          <template #item.sequence_id="{ item }">
            <a
              v-if="issueSearchLink(item)"
              :href="issueSearchLink(item)"
              target="_blank"
              rel="noopener noreferrer"
              class="whitespace-nowrap text-inherit no-underline"
              @click.stop
            >{{ item.project_detail?.identifier }} - {{ item.sequence_id }}</a>
            <span v-else>{{ item.project_detail?.identifier }} - {{ item.sequence_id }}</span>
          </template>
          <template #item.name="{ item }">
            <div class="flex min-w-0 items-center gap-4 py-1">
              <div class="min-w-0 flex-1">
                <div class="truncate">
                  <SearchHighlightedText v-if="item.name_highlighted" :text="item.name_highlighted" />
                  <span v-else>{{ item.name }}</span>
                  <v-tooltip activator="parent" location="top" max-width="480">
                    <SearchHighlightedText v-if="item.name_highlighted" :text="item.name_highlighted" />
                    <span v-else>{{ item.name }}</span>
                  </v-tooltip>
                </div>
                <div
                  v-if="item.desc_highlighted && boldMatch.test(item.desc_highlighted)"
                  class="search-results__snippet"
                >
                  <SearchHighlightedText :text="item.desc_highlighted" :limit="110" />
                  <v-tooltip activator="parent" location="top" max-width="480">
                    <SearchHighlightedText :text="item.desc_highlighted" />
                  </v-tooltip>
                </div>
              </div>
              <a
                v-if="issueSearchLink(item, true) && item.parent_detail?.sequence_id"
                :href="issueSearchLink(item, true)"
                target="_blank"
                rel="noopener noreferrer"
                class="shrink-0 no-underline"
                @click.stop
              >
                <ParentIssueChip :issue="item" compact />
              </a>
            </div>
          </template>
          <template #item.priority="{ item }">
            <span v-if="item.priority && item.priority !== 'null'" class="flex items-center gap-1">
              <PrioritySingleIcon :type="item.priority" />
              {{ t('issues.create.priorities.' + item.priority) }}
            </span>
            <span v-else>{{ item.priority === 'null' ? t('issues.filters.noGrouping') : t('searchIssues.notSelected') }}</span>
          </template>
          <template #item.state="{ item }">
            <span v-if="item.state_detail" class="flex min-w-0 items-center gap-2">
              <span class="size-3 shrink-0 rounded-full" :style="{ backgroundColor: item.state_detail.color }" />
              <span class="truncate" :title="item.state_detail.name">{{ item.state_detail.name }}</span>
            </span>
          </template>
          <template #item.target_date="{ item }"><DateColumn :date="item.target_date" /></template>
          <template #item.created_at="{ item }"><DateColumn :date="item.created_at" /></template>
          <template #item.updated_at="{ item }"><DateColumn :date="item.updated_at" /></template>
          <template #item.author="{ item }"><AuthorColumn :user="item.author_detail" /></template>
          <template #item.assignees="{ item }"><AssigneesColumn :users="item.assignee_details" /></template>
          <template #item.watchers="{ item }"><AssigneesColumn :users="item.watcher_details" /></template>
          <template #item.labels="{ item }"><LabelsColumn :labels="item.label_details" /></template>
          <template
            v-for="header in resizable"
            :key="header.key"
            #[`header.${header.key}`]="{ column, getSortIcon }"
          >
            <div class="v-data-table-header__content min-w-0">
              <span class="truncate">{{ column.title }}</span>
              <v-icon class="v-data-table-header__sort-icon" :icon="getSortIcon(column)" />
            </div>
            <IssueColumnResizer @start="resize.startResize($event, header.key)" @reset="resize.resetWidth(header.key)" />
          </template>
        </v-data-table-server>
      </v-defaults-provider>
      <div v-if="!rows.length || loading" class="flex min-h-32 items-center justify-center" :class="{ 'h-full': !grouped }">
        <DefaultLoader v-if="loading" />
        <slot v-else name="empty">{{ t('issues.groups.empty') }}</slot>
      </div>
    </div>
    <div class="shrink-0" :class="{ 'sticky bottom-0 z-10 bg-[rgb(var(--v-theme-background))]': grouped }">
      <div v-show="hasOverflow" ref="scrollbar" class="h-2 overflow-x-auto overflow-y-hidden" @scroll="syncViewport">
        <div :style="{ width: contentWidth + 'px', height: '1px' }" />
      </div>
      <v-defaults-provider v-if="!hidePagination" :defaults="paginationDefaults">
        <PaginationDefault
          :selected-page="pagination.page"
          :rows-per-page="pagination.rowsPerPage"
          :rows-per-page-options="pageSizes"
          :rows-number="total"
          @request="emit('page', { page: $event.page, rowsPerPage: $event.rowsPerPage ?? pagination.rowsPerPage })"
        />
      </v-defaults-provider>
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import PrioritySingleIcon from '@/components/icons/PrioritySingleIcon.vue';
import ParentIssueChip from '@/modules/issues/components/ParentIssueChip.vue';
import AssigneesColumn from '@/modules/issues/components/issue-table/AssigneesColumn.vue';
import AuthorColumn from '@/modules/issues/components/issue-table/AuthorColumn.vue';
import DateColumn from '@/modules/issues/components/issue-table/DateColumn.vue';
import LabelsColumn from '@/modules/issues/components/issue-table/LabelsColumn.vue';
import IssueColumnResizer from '@/modules/issues/components/issue-table/IssueColumnResizer.vue';
import { isResizableIssueColumn, type useIssueColumnResize } from '@/modules/issues/composables/useIssueColumnResize';
import { useSyncedHorizontalScroll } from '@/modules/issues/composables/useSyncedHorizontalScroll';
import { ISSUE_TABLE_COLUMNS } from '@/modules/issues/constants/issue-table-columns';
import { SEARCH_COLUMNS, selectedOnPage, withSearchIdColumn, type SearchColumn, type SearchPage, type SearchSort } from '../model/search.types';
import { quasarIcons, searchCheckboxIcons } from '../icons/quasar-icons';
import { issueSearchLink } from '../model/search-links';
import SearchHighlightedText from './SearchHighlightedText.vue';

const props = defineProps<{
  rows: DtoIssueWithCount[];
  total: number;
  pagination: SearchPage;
  sort: SearchSort;
  columns: SearchColumn[];
  pageSizes: readonly number[];
  resize: ReturnType<typeof useIssueColumnResize>;
  loading?: boolean;
  grouped?: boolean;
  hidePagination?: boolean;
}>();
const emit = defineEmits<{ page: [SearchPage]; sort: [SearchSort] }>();
const selected = defineModel<DtoIssueWithCount[]>('selected');
const { t } = useI18n();
const paginationDefaults = {
  VPagination: {
    color: 'icon',
    activeColor: 'primary',
    prevIcon: quasarIcons.keyboardArrowLeft,
    nextIcon: quasarIcons.keyboardArrowRight,
  },
  VSelect: { menuIcon: quasarIcons.arrowDropDown },
};
const tableRoot = ref<HTMLElement | null>(null);
const scrollbar = ref<HTMLElement | null>(null);
const { hasOverflow, contentWidth, syncViewport } = useSyncedHorizontalScroll(tableRoot, scrollbar);

const boldMatch = /(?:<b>|&lt;b&gt;)/i;
const searchWidths: Partial<Record<SearchColumn, number>> = { name: 250, sequence_id: 96, labels: 200, priority: 130, state: 155, target_date: 155, created_at: 150, updated_at: 155, assignees: 125, watchers: 125 };
const headers = computed(() => withSearchIdColumn(props.columns).map((key) => {
  const base = ISSUE_TABLE_COLUMNS[key];
  const width = props.resize.widthFor(key) ?? searchWidths[key] ?? base.width;
  return {
    ...base,
    key,
    sortable: true,
    title: t('issues.columns.' + key),
    width,
    minWidth: width,
    maxWidth: width,
    headerProps: { class: isResizableIssueColumn(key) ? 'search-resizable-header' : undefined, 'data-column': key },
  };
}));
const resizable = computed(() => headers.value.filter(({ key }) => isResizableIssueColumn(key)));
const sortBy = computed(() => props.sort.column
  ? [{ key: props.sort.column, order: props.sort.descending ? 'desc' as const : 'asc' as const }]
  : []);

const pageSelection = computed(() => {
  const ids = new Set(selected.value?.map(({ id }) => id));
  return props.rows.flatMap(({ id }) => id && ids.has(id) ? [id] : []);
});
const updateSelection = (ids: string[]) => {
  if (selected.value !== undefined) selected.value = selectedOnPage(selected.value, props.rows, ids);
};

const updateSort = (value: readonly { key: string; order?: boolean | 'asc' | 'desc' }[]) => {
  const sort = value[0];
  const column = SEARCH_COLUMNS.find((key) => key === sort?.key);
  emit('sort', { column, descending: sort?.order !== 'asc' });
};

const openRow = (_event: PointerEvent, { item }: { item: DtoIssueWithCount }) => {
  const link = issueSearchLink(item);
  if (link) window.open(link, '_blank', 'noopener,noreferrer');
};
</script>

<style scoped>
.search-results__table :deep(.v-table__wrapper) { overflow-x: auto; scrollbar-width: none; }
.search-results__table :deep(table) { table-layout: fixed; }
.search-results__table :deep(thead th) { white-space: nowrap; font-size: 12px; height: 48px; }
.search-results__table :deep(tbody td) { height: 48px; }
.search-results__table :deep(tr) { cursor: pointer; }
.search-results__table :deep(.search-resizable-header) { position: relative; }
.search-results__snippet {
  font-size: 12px;
  line-height: 1.05rem;
  color: rgba(var(--v-theme-on-background), 0.72);
}
.search-results__snippet :deep(b) { color: rgb(var(--v-theme-on-background)); }
</style>
