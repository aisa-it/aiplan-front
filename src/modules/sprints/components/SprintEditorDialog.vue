<template>
  <v-dialog
    :model-value="true"
    :persistent="saving"
    max-width="calc(100vw - 24px)"
    :max-height="narrow ? 'calc(100dvh - min(108px, 16dvh))' : 'calc(100dvh - 40px)'"
    width="100%"
    height="100%"
    :content-class="narrow ? 'sprint-editor-mobile-content' : undefined"
    :aria-labelledby="titleId"
    @update:model-value="(open) => { if (!open) close() }"
  >
    <v-card rounded="xl" class="sprint-editor">
      <header class="flex shrink-0 items-center justify-between gap-2 pb-5">
        <h2 :id="titleId" class="text-xl font-medium">
          {{ t(sprintId ? 'sprints.editor.editTitle' : 'sprints.editor.createTitle') }}
        </h2>
        <v-btn icon variant="text" color="icon" density="compact" :disabled="saving" :aria-label="t('common.actions.close')" @click="close">
          <CloseIcon />
        </v-btn>
      </header>

      <div v-if="loading || loadFailed" class="flex min-h-0 flex-1 items-center justify-center gap-2">
        <DefaultLoader v-if="loading" />
        <template v-else>
          <span role="alert">{{ t('sprints.editor.loadError') }}</span>
          <v-btn variant="text" color="primary" @click="load">{{ t('issues.groups.retry') }}</v-btn>
        </template>
      </div>
      <template v-else>
        <v-tabs
          v-if="narrow"
          v-model="tab"
          class="sprint-editor__tabs mb-4 flex-none"
          density="compact"
          height="46"
          color="primary"
          :disabled="saving"
        >
          <v-tab value="issues" :aria-controls="issuesId">{{ t('sprints.editor.issues') }}</v-tab>
          <v-tab value="form" :aria-controls="formId">{{ t('sprints.editor.parameters') }}</v-tab>
        </v-tabs>
        <div class="relative flex min-h-0 flex-1" :inert="saving">
          <div
            v-if="narrow && filtersOpen"
            class="absolute inset-0 z-10 bg-black/40"
            @click="filtersOpen = false"
          />
          <aside
            v-show="filtersOpen"
            :id="filtersId"
            class="sprint-editor__filters min-h-0 shrink-0 border-e border-border/50"
            :class="{ 'sprint-editor__filters--overlay': narrow }"
          >
            <header v-if="narrow" class="flex items-center justify-between gap-2 pb-2">
              <span class="font-medium">{{ t('sprints.editor.filters') }}</span>
              <v-btn icon variant="text" color="icon" density="compact" :aria-label="t('common.actions.close')" @click="filtersOpen = false">
                <CloseIcon />
              </v-btn>
            </header>
            <SearchFilterList :workspace-id="workspaceId" class="min-h-0 flex-1" @change="applyFilter" />
          </aside>

          <section v-show="!narrow || tab === 'issues'" :id="issuesId" class="min-h-0 min-w-0 flex-1">
            <BasicIssueSearch
              v-model:selected="selectedIssues"
              v-model:columns="columns"
              :scope="searchScope"
              :filter="filter"
              :column-resize="resize"
              class="sprint-editor__issue-search"
            >
              <template #prepend>
                <v-btn
                  icon variant="text" color="icon" density="compact"
                  :class="{ 'ms-2': narrow }"
                  :size="narrow ? 32 : undefined"
                  :aria-label="t('sprints.editor.filters')"
                  :aria-expanded="filtersOpen"
                  :aria-controls="filtersId"
                  @click="filtersOpen = !filtersOpen"
                >
                  <MenuIcon />
                  <v-tooltip activator="parent">{{ t('sprints.editor.filters') }}</v-tooltip>
                </v-btn>
              </template>
              <template v-if="!narrow" #append>
                <v-btn
                  icon variant="text" color="icon" density="compact"
                  :aria-label="t('sprints.editor.parameters')"
                  :aria-expanded="formOpen"
                  :aria-controls="formId"
                  @click="formOpen = !formOpen"
                >
                  <MenuIcon />
                  <v-tooltip activator="parent">{{ t('sprints.editor.parameters') }}</v-tooltip>
                </v-btn>
              </template>
            </BasicIssueSearch>
          </section>

          <v-form
            v-show="narrow ? tab === 'form' : formOpen"
            :id="formId"
            class="sprint-editor__form min-h-0 min-w-0"
            :class="{ 'sprint-editor__form--desktop': !narrow }"
            @submit.prevent="submit"
          >
            <v-text-field
              v-model="name"
              variant="underlined"
              :density="formDensity"
              hide-details="auto"
              :label="t('sprints.editor.name')"
              :error-messages="nameError ? [t('sprints.editor.requiredName')] : []"
              @update:model-value="nameError = false"
            />
            <div class="sprint-editor__form-body min-h-0 overflow-y-auto pt-5">
              <div class="sprint-editor__field">
                <div class="sprint-editor__label"><ObserveIcon />{{ t('sprints.editor.watchers') }}</div>
                <WorkspaceWatchersSelect
                  v-model="selectedWatchers"
                  :workspace-slug="workspaceSlug"
                  :label="t('sprints.editor.selectWatcher')"
                  :density="formDensity"
                />
              </div>
              <div class="sprint-editor__field">
                <div class="sprint-editor__label"><v-icon icon="mdi-clock-outline" size="20" />{{ t('sprints.editor.interval') }}</div>
                <SearchFilterDateRange
                  v-model="dateRange"
                  class="sprint-editor__interval mb-0!"
                  :density="formDensity"
                  :label="t('sprints.editor.selectInterval')"
                  :error="!!dateError"
                  persistent-clear
                />
              </div>
              <p v-if="dateError" role="status" class="-mt-2 mb-3 text-xs text-error">{{ t(dateError) }}</p>
              <div class="sprint-editor__field">
                <div class="sprint-editor__label">
                  <v-icon icon="mdi-folder-outline" size="20" />
                  {{ t('sprints.overview.dialog.folder') }}
                  <v-btn
                    v-if="canCreateFolder"
                    icon variant="text" color="icon" size="x-small"
                    :aria-label="t('sprints.overview.createFolder')"
                    @click="folderAction = { type: 'createFolder' }"
                  >
                    <PlusIcon />
                    <v-tooltip activator="parent">{{ t('common.actions.create') }}</v-tooltip>
                  </v-btn>
                </div>
                <v-select
                  v-model="folderId"
                  :items="folderOptions"
                  item-title="name"
                  item-value="id"
                  variant="underlined"
                  :density="formDensity"
                  hide-details
                  clearable
                  :loading="foldersLoading"
                  :label="t('sprints.editor.selectFolder')"
                  :no-data-text="t('sprints.editor.noFolders')"
                />
              </div>
              <div v-if="foldersFailed" class="mb-3 flex flex-wrap items-center justify-between gap-1">
                <span role="status" class="text-xs text-error">{{ t('sprints.editor.foldersError') }}</span>
                <v-btn variant="text" color="primary" density="compact" @click="loadFolders">{{ t('issues.groups.retry') }}</v-btn>
              </div>
              <p class="mb-4">{{ t('sprints.editor.goal') }}</p>
              <div class="sprint-editor__goal mb-5">
                <EditorTipTap
                  v-model="description"
                  editor-id="create-sprint-editor"
                  :placeholder="t('sprints.editor.description')"
                  :excluded-tabs="['drawio', 'mermaid']"
                  :show-actions="false"
                  :force-mobile-toolbar="narrow"
                  disable-images
                />
              </div>
              <div class="sprint-editor__label mb-2"><LinkIcon />{{ t('sprints.editor.issues') }}</div>
              <ul v-if="selectedIssues.length" class="sprint-editor__selected-issues flex flex-col gap-2">
                <li
                  v-for="issue in sortedSelectedIssues"
                  :key="issue.id"
                  class="flex min-h-12 min-w-0 items-center gap-2 rounded-lg border border-border px-3 py-1"
                >
                  <v-checkbox-btn
                    :model-value="true"
                    density="compact"
                    color="primary"
                    inline
                    :aria-label="t('sprints.editor.removeIssue', { name: issue.name })"
                    @update:model-value="selectedIssues = selectedIssues.filter(({ id }) => id !== issue.id)"
                  />
                  <span class="shrink-0">{{ issue.project_detail?.identifier }}-{{ issue.sequence_id }}</span>
                  <span class="truncate" :title="issue.name">{{ issue.name }}</span>
                </li>
              </ul>
            </div>
            <footer class="pt-4">
              <div v-if="saveErrors.length" class="mb-3 text-xs text-error" role="alert">
                <p v-if="!target.sprintId && sprintId">{{ t('sprints.editor.created') }}</p>
                <p v-for="error in saveErrors" :key="error">{{ t(error) }}</p>
              </div>
              <v-btn type="submit" block height="40" variant="flat" color="primary" :loading="saving">
                {{ t(sprintId ? 'sprints.editor.update' : 'sidebar.createSprint') }}
              </v-btn>
            </footer>
          </v-form>
        </div>
      </template>
    </v-card>
  </v-dialog>
  <SprintOverviewDialog
    v-if="folderAction"
    v-model="folderAction"
    :workspace-slug="workspaceSlug"
    :folders="folderOptions"
    @saved="onFolderCreated"
  />
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, useId, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import ObserveIcon from '@/components/icons/ObserveIcon.vue';
import PlusIcon from '@/components/icons/PlusIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { EditorTipTap } from '@/modules/editor';
import { useIssueColumnResize } from '@/modules/issues/composables/useIssueColumnResize';
import { BasicIssueSearch, SearchFilterList, type SearchColumn, type SearchIssueFilters } from '@/modules/search-issues';
import SearchFilterDateRange from '@/modules/search-issues/components/SearchFilterDateRange.vue';
import { SEARCH_COLUMNS } from '@/modules/search-issues/model/search.types';
import { toast } from '@/modules/toast';
import { sprintService } from '../api/sprint.service';
import { useSprintEditor } from '../composables/useSprintEditor';
import type { SprintEditorTarget } from '../model/sprint-editor';
import { ROOT_SPRINT_FOLDER_ID, type SprintFolder, type SprintOverviewAction } from '../model/sprint-folders';
import SprintOverviewDialog from './SprintOverviewDialog.vue';
import WorkspaceWatchersSelect from '@/components/selects/WorkspaceWatchersSelect.vue';

