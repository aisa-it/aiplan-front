<template>
  <section class="min-w-0 pb-4">
    <header class="flex items-center justify-between gap-3 p-3">
      <h1 class="text-lg font-semibold">{{ t('adminPanel.sections.releaseNotes') }}</h1>
      <v-btn variant="outlined" color="primary" height="40" @click="openAction({ kind: 'create' }, $event)">
        {{ t('common.actions.create') }}
      </v-btn>
    </header>

    <v-data-table
      :headers="headers"
      :items="notes"
      :loading="loading"
      :items-per-page="5"
      hide-default-footer
      class="release-notes-table bg-background"
    >
      <template #item.body="{ item }">
        <v-btn variant="text" color="text" density="compact" class="px-0 text-[13px]" @click="openAction({ kind: 'show', note: item }, $event)">
          {{ t('adminPanel.releaseNotes.description') }}
          <v-tooltip activator="parent" :text="t('adminPanel.releaseNotes.openDescription')" />
        </v-btn>
      </template>
      <template #item.actions="{ item }">
        <div v-if="canChange(item)" class="inline-flex items-center gap-2">
          <v-btn
            icon variant="outlined" color="primary" size="32" rounded="lg"
            :aria-label="t('common.actions.edit')" @click="openAction({ kind: 'edit', note: item }, $event)"
          >
            <EditIcon color="currentColor" :width="20" :height="20" aria-hidden="true" />
            <v-tooltip activator="parent" :text="t('common.actions.edit')" />
          </v-btn>
          <v-btn
            icon variant="flat" color="error" size="32" rounded="lg" class="text-white!"
            :aria-label="t('common.actions.delete')" @click="openAction({ kind: 'delete', note: item }, $event)"
          >
            <BinIcon color="currentColor" :width="20" :height="20" aria-hidden="true" />
            <v-tooltip activator="parent" :text="t('common.actions.delete')" />
          </v-btn>
        </div>
      </template>
      <template #loading>
        <div class="flex justify-center p-8" role="status" :aria-label="t('common.states.loading')">
          <DefaultLoader />
        </div>
      </template>
      <template #no-data>
        <div v-if="loadFailed" class="flex min-h-12 flex-wrap items-center gap-2 px-4">
          <p role="alert">{{ t('adminPanel.catalog.loadError') }}</p>
          <v-btn variant="text" color="primary" @click="loadNotes">{{ t('adminPanel.catalog.retry') }}</v-btn>
        </div>
        <div v-else class="flex min-h-12 items-center gap-2 border-t border-border px-4">
          <v-icon icon="mdi-alert" size="24" aria-hidden="true" />
          {{ t('adminPanel.releaseNotes.empty') }}
        </div>
      </template>
    </v-data-table>
  </section>

  <AdminReleaseNoteDialog
    v-if="editorAction"
    :title="t(`adminPanel.releaseNotes.${editorTitle}`)"
    :body="editorAction.kind === 'create' ? undefined : editorAction.note.body"
    :activator="activator"
    :read-only="editorAction.kind === 'show'"
    :pending="pending"
    :error="error && t(`adminPanel.releaseNotes.${error}`)"
    @cancel="closeAction"
    @save="saveNote"
  />

  <AdminConfirmAction
    :open="action?.kind === 'delete'"
    :activator="activator"
    :title="t('adminPanel.releaseNotes.deleteTitle')"
    :cancel-text="t('adminPanel.releaseNotes.cancel')"
    :pending="pending"
    :error="error && t(`adminPanel.releaseNotes.${error}`)"
    danger
    @cancel="closeAction"
    @confirm="deleteNote"
  >
    <i18n-t keypath="adminPanel.releaseNotes.deletePrompt" tag="p" scope="global">
      <template #version><strong>{{ action?.kind === 'delete' ? action.note.tag_name : '' }}</strong></template>
    </i18n-t>
    <p>{{ t('adminPanel.releaseNotes.deleteWarning') }}</p>
  </AdminConfirmAction>
</template>

