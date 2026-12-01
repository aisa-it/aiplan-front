<template>
  <div class="flex h-full min-h-0 min-w-0 flex-col gap-2">
    <div class="flex shrink-0 items-center gap-2">
      <slot name="prepend" />
      <v-text-field
        v-model="text"
        :label="t('searchIssues.search')"
        variant="underlined"
        density="compact"
        hide-details
        class="min-w-0"
      />
      <SearchExportButton v-if="allowExport" :run="download" />
      <v-btn icon variant="text" color="icon" density="compact" :aria-label="t('searchIssues.refresh')" @click="load">
        <RefreshIcon />
        <v-tooltip activator="parent">{{ t('searchIssues.refresh') }}</v-tooltip>
      </v-btn>
      <v-menu :close-on-content-click="false" location="bottom end">
        <template #activator="{ props: activator }">
          <v-btn v-bind="activator" icon variant="text" color="icon" density="compact" :aria-label="t('searchIssues.display')">
            <Filterv2Icon />
            <v-tooltip activator="parent">{{ t('searchIssues.display') }}</v-tooltip>
          </v-btn>
        </template>
        <v-card width="320" max-width="90vw" class="flex flex-col gap-3 p-3">
          <IssueColumnPicker :options="columnOptions" :selected="columns" :drag-icon="quasarIcons.dragIndicator" :menu-icon="quasarIcons.arrowDropDown" @change="updateColumns" />
          <v-select
            :model-value="query.groupBy ?? 'none'"
            :items="groupOptions"
            :menu-icon="quasarIcons.arrowDropDown"
            :label="t('issues.filters.grouping')"
            density="compact"
            hide-details
            @update:model-value="(value) => setGroup(SEARCH_GROUPS.find((group) => group === value))"
          />
        </v-card>
      </v-menu>
      <slot name="append" />
    </div>

    <p v-if="showScopeHint" class="mx-2 text-xs text-medium-emphasis">{{ t('searchIssues.scopeHint') }}</p>
    <template v-if="query.groupBy">
      <div v-if="loading || failed || !headers.length" class="flex flex-1 items-center justify-center">
        <DefaultLoader v-if="loading" />
        <v-btn v-else-if="failed" variant="text" color="primary" @click="load">{{ t('issues.groups.retry') }}</v-btn>
        <span v-else class="text-xl">{{ emptyText }}</span>
      </div>
      <GroupedIssueTables
        v-else
        :groups="headers"
        :estimate-body-height="(group) => 80 + group.items.length * 52"
        @toggle="(group) => { hidden[group.key] = group.expanded }"
      >
        <template #toggle-icon="{ expanded }">
          <v-icon :icon="expanded ? quasarIcons.expandLess : quasarIcons.keyboardArrowDown" size="20" />
        </template>
        <template #default="{ group }">
          <div
            v-if="groupsByKey[group.key]"
            :class="{ 'border-s-4': query.groupBy === 'labels' && group.color }"
            :style="{ borderColor: group.color }"
          >
            <v-btn
              v-if="groupsByKey[group.key]!.failed"
              variant="text"
              color="primary"
              @click="loadGroup(groupsByKey[group.key]!, groupsByKey[group.key]!)"
            >{{ t('issues.groups.retry') }}</v-btn>
            <SearchResultsTable
              v-model:selected="selected"
              :columns="columns"
              :resize="resize"
              :rows="group.items"
              :total="group.total"
              :loading="group.loading"
              :pagination="groupsByKey[group.key]!"
              :sort="groupsByKey[group.key]!.sort"
              :page-sizes="pageSizes"
              grouped
              @page="loadGroup(groupsByKey[group.key]!, $event)"
              @sort="loadGroup(groupsByKey[group.key]!, { page: 1, rowsPerPage: groupsByKey[group.key]!.rowsPerPage }, $event)"
            />
          </div>
        </template>
      </GroupedIssueTables>
    </template>
    <SearchResultsTable
      v-else
      v-model:selected="selected"
      :columns="columns"
      :resize="resize"
      :rows="failed ? [] : rows"
      :total="failed ? 0 : total"
      :loading="loading"
      :pagination="query"
      :sort="query"
      :page-sizes="pageSizes"
      @page="setPage"
      @sort="setSort"
    >
      <template #empty>
        <v-btn v-if="failed" variant="text" color="primary" @click="load">{{ t('issues.groups.retry') }}</v-btn>
        <span v-else class="text-xl">{{ emptyText }}</span>
      </template>
      <template #footer>
        <p v-if="!loading && !failed" class="mb-1 text-right text-sm max-sm:text-center">
          {{ t('searchIssues.total', { count: total }) }}
        </p>
      </template>
    </SearchResultsTable>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import RefreshIcon from '@/components/icons/RefreshIcon.vue';
