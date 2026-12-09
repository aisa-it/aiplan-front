<template>
  <v-select
    v-model:menu="menu"
    :model-value="modelValue"
    :items="items"
    :item-title="templateTitle"
    item-value="id"
    :label="t('projectSettings.tabs.templates')"
    :loading="isLoading"
    :disabled="disabled"
    return-object
    clearable
    density="compact"
    hide-details
    @update:model-value="clearSelection"
  >
    <template #item="{ item, props: option }">
      <v-list-item
        v-bind="{ ...option, onClick: () => confirmSelection(item) }"
        :aria-keyshortcuts="canDelete ? 'Delete' : undefined"
        @keydown.tab.self.exact="confirmSelection(item)"
        @keydown.delete.self.prevent="requestDelete(item)"
      >
        <template #append>
          <v-btn
            v-if="canDelete"
            class="template-delete"
            icon variant="text" color="error" size="32"
            tabindex="-1"
            :aria-label="t('projectSettings.templates.deleteOption', { name: templateTitle(item) })"
            aria-haspopup="dialog"
            @mousedown.prevent
            @keydown.enter.stop
            @keydown.space.stop
            @click.stop="requestDelete(item)"
          >
            <BinIcon :width="20" :height="20" color="currentColor" />
          </v-btn>
        </template>
      </v-list-item>
    </template>
    <template #no-data>
      <v-list-item
        v-if="!loadFailed && !hasMore"
        :title="isLoading ? t('common.states.loading') : t('projectSettings.templates.empty')"
      />
    </template>
    <template #append-item>
      <div v-if="hasMore && !isLoading && !loadFailed" v-intersect="loadVisiblePage" class="h-px" aria-hidden="true" />
      <div v-if="loadFailed" class="flex flex-wrap items-center justify-between gap-2 px-4 py-1">
        <span role="status">{{ t('projectSettings.templates.loadFailed') }}</span>
        <v-btn variant="text" color="primary" :loading="isLoading" @mousedown.prevent @click.stop="retry">
          {{ t('activities.ui.retry') }}
        </v-btn>
      </div>
    </template>
  </v-select>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import { loadProjectIssueTemplatePage, type ProjectIssueTemplate } from '../model/project-issue-templates';

const props = defineProps<{
  modelValue: ProjectIssueTemplate | null;
  workspaceSlug: string;
  projectId: string;
  disabled: boolean;
  canDelete: boolean;
}>();
const emit = defineEmits<{
  'update:modelValue': [template: ProjectIssueTemplate | null];
  delete: [template: ProjectIssueTemplate];
}>();
const { t } = useI18n();

const loadOptions = computed(() => {
  const { workspaceSlug, projectId } = props;
  return (_search: string, offset: number, signal: AbortSignal) =>
    loadProjectIssueTemplatePage(workspaceSlug, projectId, offset, signal);
});
const { menu, items, isLoading, hasMore, loadMore, loadFailed, retry } =
  usePagedOptionSearch<ProjectIssueTemplate>(loadOptions);

function templateTitle(item: ProjectIssueTemplate) {
  return item.name || item.id;
}

function clearSelection(template: ProjectIssueTemplate | null | undefined) {
  // Vuetify also emits nonempty model updates during typeahead. The option confirms the choice.
  if (!template) emit('update:modelValue', null);
}

function confirmSelection(template: ProjectIssueTemplate) {
  menu.value = false;
  emit('update:modelValue', template);
}

function loadVisiblePage(visible: boolean) {
  if (visible && menu.value) loadMore();
}

function requestDelete(template: ProjectIssueTemplate) {
  if (!props.canDelete) return;
  menu.value = false;
  emit('delete', template);
}
</script>

<style scoped>
@media (hover: hover) {
  .template-delete {
    opacity: 0;
  }
  .v-list-item:hover .template-delete,
  .v-list-item:focus-within .template-delete {
    opacity: 1;
  }
}
</style>
