<template>
  <v-dialog
    :model-value="true"
    :width="dialogWidth"
    :max-width="dialogWidth"
    height="90dvh"
    max-height="90dvh"
    :aria-label="t('searchIssues.search')" @update:model-value="(open) => { if (!open) emit('close') }"
  >
    <v-card rounded="xl" class="issue-search-dialog flex! flex-row!">
      <aside
        v-show="sidebar"
        :id="sidebarId"
        class="issue-search-dialog__sidebar flex min-h-0 flex-col border-e border-border p-2"
        :class="{ 'issue-search-dialog__sidebar--narrow': narrow }"
      >
        <v-btn v-if="narrow" icon variant="text" color="icon" density="compact" class="self-end" :aria-label="t('searchIssues.close')" @click="sidebar = false">
          <CloseIcon />
        </v-btn>
        <SearchFilterList
          v-show="!aqlMode"
          :workspace-id="workspaceId"
          :linked-filter="linkedFilter"
          class="min-h-0 flex-1"
          @change="(filter) => { appliedFilter = filter; if (narrow) sidebar = false }"
          @linked-opened="linkedFilter = undefined"
        />
        <template v-if="aqlMode">
          <SearchFilterList
            aql
            :query="aqlText"
            class="mb-2 max-h-1/2 shrink-0"
            @select-aql="selectAql"
          />
          <AqlHistoryList @select="selectAql" />
        </template>
      </aside>

      <section class="min-h-0 min-w-0 flex-1 py-3 ps-2 pe-3 sm:pt-5">
        <BasicIssueSearch
          v-show="!aqlMode"
          v-model:columns="columns"
          :scope="scope"
          :column-resize="resize"
          :filter="appliedFilter"
          :enabled="!aqlMode && !entry?.kind"
          allow-export
        >
          <template #prepend>
            <SearchModeControls :sidebar="sidebar" :aql="false" :sidebar-id="sidebarId"
              @sidebar="sidebar = !sidebar" @mode="toggleMode" />
          </template>
        </BasicIssueSearch>
        <AqlIssueSearch
          v-if="aqlMounted"
          v-show="aqlMode"
          v-model:columns="columns"
          :controller="aql"
          :resize="resize"
          :page-sizes="pageSizes"
          :active="aqlMode"
        >
          <template #prepend>
            <SearchModeControls :sidebar="sidebar" :aql="true" :sidebar-id="sidebarId"
              @sidebar="sidebar = !sidebar" @mode="toggleMode" />
          </template>
        </AqlIssueSearch>
      </section>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, useId, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import { useIssueColumnResize } from '@/modules/issues/composables/useIssueColumnResize';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import { getSearchFilter } from '../api/search-filters.service';
import { hasSearchConditions, SEARCH_COLUMNS, type SearchColumn, type SearchFilter } from '../model/search.types';
import { setAqlInAddress } from '../model/search-links';
import type { SearchEntry } from '../model/search-entry';
import { useAqlIssueSearch } from '../aql/composables/useAqlIssueSearch';
import { quoteAqlValue } from '../aql/utils/suggest';
import AqlHistoryList from '../aql/components/AqlHistoryList.vue';
import AqlIssueSearch from '../aql/components/AqlIssueSearch.vue';
import BasicIssueSearch from './BasicIssueSearch.vue';
import SearchFilterList from './SearchFilterList.vue';
import SearchModeControls from './SearchModeControls.vue';

const props = defineProps<{ workspaceSlug?: string; workspaceId?: string; entry?: SearchEntry }>();
const emit = defineEmits<{ close: []; entryConsumed: [] }>();
const { t } = useI18n();
const { width, height } = useDisplay();
const narrow = computed(() => width.value <= 520);
const dialogWidth = computed(() => width.value <= 1280 ? '100vw' : 'calc(100vw - 10dvh)');
const sidebar = ref(!narrow.value);
const sidebarId = useId();
const columns = ref<SearchColumn[]>([...SEARCH_COLUMNS]);
const resize = useIssueColumnResize(() => 'search');
const appliedFilter = ref<SearchIssueFilters>();
const scope = computed(() => ({ workspaceSlug: props.workspaceSlug }));
const pageSizes = computed(() => height.value > 720 ? [10, 25, 50] : [5, 10, 25, 50]);
const aqlMode = ref(false);
const aqlMounted = ref(false);
const aql = useAqlIssueSearch(pageSizes.value[0] ?? 10);
const { text: aqlText, executed } = aql;
const linkedFilter = ref<SearchFilter>();
let linkedRequest: AbortController | undefined;

const enterAql = () => {
  aqlMounted.value = true;
  aqlMode.value = true;
};
const runDefaultQuery = () => {
  if (!props.workspaceSlug) return;
  aql.setText('workspace = ' + quoteAqlValue(props.workspaceSlug));
  void aql.run(false);
};
const toggleMode = () => {
  if (aqlMode.value) {
    aqlMode.value = false;
    setAqlInAddress();
  } else {
    enterAql();
    if (!aqlText.value.trim()) runDefaultQuery();
    else if (executed.value !== null) setAqlInAddress(executed.value);
  }
};

const selectAql = (query: string) => {
  enterAql();
  aql.select(query);
  if (narrow.value) sidebar.value = false;
};
watch(executed, (query) => {
  if (aqlMode.value && query !== null) setAqlInAddress(query);
});
watch(narrow, (value) => { sidebar.value = !value });

watch(() => props.entry, async (entry) => {
  linkedRequest?.abort();
  if (!entry) return;
  if (entry.kind === 'aql') {
    selectAql(entry.query);
    if (!entry.query.trim()) runDefaultQuery();
    emit('entryConsumed');
    return;
  }
  const controller = new AbortController();
  linkedRequest = controller;
  try {
    const filter = await getSearchFilter(entry.id, controller.signal);
    if (controller.signal.aborted) return;
    if (!hasSearchConditions(filter.filter) && filter.aql?.trim()) selectAql(filter.aql);
    else {
      if (aqlMode.value) toggleMode();
      linkedFilter.value = filter;
    }
  } catch {
    // The filter client reports server errors.
  } finally {
    if (!controller.signal.aborted) emit('entryConsumed');
  }
}, { immediate: true });
onScopeDispose(() => linkedRequest?.abort());
</script>

<style scoped>
.issue-search-dialog { height: 100%; overflow: hidden; }
.issue-search-dialog__sidebar { width: 300px; flex-shrink: 0; }
@media (max-width: 1280px) {
  .issue-search-dialog__sidebar { width: 200px; }
}
.issue-search-dialog__sidebar--narrow {
  position: absolute;
  z-index: 3;
  inset: 0 auto 0 0;
  width: min(280px, 85vw);
  background: rgb(var(--v-theme-background));
  box-shadow: 4px 0 10px rgba(0, 0, 0, 0.15);
}
</style>