import Filterv2Icon from '@/components/icons/Filterv2Icon.vue';
import { quasarIcons } from '../icons/quasar-icons';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import IssueColumnPicker from '@/modules/issues/components/IssueColumnPicker.vue';
import GroupedIssueTables from '@/modules/issues/components/grouped/GroupedIssueTables.vue';
import { useIssueColumnResize } from '@/modules/issues/composables/useIssueColumnResize';
import { useIssueGroupHeaders } from '@/modules/issues/composables/useIssueGroupHeaders';
import { toast } from '@/modules/toast';
import { exportIssues } from '../api/search.service';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import { useBasicIssueSearch } from '../composables/useBasicIssueSearch';
import { SEARCH_COLUMNS, SEARCH_GROUPS, SEARCH_SELECTION_COLUMNS, type SearchColumn, type SearchScope } from '../model/search.types';
import SearchExportButton from './SearchExportButton.vue';
import SearchResultsTable from './SearchResultsTable.vue';

const props = withDefaults(defineProps<{
  scope?: SearchScope;
  filter?: SearchIssueFilters;
  enabled?: boolean;
  allowExport?: boolean;
  columnResize?: ReturnType<typeof useIssueColumnResize>;
}>(), { enabled: true });

const selected = defineModel<DtoIssueWithCount[]>('selected');
const configuredColumns = defineModel<SearchColumn[]>('columns');
const defaultColumns = ref<SearchColumn[]>([
  ...(selected.value === undefined ? SEARCH_COLUMNS : SEARCH_SELECTION_COLUMNS),
]);
const columns = computed({
  get: () => configuredColumns.value ?? defaultColumns.value,
  set: (value) => {
    defaultColumns.value = value;
    configuredColumns.value = value;
  },
});
const { t } = useI18n();
const { height } = useDisplay();
const pageSizes = computed(() => height.value > 720 ? [10, 25, 50] : [5, 10, 25, 50]);
const resize = props.columnResize ?? useIssueColumnResize(() => props.scope?.workspaceId ? 'search-picker' : 'search');
const {
  text, query, rows, groups, total, loading, failed, showScopeHint, filters, load, loadGroup,
  setPage, setSort, setGroup,
} = useBasicIssueSearch(() => props.scope, () => props.filter, () => props.enabled, () => pageSizes.value[0] ?? 10);

const hidden = reactive<Record<string, boolean>>({});
const headers = useIssueGroupHeaders(
  groups, () => query.value.groupBy ?? 'project', () => ({ group_tables_hide: hidden }),
  () => undefined, ref({}), () => false,
);
const groupsByKey = computed(() => Object.fromEntries(groups.value.map((group) => [group.key, group])));
const emptyText = computed(() => t(props.scope?.workspaceId ? 'searchIssues.emptyWorkspace' : 'issues.groups.empty'));
const columnOptions = computed(() => SEARCH_COLUMNS.map((key) => ({ key, title: t('issues.columns.' + key) })));
const groupOptions = computed(() => [
  { title: t('issues.filters.noGrouping'), value: 'none' as const },
  ...SEARCH_GROUPS.map((value) => ({
    value,
    title: t(value === 'watchers' ? 'issues.groups.watcher' : 'issues.columns.' + value),
  })),
]);
const updateColumns = (value: readonly string[]) => {
  columns.value = value.filter((key): key is SearchColumn => SEARCH_COLUMNS.some((column) => column === key));
};

const download = async (includeProperties: boolean) => {
  try {
    await exportIssues(filters(), query.value, includeProperties);
    toast.success(t('searchIssues.downloaded'));
    return true;
  } catch {
    toast.error(t('searchIssues.downloadFailed'));
    return false;
  }
};
</script>