const props = defineProps<{ target: SprintEditorTarget; workspaceId: string; canCreateFolder: boolean }>();
const emit = defineEmits<{ close: []; changed: [target: SprintEditorTarget] }>();
const { t } = useI18n();
const { width } = useDisplay();
const { workspaceSlug } = props.target;
const narrow = computed(() => width.value < 1000);
const formDensity = computed(() => narrow.value ? 'comfortable' : 'compact');
const tab = ref('issues');
const titleId = useId();
const issuesId = useId();
const filtersId = useId();
const formId = useId();
const filtersOpen = ref(!narrow.value);
const formOpen = ref(true);
watch(narrow, (value) => { filtersOpen.value = !value });
watch(tab, (value) => { if (value === 'form') filtersOpen.value = false });
const searchScope = computed(() => ({ workspaceSlug, workspaceId: props.workspaceId }));
const resize = useIssueColumnResize(() => 'sprint-editor');
const columns = ref<SearchColumn[]>([...SEARCH_COLUMNS]);
const filter = shallowRef<SearchIssueFilters>();
const nameError = ref(false);
const {
  sprintId, name, dateRange, dateError, folderId, description, selectedIssues, sortedSelectedIssues, selectedWatchers,
  loading, loadFailed, saving, saveErrors, load, save,
} = useSprintEditor(props.target, (id) => emit('changed', { workspaceSlug, sprintId: id }));

