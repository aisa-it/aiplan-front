<template>
  <v-dialog :model-value="true" :aria-label="title" :persistent="pending || !!dialog" max-width="900" scrollable
    @update:model-value="(open) => { if (!open) close(); }">
    <v-card rounded="xl">
      <v-card-title class="flex items-center justify-between gap-2 whitespace-normal text-lg font-semibold [overflow-wrap:anywhere]">
        {{ title }}
        <v-btn icon="mdi-close" variant="text" color="icon" size="32" :aria-label="t('common.actions.close')"
          :disabled="pending" @click="close" />
      </v-card-title>
      <v-card-text>
        <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <v-text-field v-model="search" :label="t('common.actions.search')" density="compact" hide-details
            class="w-[300px] max-w-full flex-none">
            <template #prepend-inner><SearchIcon :width="18" :height="18" /></template>
          </v-text-field>
          <v-checkbox v-model="includeArchived" :label="t('projectSettings.dictionaries.showArchived')"
            color="primary" density="compact" hide-details class="flex-none" />
          <div class="ms-auto flex flex-wrap gap-2">
            <v-btn prepend-icon="mdi-upload" variant="outlined" color="primary" height="40" :disabled="pending"
              @click="openDialog($event, { type: 'import' })">
              {{ t('projectSettings.dictionaries.import') }}
            </v-btn>
            <v-btn ref="addRowButton" prepend-icon="mdi-plus" variant="flat" color="primary" class="text-white!"
              height="40" :disabled="pending" @click="openDialog($event, { type: 'add' })">
              {{ t('projectSettings.dictionaries.addRow') }}
            </v-btn>
          </div>
        </div>

        <div v-if="loadFailed" class="mb-3 flex flex-wrap items-center gap-2">
          <span role="status">{{ t('projectSettings.dictionaries.rowsLoadFailed') }}</span>
          <v-btn variant="text" color="primary" @click="revision++">{{ t('activities.ui.retry') }}</v-btn>
        </div>
        <p v-if="mutationError && !dialog" class="mb-2 text-sm text-error" role="status">{{ mutationError }}</p>
        <v-table fixed-header density="comfortable" class="dictionary-rows" :aria-busy="loading">
          <template #top>
            <v-progress-linear v-if="loading && rows.length" color="primary" indeterminate
              :aria-label="t('common.states.loading')" />
          </template>
          <thead>
            <tr>
              <th scope="col">{{ t('projectSettings.dictionaries.value') }}</th>
              <th scope="col">{{ t('projectSettings.dictionaries.attributes') }}</th>
              <th scope="col">{{ t('common.fields.status') }}</th>
              <th scope="col"><span class="sr-only">{{ t('projectSettings.dictionaries.rowActions') }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && !rows.length">
              <td colspan="4">
                <div class="flex justify-center py-4" role="status" :aria-label="t('common.states.loading')">
                  <DefaultLoader />
                </div>
              </td>
            </tr>
            <tr v-for="row in rows" :key="row.id">
              <td class="max-w-[300px]">
                <span class="block truncate" :class="{ 'text-medium-emphasis': row.archived }" :title="row.value">
                  {{ row.value }}
                </span>
              </td>
              <td>
                <div class="flex flex-wrap gap-1 py-1.5">
                  <span v-for="[key, value] in row.attrsEntries.slice(0, 3)" :key="key"
                    class="max-w-[240px] truncate rounded border border-border px-1.5 text-xs text-medium-emphasis">
                    {{ key }}: {{ displayAttribute(value) }}
                  </span>
                  <v-tooltip v-if="row.attrsEntries.length > 3" location="top" max-width="420">
                    <template #activator="{ props: tooltipProps }">
                      <button v-bind="tooltipProps" type="button" class="rounded border border-border px-1.5 text-xs text-medium-emphasis">
                        +{{ row.attrsEntries.length - 3 }}
                      </button>
                    </template>
                    <div v-for="[key, value] in row.attrsEntries" :key="key" class="[overflow-wrap:anywhere]">
                      {{ key }}: {{ displayAttribute(value, 200) }}
                    </div>
                  </v-tooltip>
                  <span v-if="!row.attrsEntries.length" class="text-medium-emphasis">—</span>
                </div>
              </td>
              <td>
                <v-chip v-if="row.archived" size="x-small" class="whitespace-nowrap">
                  {{ t('projectSettings.dictionaries.archived') }}
                </v-chip>
              </td>
              <td class="w-0">
                <div class="flex gap-1">
                  <v-btn icon variant="text" color="icon" size="32" :disabled="rowActionsDisabled"
                    :aria-label="t('common.actions.edit')" @click="openDialog($event, { type: 'edit', row })">
                    <EditIcon :width="24" :height="24" />
                    <v-tooltip activator="parent" :text="t('common.actions.edit')" />
                  </v-btn>
                  <v-btn icon variant="text" color="icon" size="32" :disabled="rowActionsDisabled"
                    :aria-label="archiveLabel(row)" @click="archive(row, !row.archived)">
                    <v-icon :icon="row.archived ? 'mdi-archive-arrow-up' : 'mdi-archive-arrow-down'" size="20" />
                    <v-tooltip activator="parent" :text="archiveLabel(row)" />
                  </v-btn>
                  <v-btn icon variant="text" color="error" size="32" :disabled="rowActionsDisabled"
                    :aria-label="t('common.actions.delete')" @click="openDialog($event, { type: 'delete', row })">
                    <BinIcon :width="24" :height="24" color="currentColor" />
                    <v-tooltip activator="parent" :text="t('common.actions.delete')" />
                  </v-btn>
                </div>
              </td>
            </tr>
          </tbody>
        </v-table>
        <PaginationDefault v-if="!loadFailed" v-model:selected-page="page" v-model:rows-per-page="pageSize"
          class="mt-1" :rows-number="total" />
      </v-card-text>
    </v-card>
  </v-dialog>

  <DictionaryRowFormDialog
    v-if="dialog?.type === 'add' || dialog?.type === 'edit'"
    :row="dialog.type === 'edit' ? dialog.row : undefined"
    :pending="pending" :save-failed="!!mutationError"
    @close="closeDialog" @submit="saveRow"
  />
  <DictionaryImportDialog
    v-else-if="dialog?.type === 'import'"
    :workspace-slug="workspaceSlug" :project-id="projectId" :dictionary-id="dictionary.id"
    @close="closeDialog" @imported="refresh"
  />
  <DictionaryConfirmDialog
    v-else-if="dialog?.type === 'delete'"
    :title="t('projectSettings.dictionaries.deleteRow')"
    :message="t('projectSettings.dictionaries.deleteRowWarning', { value: dialog.row.value })"
    :action="t('common.actions.delete')" color="error" :pending="pending" :error="mutationError"
    @close="closeDialog" @confirm="remove(dialog.row)"
  />
  <DictionaryConfirmDialog
    v-else-if="dialog?.type === 'archive'"
    :title="t('projectSettings.dictionaries.rowInUse')"
    :message="t('projectSettings.dictionaries.rowInUseHint', { value: dialog.row.value })"
    :action="t('projectSettings.dictionaries.archive')" color="primary" :pending="pending" :error="mutationError"
    @close="closeDialog" @confirm="archive(dialog.row, true)"
  />
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { refDebounced } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import EditIcon from '@/components/icons/EditIcon.vue';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import {
  DICTIONARY_ROW_IN_USE, dictionaryErrorCode, projectDictionaries,
  type DictionaryRowInput, type ProjectDictionary, type ProjectDictionaryRow,
} from '@/services/project-dictionaries.service';
import DictionaryConfirmDialog from './DictionaryConfirmDialog.vue';
import DictionaryImportDialog from './DictionaryImportDialog.vue';
import DictionaryRowFormDialog from './DictionaryRowFormDialog.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string; dictionary: ProjectDictionary }>();
const emit = defineEmits<{ close: []; changed: [] }>();
const { t } = useI18n();
const title = t('projectSettings.dictionaries.rowsTitle', { name: props.dictionary.name });
const scope = [props.workspaceSlug, props.projectId, props.dictionary.id] as const;
const search = ref('');
const searchQuery = refDebounced(search, 700);
const includeArchived = ref(false);
const page = ref(1);
const pageSize = ref(25);
const total = ref(0);
const rows = shallowRef<(ProjectDictionaryRow & { attrsEntries: [string, unknown][] })[]>([]);
const revision = ref(0);
const loading = ref(false);
const loadFailed = ref(false);
let disposed = false;
onScopeDispose(() => { disposed = true; });

type Dialog = { type: 'add' | 'import' } |
  { type: 'edit' | 'delete' | 'archive'; row: ProjectDictionaryRow };
const dialog = shallowRef<Dialog>();
const pending = ref(false);
const mutationError = ref('');
const rowActionsDisabled = computed(() => loading.value || pending.value);
const addRowButton = useTemplateRef<{ $el: HTMLElement }>('addRowButton');
let dialogActivator: HTMLElement | undefined;

watch([dialog, rowActionsDisabled], ([currentDialog, blocked]) => {
  if (currentDialog || blocked || !dialogActivator) return;
  const target = dialogActivator.isConnected ? dialogActivator : addRowButton.value?.$el;
  dialogActivator = undefined;
  if (target && target.ownerDocument.activeElement === target.ownerDocument.body) {
    target.focus({ preventScroll: true });
  }
}, { flush: 'post' });

watch([page, pageSize, searchQuery, includeArchived, revision], async (
  [currentPage, limit, query, archived], previous, onCleanup,
) => {
  if (currentPage !== 1 && (query !== previous[2] || archived !== previous[3])) {
    page.value = 1;
    return;
  }
  const request = new AbortController();
  onCleanup(() => request.abort());
  loading.value = true;
  loadFailed.value = false;
  try {
    const data = await projectDictionaries.listRows(...scope, {
      offset: (currentPage - 1) * limit,
      limit,
      search_query: query || undefined,
      include_archived: archived || undefined,
    }, request.signal);
    if (request.signal.aborted) return;
    total.value = data.count ?? 0;
    const lastPage = Math.max(1, Math.ceil(total.value / limit));
    if (currentPage > lastPage) {
      page.value = lastPage;
      return;
    }
    rows.value = (data.result ?? []).map((row) => ({ ...row, attrsEntries: Object.entries(row.attrs ?? {}) }));
  } catch {
    if (!request.signal.aborted) {
      rows.value = [];
      loadFailed.value = true;
    }
  } finally {
    if (!request.signal.aborted) loading.value = false;
  }
}, { immediate: true });

function displayAttribute(value: unknown, limit = 40) {
  const text = Array.isArray(value) ? value.join(', ') : typeof value === 'string' ? value : JSON.stringify(value) ?? '';
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

function archiveLabel(row: ProjectDictionaryRow) {
  return t(row.archived ? 'projectSettings.dictionaries.restore' : 'projectSettings.dictionaries.archive');
}

function openDialog(event: MouseEvent, next: Dialog) {
  dialogActivator = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
  mutationError.value = '';
  dialog.value = next;
}

function closeDialog() {
  if (pending.value) return;
  dialog.value = undefined;
  mutationError.value = '';
}

function close() {
  if (!pending.value && !dialog.value) emit('close');
}

function refresh() {
  revision.value++;
  emit('changed');
}

async function mutate(request: () => Promise<unknown>, success: string, failure: string, onError?: (error: unknown) => boolean) {
  if (pending.value || disposed) return;
  pending.value = true;
  mutationError.value = '';
  try {
    await request();
    if (disposed) return;
    dialog.value = undefined;
    toast.success(success);
    refresh();
  } catch (error) {
    if (!disposed && !onError?.(error)) mutationError.value = failure;
  } finally {
    pending.value = false;
  }
}

function saveRow(input: DictionaryRowInput) {
  const action = dialog.value;
  if (action?.type === 'edit') {
    return mutate(() => projectDictionaries.updateRow(...scope, action.row.id, input),
      t('projectSettings.dictionaries.rowUpdated'), t('projectSettings.properties.saveFailed'));
  }
  if (action?.type === 'add') {
    return mutate(() => projectDictionaries.createRow(...scope, input),
      t('projectSettings.dictionaries.rowAdded'), t('projectSettings.properties.saveFailed'));
  }
}

function archive(row: ProjectDictionaryRow, archived: boolean) {
  return mutate(() => projectDictionaries.updateRow(...scope, row.id, { archived }),
    t(archived ? 'projectSettings.dictionaries.rowArchived' : 'projectSettings.dictionaries.rowRestored'),
    t('projectSettings.dictionaries.archiveFailed'));
}

function remove(row: ProjectDictionaryRow) {
  return mutate(() => projectDictionaries.removeRow(...scope, row.id),
    t('projectSettings.dictionaries.rowDeleted'), t('projectSettings.properties.deleteFailed'),
    (error) => {
      if (dictionaryErrorCode(error) !== DICTIONARY_ROW_IN_USE) return false;
      dialog.value = { type: 'archive', row };
      return true;
    });
}
</script>

<style scoped>
.dictionary-rows :deep(.v-table__wrapper) {
  max-height: 60dvh;
}

.dictionary-rows :deep(table) {
  min-width: 560px;
}
</style>
