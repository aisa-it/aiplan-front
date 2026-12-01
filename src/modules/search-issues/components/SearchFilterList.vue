<template>
  <div class="flex min-h-0 flex-col">
    <div class="flex shrink-0 flex-col gap-2 p-2">
      <v-btn color="primary" variant="flat" min-height="34" @click="edit()">{{ t('searchIssues.createFilter') }}</v-btn>
      <v-btn v-if="!aql && active" color="primary" variant="outlined" min-height="34" @click="reset">{{ t('searchIssues.resetFilter') }}</v-btn>
    </div>
    <div v-if="filtersStore.loading && !available.length" class="grid flex-1 place-content-center">
      <DefaultLoader />
    </div>
    <div v-else-if="available.length" class="min-h-0 overflow-y-auto px-1 pb-1">
      <div v-for="filter in available" :key="filter.id" class="flex min-h-8 items-center rounded-lg hover:bg-[rgba(var(--v-theme-on-background),0.05)]">
        <button
          type="button"
          class="flex min-w-0 flex-1 items-center gap-1 py-1 ps-1 text-start"
          :aria-pressed="aql ? undefined : active?.id === filter.id"
          @click="pick(filter)"
        >
          <v-icon
            v-if="!aql"
            :icon="active?.id === filter.id ? quasarIcons.radioChecked : quasarIcons.radioUnchecked"
            :color="active?.id === filter.id ? 'primary' : 'icon'"
            size="18"
          />
          <span class="truncate text-[13px]" :title="filter.name">{{ filter.name }}</span>
        </button>
        <v-btn icon variant="text" color="icon" size="x-small" :aria-label="t('searchIssues.copyLink')" :disabled="!filter.aql?.trim()" @click="copyAql(filter.aql ?? '')">
          <LinkIcon :width="16" :height="16" />
          <v-tooltip activator="parent">{{ t('searchIssues.copyLink') }}</v-tooltip>
        </v-btn>
        <v-btn icon variant="text" color="icon" size="x-small" :aria-label="t('searchIssues.editFilter')" @click="edit(filter)">
          <EditIcon :width="16" :height="16" />
          <v-tooltip activator="parent">{{ t('searchIssues.editFilter') }}</v-tooltip>
        </v-btn>
        <v-btn icon variant="text" size="x-small" color="error" :aria-label="deleteLabel(filter)" @click="remove = filter">
          <BinIcon color="currentColor" :width="16" :height="16" />
          <v-tooltip activator="parent">{{ deleteLabel(filter) }}</v-tooltip>
        </v-btn>
      </div>
    </div>
    <div v-else-if="!aql" class="grid flex-1 place-content-center text-lg">{{ t('searchIssues.noFilters') }}</div>

    <SearchFilterDialog
      v-if="dialog"
      :model-value="true"
      :initial="dialog.filter"
      :linked="dialog.linked"
      :initial-query="query"
      :workspace-id="workspaceId"
      :aql="aql"
      @update:model-value="(open) => { if (!open) dialog = undefined }"
      @apply="apply"
      @saved="onSaved"
    />
    <v-dialog
      :model-value="Boolean(remove)"
      :aria-label="t(owner(remove) ? 'searchIssues.deleteTitle' : 'searchIssues.removeTitle')"
      max-width="480"
      @update:model-value="(open) => { if (!open) remove = undefined }"
    >
      <v-card rounded="xl">
        <v-card-title>{{ t(owner(remove) ? 'searchIssues.deleteTitle' : 'searchIssues.removeTitle') }}</v-card-title>
        <v-card-text>
          <i18n-t :keypath="owner(remove) ? 'searchIssues.deleteConfirmation' : 'searchIssues.removeConfirmation'" tag="p">
            <template #name><b> {{ remove?.name }} </b></template>
          </i18n-t>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="outlined" @click="remove = undefined">{{ t('searchIssues.cancel') }}</v-btn>
          <v-btn
            color="error"
            variant="flat"
            :loading="deleting"
            @click="confirmDelete"
          >{{ t(owner(remove) ? 'searchIssues.delete' : 'searchIssues.remove') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { quasarIcons } from '../icons/quasar-icons';
import type { SearchIssueFilters } from '../model/search-issue-filters';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import { useUserStore } from '@/stores/user-store';
import { deleteSearchFilter, removePersonalFilter } from '../api/search-filters.service';
import { hasSearchConditions, type SearchFilter } from '../model/search.types';
import { useSearchLinks } from '../model/search-links';
import { useSearchFiltersStore } from '../stores/search-filters.store';
import SearchFilterDialog from './SearchFilterDialog.vue';

const props = defineProps<{
  workspaceId?: string;
  aql?: boolean;
  query?: string;
  linkedFilter?: SearchFilter;
}>();
const emit = defineEmits<{
  change: [filter: SearchIssueFilters | undefined];
  selectAql: [query: string];
  linkedOpened: [];
}>();
const { t } = useI18n();
const { copyAql } = useSearchLinks();
const filtersStore = useSearchFiltersStore();
const userStore = useUserStore();
const active = ref<SearchFilter>();
const dialog = ref<{ filter?: SearchFilter; linked?: boolean }>();
const remove = ref<SearchFilter>();
const deleting = ref(false);

const available = computed(() => filtersStore.personal.filter((filter) => filter.id && (props.aql || hasSearchConditions(filter.filter))));
const owner = (filter?: SearchFilter) => !filter?.author_id || filter.author_id === userStore.user?.id;
const deleteLabel = (filter: SearchFilter) => t(owner(filter) ? 'searchIssues.deleteFilter' : 'searchIssues.removeFilter');

const reset = () => {
  active.value = undefined;
  emit('change', undefined);
};
const apply = (filter: SearchIssueFilters) => {
  active.value = { filter };
  emit('change', filter);
};
const pick = (filter: SearchFilter) => {
  if (props.aql) {
    if (filter.aql) emit('selectAql', filter.aql);
    return;
  }
  if (active.value?.id === filter.id) reset();
  else {
    active.value = filter;
    emit('change', filter.filter);
  }
};
const edit = (filter?: SearchFilter) => {
  dialog.value = { filter };
};
const onSaved = (id?: string) => {
  if (!props.aql && id && id === active.value?.id) {
    const current = available.value.find((filter) => filter.id === id);
    if (!current) reset();
    else {
      active.value = current;
      emit('change', current.filter);
    }
  }
};
const confirmDelete = async () => {
  const filter = remove.value;
  if (!filter?.id || deleting.value) return;
  deleting.value = true;
  try {
    await (owner(filter) ? deleteSearchFilter(filter.id) : removePersonalFilter(filter.id));
    if (filter.id === active.value?.id) reset();
    if (remove.value === filter) remove.value = undefined;
    await filtersStore.refresh();
  } catch {
    // The client presents the request error.
  } finally {
    deleting.value = false;
  }
};

onMounted(() => { if (!props.aql) void filtersStore.refresh() });
watch(() => props.linkedFilter, (filter) => {
  if (!filter || props.aql) return;
  dialog.value = { filter, linked: true };
  emit('linkedOpened');
}, { immediate: true });
</script>