const folderOptions = shallowRef<SprintFolder[]>([]);
const folderAction = shallowRef<SprintOverviewAction | null>(null);
const foldersLoading = ref(false);
const foldersFailed = ref(false);
let folderRequest: AbortController | undefined;
onScopeDispose(() => folderRequest?.abort());

async function loadFolders() {
  folderRequest?.abort();
  const controller = new AbortController();
  folderRequest = controller;
  const { signal } = controller;
  foldersLoading.value = true;
  foldersFailed.value = false;
  try {
    const folders = await sprintService.list(workspaceSlug, signal);
    if (!signal.aborted) {
      folderOptions.value = folders.flatMap((folder) => folder.id && folder.id !== ROOT_SPRINT_FOLDER_ID
        ? [{ ...folder, id: folder.id, sprints: folder.sprints ?? [] }]
        : []);
    }
  } catch {
    if (!signal.aborted) foldersFailed.value = true;
  } finally {
    if (!signal.aborted) foldersLoading.value = false;
  }
}

function onFolderCreated() {
  void loadFolders();
  emit('changed', { workspaceSlug });
}

function applyFilter(value: SearchIssueFilters | undefined) {
  filter.value = value;
  if (narrow.value) filtersOpen.value = false;
}

function close() {
  if (!saving.value) emit('close');
}

async function submit() {
  nameError.value = !name.value.trim();
  if (nameError.value || !(await save())) return;
  toast.success(t(props.target.sprintId ? 'sprints.editor.updated' : 'sprints.editor.created'));
  close();
}

void loadFolders();
</script>