<script setup lang="ts">
import type { ApierrorsDefinedError, DtoReleaseNoteLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { isAxiosError } from 'axios';
import { computed, nextTick, onMounted, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableHeader } from 'vuetify';
import EditIcon from '@/components/icons/EditIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import { adminPanelApi, releaseNotesApi } from '@/services/clients';
import { useUtilsStore } from '@/stores/utils-store';
import { formatDateTime } from '@/utils/time';
import AdminConfirmAction from '../components/AdminConfirmAction.vue';
import AdminReleaseNoteDialog from '../components/AdminReleaseNoteDialog.vue';

type EditorAction = { kind: 'create' } | { kind: 'show' | 'edit'; note: DtoReleaseNoteLight };
type ReleaseAction = EditorAction | { kind: 'delete'; note: DtoReleaseNoteLight };

const DUPLICATE_RELEASE = 9005;
const RELEASE_NOT_FOUND = 9001;
const { t } = useI18n();
const utilsStore = useUtilsStore();
const notes = shallowRef<DtoReleaseNoteLight[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const action = shallowRef<ReleaseAction>();
const activator = shallowRef<HTMLElement>();
const pending = ref(false);
const error = ref<'duplicate' | 'saveError' | 'deleteError'>();
let loadController: AbortController | undefined;
const mutationController = new AbortController();

const editorAction = computed(() => action.value?.kind === 'delete' ? undefined : action.value);
const editorTitle = computed(() => {
  if (editorAction.value?.kind === 'create') return 'createTitle';
  if (editorAction.value?.kind === 'edit') return 'editTitle';
  return 'description';
});

const headers = computed<DataTableHeader<DtoReleaseNoteLight>[]>(() => [
  { key: 'tag_name', title: t('adminPanel.releaseNotes.version'), sortable: false },
  {
    key: 'published_at',
    title: t('adminPanel.releaseNotes.publishedAt'),
    value: ({ published_at }) => published_at ? formatDateTime(published_at) : '',
    sortable: false,
  },
  { key: 'body', title: t('common.fields.description'), sortable: false },
  { key: 'actions', title: '', sortable: false, align: 'center' },
]);

function canChange(note: DtoReleaseNoteLight) {
  return Boolean(note.id && utilsStore.version && note.tag_name === utilsStore.version);
}

async function loadNotes() {
  loadController?.abort();
  loadController = new AbortController();
  const { signal } = loadController;
  loading.value = true;
  loadFailed.value = false;
  notes.value = [];
  try {
    const { data } = await releaseNotesApi.getProductUpdateList({ signal });
    if (!signal.aborted) notes.value = data ?? [];
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

function openAction(selected: ReleaseAction, event: Event) {
  const source = event.currentTarget;
  activator.value = source instanceof HTMLElement ? source : undefined;
  error.value = undefined;
  action.value = selected;
}

function closeAction() {
  if (pending.value) return;
  action.value = undefined;
  const source = activator.value;
  void nextTick(() => source?.focus());
}

function saveNote(body: string) {
  const selected = editorAction.value;
  if (!selected || selected.kind === 'show') return;
  const data = { body, published_at: new Date().toISOString() };
  if (selected.kind === 'create') {
    return mutateNote((signal) => adminPanelApi.createReleaseNote(data, { signal, localErrorCodes: [DUPLICATE_RELEASE] }), 'created');
  }
  const { id } = selected.note;
  if (id && canChange(selected.note)) {
    return mutateNote((signal) => adminPanelApi.updateReleaseNote(id, { id, ...data }, { signal }), 'updated');
  }
}

function deleteNote() {
  const selected = action.value;
  if (selected?.kind !== 'delete') return;
  const { id } = selected.note;
  if (id && canChange(selected.note)) {
    return mutateNote((signal) => adminPanelApi.deleteReleaseNote(id, { signal }), 'deleted');
  }
}

async function mutateNote(request: (signal: AbortSignal) => Promise<unknown>, success: 'created' | 'updated' | 'deleted') {
  if (pending.value) return;
  const { signal } = mutationController;
  pending.value = true;
  error.value = undefined;
  let alreadyDeleted = false;
  try {
    await request(signal);
  } catch (reason) {
    if (!signal.aborted) {
      const response = isAxiosError<ApierrorsDefinedError>(reason) ? reason.response : undefined;
      const code = response?.data?.code;
      alreadyDeleted = success === 'deleted' && response?.status === 404 && code === RELEASE_NOT_FOUND;
      if (!alreadyDeleted) {
        error.value = code === DUPLICATE_RELEASE ? 'duplicate' : success === 'deleted' ? 'deleteError' : 'saveError';
      }
    }
  } finally {
    pending.value = false;
  }
  if (signal.aborted || error.value) return;
  closeAction();
  if (!alreadyDeleted) toast.success(t(`adminPanel.releaseNotes.${success}`));
  void loadNotes();
}

onMounted(() => {
  void loadNotes();
  if (!utilsStore.version) void utilsStore.getVersion();
});
onScopeDispose(() => {
  loadController?.abort();
  mutationController.abort();
});
</script>

<style scoped>
.release-notes-table {
  --v-table-row-height: 48px;
  --v-table-header-height: 48px;
  font-size: 0.8125rem;
}

.release-notes-table :deep(table:has(> tbody > .v-data-table__tr)) {
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.release-notes-table :deep(.v-data-table__td),
.release-notes-table :deep(.v-data-table__th) {
  white-space: nowrap;
}

.release-notes-table :deep(.v-data-table__th) {
  font-size: 0.75rem;
  font-weight: 600;
}
</style>
