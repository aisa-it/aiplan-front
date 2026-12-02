<template>
  <div class="flex h-full min-h-0 min-w-0 flex-col gap-2">
    <div class="flex shrink-0 items-start gap-2">
      <slot name="prepend" />
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <div class="flex min-w-0 items-start gap-2 max-sm:flex-wrap">
          <AqlEditor
            ref="editor"
            class="min-w-0 flex-1 max-sm:basis-full"
            :model-value="text"
            :error="error"
            @update:model-value="setText"
            @submit="submit"
          />
          <v-btn color="primary" height="40" class="px-3!" :disabled="!text.trim()" :loading="loading" @click="submit">{{ t('searchIssues.search') }}</v-btn>
          <v-btn icon variant="text" color="icon" width="40" height="40" :aria-label="t('searchIssues.refresh')" :disabled="!executed || loading" @click="setPage(pagination)">
            <RefreshIcon />
            <v-tooltip activator="parent">{{ t('searchIssues.refresh') }}</v-tooltip>
          </v-btn>
          <AqlHelpPopup />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div v-if="executed && !loading">
            <i18n-t keypath="searchIssues.aql.found" tag="span">
              <template #count><b>{{ count }}</b></template>
            </i18n-t>
            <span v-if="duration !== null" class="ms-1 text-medium-emphasis">{{ t('searchIssues.aql.timing', { time: formatDuration(duration) }) }}</span>
          </div>
          <div class="aql-actions ms-auto flex flex-wrap items-center justify-end gap-2">
            <v-btn variant="outlined" color="icon" density="compact" :disabled="!text.trim()" @click="copyAql(text)">
              <LinkIcon :width="18" :height="18" class="me-1" />
              {{ t('searchIssues.copyLink') }}
            </v-btn>
            <SearchExportButton aql :disabled="!text.trim()" :run="download" />
            <v-menu v-model="columnsOpen" :close-on-content-click="false" location="bottom end">
              <template #activator="{ props: activator }">
                <v-btn v-bind="activator" variant="outlined" color="icon" density="compact">
                  <Filterv2Icon :width="18" :height="18" class="me-1" />
                  {{ t('searchIssues.aql.columns') }}
                  <v-icon :icon="columnsOpen ? quasarIcons.expandLess : quasarIcons.expandMore" size="20" class="ms-2" />
                </v-btn>
              </template>
              <v-card width="300" max-width="85vw" class="p-3">
                <IssueColumnPicker :options="columnOptions" :selected="columns" :drag-icon="quasarIcons.dragIndicator" :menu-icon="quasarIcons.expandMore" @change="updateColumns" />
              </v-card>
            </v-menu>
          </div>
        </div>
      </div>
    </div>
    <SearchResultsTable
      :rows="rows"
      :total="count"
      :pagination="pagination"
      :sort="sort"
      :columns="columns"
      :resize="resize"
      :page-sizes="pageSizes"
      :hide-pagination="executed === null"
      :loading="loading"
      @page="setPage"
      @sort="setSort"
    >
      <template #empty>
        <p v-if="executed === null" class="text-medium-emphasis">{{ t('searchIssues.aql.idle') }}</p>
        <p v-else class="text-xl">{{ t('issues.groups.empty') }}</p>
      </template>
    </SearchResultsTable>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import RefreshIcon from '@/components/icons/RefreshIcon.vue';
import Filterv2Icon from '@/components/icons/Filterv2Icon.vue';
import { quasarIcons } from '../../icons/quasar-icons';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import IssueColumnPicker from '@/modules/issues/components/IssueColumnPicker.vue';
import type { useIssueColumnResize } from '@/modules/issues/composables/useIssueColumnResize';
import { SEARCH_OPTIONAL_COLUMNS, withSearchIdColumn, type SearchColumn } from '../../model/search.types';
import { useSearchLinks } from '../../model/search-links';
import SearchExportButton from '../../components/SearchExportButton.vue';
import SearchResultsTable from '../../components/SearchResultsTable.vue';
import type { useAqlIssueSearch } from '../composables/useAqlIssueSearch';
import AqlEditor from './AqlEditor.vue';
import AqlHelpPopup from './AqlHelpPopup.vue';

const props = defineProps<{
  controller: ReturnType<typeof useAqlIssueSearch>;
  pageSizes: readonly number[];
  active: boolean;
  resize: ReturnType<typeof useIssueColumnResize>;
}>();
const columns = defineModel<SearchColumn[]>('columns', { required: true });
const { t, locale } = useI18n();
const { copyAql } = useSearchLinks();
const editor = ref<InstanceType<typeof AqlEditor>>();
const columnsOpen = ref(false);
const {
  text, executed, rows, pagination, count, duration, loading, error, sort,
  setText, run, setPage, setSort, download,
} = props.controller;

const columnOptions = computed(() => SEARCH_OPTIONAL_COLUMNS.map((key) => ({ key, title: t('issues.columns.' + key) })));
const updateColumns = (value: readonly string[]) => {
  columns.value = withSearchIdColumn(value);
};
const submit = () => {
  if (!loading.value) void run();
};
const formatDuration = (ms: number) => ms < 1000
  ? t('searchIssues.aql.milliseconds', { value: Math.round(ms) })
  : t('searchIssues.aql.seconds', {
    value: new Intl.NumberFormat(locale.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000),
  });
watch(() => props.active, async (active) => {
  if (active) {
    await nextTick();
    editor.value?.focus();
  }
}, { immediate: true });
</script>

<style scoped>
.aql-actions :deep(.v-btn--variant-outlined) {
  height: 32px;
  padding-inline: 12px;
  border: 1px solid var(--aql-action-border, rgb(var(--v-theme-border)));
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 0.75px;
}

:global(.v-theme--dark .aql-actions) {
  --aql-action-border: #8b8b98;
}
</style>