<style scoped>
.sprint-editor {
  --sprint-selected-row-background: color-mix(in srgb, rgb(var(--v-theme-surface)), black 6%);
  padding: 24px;
  overflow: hidden;
}

.sprint-editor.v-theme--dark {
  --sprint-selected-row-background: color-mix(in srgb, rgb(var(--v-theme-surface)), white 10%);
}

:global(.sprint-editor-mobile-content) {
  margin: 0;
}

.sprint-editor__tabs :deep(.v-tab) {
  min-width: 0;
  padding-inline: 14px;
  font-size: 16px;
}

.sprint-editor__filters {
  display: flex;
  flex-direction: column;
  width: 300px;
  margin-inline-end: 24px;
  padding-inline-end: 24px;
}

.sprint-editor__filters--overlay {
  position: absolute;
  z-index: 11;
  inset: 0 auto 0 0;
  width: min(280px, 90%);
  margin: 0;
  padding: 8px;
  background: rgb(var(--v-theme-surface));
}

.sprint-editor__form {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  width: 100%;
}

.sprint-editor__form--desktop {
  width: 420px;
  flex-shrink: 0;
  margin-inline-start: 24px;
  padding-inline-start: 24px;
  border-inline-start: 1px solid rgb(var(--v-theme-border));
}

.sprint-editor__form-body {
  display: flex;
  flex-direction: column;
  container-type: inline-size;
}

.sprint-editor__form-body > :not(.sprint-editor__selected-issues) {
  flex-shrink: 0;
}

.sprint-editor__selected-issues {
  flex: 1 0 0;
  min-height: min(216px, 30dvh);
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.sprint-editor__field {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(204px, 1fr);
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}

@container (max-width: 339px) {
  .sprint-editor__field {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
}

.sprint-editor__interval :deep(.v-field__clearable) {
  margin-inline: 2px;
}

.sprint-editor__interval :deep(.v-field__clearable .v-icon) {
  font-size: 16px;
}

.sprint-editor__interval :deep(.v-field__append-inner .v-btn--icon) {
  width: 24px;
  height: 24px;
}

.sprint-editor__interval :deep(.v-field__append-inner .v-icon) {
  font-size: 18px;
}

.sprint-editor__label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
}

.sprint-editor__issue-search :deep(.v-checkbox-btn:is(.v-selection-control--dirty, .v-selection-control--indeterminate) .v-selection-control__input > .v-icon),
.sprint-editor__selected-issues :deep(.v-checkbox-btn.v-selection-control--dirty .v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-primary));
  background: linear-gradient(white, white) center / 60% 60% no-repeat;
}

.sprint-editor__issue-search :deep(tbody > tr:has(> .v-data-table__td--select-row input:checked) > td) {
  background-color: var(--sprint-selected-row-background);
}

.sprint-editor__goal :deep(.editor-tiptap-shell),
.sprint-editor__goal :deep(.editor-tiptap) {
  height: 100%;
  min-width: 0;
}

.sprint-editor__goal :deep(.editor-tiptap-shell:not(.editor-tiptap-shell--mobile) .editor-tiptap) {
  display: flex;
  flex-direction: column;
}

.sprint-editor__goal :deep(.editor-tiptap-shell--mobile .editor-tiptap) {
  grid-template-rows: minmax(0, 1fr);
  align-items: stretch;
}

.sprint-editor__goal {
  height: 312px;
}

.sprint-editor__goal :deep(.editor-tiptap__body) {
  min-height: 0;
  flex: 1;
  overflow: hidden;
}

.sprint-editor__goal :deep(.editor-tiptap__content-wrapper) {
  display: flex;
  min-height: 0;
  flex-direction: column;
}

.sprint-editor__goal :deep(.editor-tiptap__editor-content) {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  scrollbar-width: none;
}

.sprint-editor__goal :deep(.editor-tiptap__editor-content::-webkit-scrollbar) {
  display: none;
}

@media (max-width: 1280px) {
  .sprint-editor__filters:not(.sprint-editor__filters--overlay) {
    width: 200px;
  }
  .sprint-editor__form--desktop {
    width: min(34vw, 420px);
  }
}

@media (max-width: 999px) {
  .sprint-editor {
    padding: 16px;
  }

  .sprint-editor__issue-search :deep(.search-results__table thead th),
  .sprint-editor__issue-search :deep(.search-results__table tbody td) {
    height: 54px;
  }

  .sprint-editor__form-body {
    padding-top: 26px;
  }

  .sprint-editor__field {
    margin-bottom: 18px;
  }

  .sprint-editor__selected-issues {
    min-height: min(144px, 24dvh);
  }
}
</style>
