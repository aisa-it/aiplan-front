<template>
  <v-autocomplete
    v-model:menu="menu" v-model:search="search" :model-value="value" :items="options"
    item-title="value" item-value="id" :aria-label="label" :disabled="disabled"
    :loading="isLoading" :placeholder="t('common.actions.search')" :no-data-text="t('issues.property.noRows')"
    variant="underlined" density="compact" clearable no-filter hide-details
    @update:model-value="select"
  >
    <template #selection="{ item }"><span class="truncate" :title="item.value">{{ item.value }}</span></template>
    <template #menu-footer>
      <v-btn v-if="loadFailed" type="button" block variant="text" color="primary" @mousedown.prevent @click="retry">
        {{ t('issues.create.retry') }}
      </v-btn>
      <v-btn v-else-if="hasMore" type="button" block variant="text" color="primary" :loading="isLoading"
        @mousedown.prevent @click="loadMore">
        {{ t('issues.create.loadMore') }}
      </v-btn>
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import { issueCustomProperties } from '../../api/issue-custom-properties.service';
import type { IssueTarget } from '../../api/issue-service';

const props = defineProps<{
  target: IssueTarget;
  templateId: string;
  revision: number;
  value: string | null;
  valueLabel?: string | null;
  label?: string;
  disabled?: boolean;
}>();
const emit = defineEmits<{ select: [value: string | null, label?: string] }>();
const { t } = useI18n();
const pageSize = 50;
const load = computed(() => {
  const { target, templateId } = props;
  // Regenerate the search loader when the parent invalidates its allowed rows.
  void props.revision;
  return async (query: string, offset: number, signal: AbortSignal) => {
    const result = await issueCustomProperties.available(target, templateId, signal, {
      offset, limit: pageSize, search_query: query || undefined,
    });
    const items = result.rows?.result ?? [];
    const next = offset + items.length;
    return { items, nextOffset: items.length && next < (result.rows?.count ?? 0) ? next : undefined };
  };
});

const { menu, search, items, isLoading, hasMore, loadMore, loadFailed, retry } = usePagedOptionSearch(load);
const options = computed(() => {
  if (!props.value || items.value.some(({ id }) => id === props.value)) return items.value;
  return [{ id: props.value, value: props.valueLabel || props.value }, ...items.value];
});

function select(id: string | null) {
  emit('select', id ?? null, options.value.find((row) => row.id === id)?.value);
}
</script>
