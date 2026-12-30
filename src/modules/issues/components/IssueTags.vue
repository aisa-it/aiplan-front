<template>
  <div class="mb-4 flex min-h-8 flex-wrap items-center gap-2">
    <v-chip
      v-for="tag in tags" :key="tag.id" class="issue-tag-chip"
      size="small" variant="outlined" rounded="pill" :title="tag.name"
    >
      <span class="issue-tag-dot" :style="{ backgroundColor: getThemeColor(tag.color) }" />
      <span class="max-w-60 truncate">{{ tag.name }}</span>
    </v-chip>
    <v-btn
      v-if="canEdit" :icon="tags.length > 0" variant="text" color="icon"
      :size="tags.length ? 32 : undefined" height="32"
      :class="tags.length ? '-ms-1' : 'px-3'"
      :aria-label="t('issues.details.editTags')" @click="open"
    >
      <span v-if="!tags.length" class="me-2 text-sm font-medium tracking-[0.75px] text-secondary">
        {{ t('issues.details.editTags') }}
      </span>
      <EditIcon />
    </v-btn>
    <span v-if="aiGenerated" class="text-xs text-icon">{{ t('aidoc.document.aiGenerated') }}</span>
  </div>

  <v-dialog v-model="menu" :persistent="saving || creating" max-width="500" :aria-label="t('issues.details.chooseTags')">
    <v-card rounded="xl">
      <v-card-title>{{ t('issues.details.chooseTags') }}</v-card-title>
      <v-card-text>
        <div class="flex items-center gap-2">
          <v-text-field
            v-model="search" :label="t('common.actions.search')" variant="underlined"
            density="compact" autocomplete="off" hide-details
          />
          <v-btn
            v-if="canCreate" icon variant="text" color="icon" :disabled="saving"
            :aria-label="t('issues.create.tagForm.create')" @click="createOpen = true"
          ><AddIcon /></v-btn>
        </div>
        <div v-if="selected.length" class="mt-3 flex flex-wrap gap-2">
          <v-chip
            v-for="tag in selected" :key="tag.id" class="issue-tag-chip issue-tag-chip--selected"
            size="small" variant="outlined" rounded="pill" closable :disabled="saving" :title="tag.name"
            @click:close="select(tag, false)"
          >
            <span class="issue-tag-dot" :style="{ backgroundColor: getThemeColor(tag.color) }" />
            <span class="max-w-60 truncate">{{ tag.name }}</span>
          </v-chip>
        </div>
        <v-progress-linear v-if="isLoading" class="mt-3" indeterminate color="primary" />
        <div v-else-if="loadFailed" class="mt-3 flex items-center justify-between">
          <span role="status">{{ t('issues.details.tagsLoadError') }}</span>
          <v-btn variant="text" color="primary" @click="retry">{{ t('issues.create.retry') }}</v-btn>
        </div>
        <p v-else-if="!items.length" class="mt-3 text-icon">{{ t('issues.details.noTags') }}</p>
        <div v-else class="mt-2 max-h-[45vh] overflow-y-auto">
          <v-checkbox
            v-for="tag in items" :key="tag.id" :label="tag.name"
            :model-value="selected.some(({ id }) => id === tag.id)" :disabled="saving"
            density="compact" color="primary" hide-details
            @update:model-value="select(tag, $event === true)"
          />
        </div>
        <p v-if="saveFailed" class="mt-3 text-error" role="alert">{{ t('issues.details.tagsSaveError') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn variant="outlined" color="primary" :disabled="saving" @click="menu = false">
          {{ t('editor.cancel') }}
        </v-btn>
        <v-btn variant="flat" color="primary" :loading="saving" @click="save">
          {{ t('common.actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <ProjectLabelFormDialog v-if="createOpen" :pending="creating" @close="createOpen = false" @submit="create" />
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoLabelLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import AddIcon from '@/components/icons/AddIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import { usePagedOptionSearch } from '@/composables/usePagedOptionSearch';
import ProjectLabelFormDialog from '@/modules/project-settings/components/ProjectLabelFormDialog.vue';
import { useProjectPalette } from '@/modules/project-settings/composables/useProjectPalette';
import { createIssueTag, loadCreateIssueTags } from '../api/create-issue-options.source';
import { issueService, type IssueTarget } from '../api/issue-service';

const props = defineProps<{
  target: IssueTarget;
  tags: DtoLabelLight[];
  aiGenerated?: boolean;
  canEdit: boolean;
  canCreate: boolean;
}>();
const emit = defineEmits<{ updated: [tags: DtoLabelLight[]] }>();
const { t } = useI18n();
const { getThemeColor } = useProjectPalette();
const selected = shallowRef<DtoLabelLight[]>([]);
const saving = ref(false);
const saveFailed = ref(false);
const createOpen = ref(false);
const creating = ref(false);

const load = computed(() => {
  const { workspaceSlug, projectId } = props.target;
  return async (query: string, _offset: number, signal: AbortSignal) => ({
    items: await loadCreateIssueTags(workspaceSlug, projectId, query, signal) ?? [],
  });
});
const { menu, search, items, isLoading, loadFailed, retry } = usePagedOptionSearch(load);

function open() {
  selected.value = [...props.tags];
  search.value = '';
  saveFailed.value = false;
  menu.value = true;
}

function select(tag: DtoLabelLight, checked: boolean) {
  selected.value = selected.value.filter(({ id }) => id !== tag.id);
  if (checked && tag.id) selected.value = [...selected.value, tag];
}

async function save() {
  if (saving.value || !props.canEdit) return;
  saving.value = true;
  saveFailed.value = false;
  const { workspaceSlug, projectId, issueId } = props.target;
  try {
    const updated = await issueService.update(workspaceSlug, projectId, issueId, {
      labels_list: selected.value.flatMap(({ id }) => id ? [id] : []),
    });
    emit('updated', updated.label_details ?? selected.value);
    menu.value = false;
  } catch {
    saveFailed.value = true;
  } finally {
    saving.value = false;
  }
}

async function create(fields: { name: string; color: string }) {
  if (creating.value || !props.canCreate) return;
  creating.value = true;
  try {
    const { workspaceSlug, projectId } = props.target;
    const tag = await createIssueTag(workspaceSlug, projectId, fields);
    select(tag, true);
    createOpen.value = false;
  } catch {
    // The API interceptor displays the error and the form stays open.
  } finally {
    creating.value = false;
  }
}
</script>

<style scoped>
.issue-tag-chip {
  border-color: rgb(var(--v-theme-border));
  padding-inline: 8px;
  font-size: 14px;
}

.issue-tag-chip--selected {
  font-weight: 500;
}

.issue-tag-chip--selected :deep(.v-chip__close) {
  margin-inline: 6px 0;
  color: #8b8b98;
}

.issue-tag-dot {
  inline-size: 12px;
  block-size: 12px;
  flex: none;
  margin-inline-end: 8px;
  border-radius: 50%;
}
</style>
