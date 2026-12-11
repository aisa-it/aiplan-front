<template>
  <section class="min-w-0 px-4 pt-3">
    <header class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-2xl font-semibold">{{ t('projectSettings.tabs.dictionaries') }}</h2>
      <v-btn ref="createButton" prepend-icon="mdi-plus" variant="flat" color="primary" class="text-white!" height="40"
        :disabled="disabled" @click="openDialog($event, { type: 'create' })">
        {{ t('common.actions.create') }}
      </v-btn>
    </header>

    <div v-if="loadFailed" class="mb-3 flex flex-wrap items-center gap-2">
      <span role="status">{{ t('projectSettings.properties.loadFailed') }}</span>
      <v-btn color="primary" variant="text" @click="revision++">{{ t('activities.ui.retry') }}</v-btn>
    </div>
    <div v-if="loading && !dictionaries.length" class="flex justify-center py-8" role="status"
      :aria-label="t('common.states.loading')">
      <DefaultLoader />
    </div>
    <p v-else-if="!dictionaries.length && !loadFailed" class="text-medium-emphasis">
      {{ t('projectSettings.dictionaries.empty') }}
    </p>
    <ul class="m-0 grid list-none gap-2 p-0" :aria-busy="loading || pending">
      <li v-for="item in dictionaries" :key="item.id"
        class="flex min-w-0 items-center gap-2 rounded-lg border border-border p-3 sm:p-4">
        <button type="button" class="min-w-0 flex-1 text-start [overflow-wrap:anywhere]" :disabled="disabled"
          @click="openDialog($event, { type: 'rows', item })">
          <span class="block text-lg font-medium leading-tight">{{ item.name }}</span>
          <span class="block text-xs text-medium-emphasis">
            {{ t('projectSettings.dictionaries.rowsCount', { count: item.rows_count ?? 0 }) }}
          </span>
        </button>
        <div class="flex shrink-0">
          <v-btn icon variant="text" color="icon" size="32" :disabled="disabled"
            :aria-label="t('projectSettings.dictionaries.rows')" @click="openDialog($event, { type: 'rows', item })">
            <v-icon icon="mdi-format-list-bulleted" size="20" />
            <v-tooltip activator="parent" :text="t('projectSettings.dictionaries.rows')" />
          </v-btn>
          <v-btn icon variant="text" color="icon" size="32" :disabled="disabled"
            :aria-label="t('projectSettings.dictionaries.rename')" @click="openDialog($event, { type: 'rename', item })">
            <EditIcon :width="24" :height="24" />
            <v-tooltip activator="parent" :text="t('projectSettings.dictionaries.rename')" />
          </v-btn>
          <v-btn icon variant="text" color="error" size="32" :disabled="disabled"
            :aria-label="t('common.actions.delete')" @click="openDialog($event, { type: 'delete', item })">
            <BinIcon :width="24" :height="24" color="currentColor" />
            <v-tooltip activator="parent" :text="t('common.actions.delete')" />
          </v-btn>
        </div>
      </li>
    </ul>

    <v-dialog v-if="dialog?.type === 'create' || dialog?.type === 'rename'" :model-value="true"
      :aria-label="formTitle" :persistent="pending" max-width="400"
      @update:model-value="(open) => { if (!open) closeDialog(); }">
      <v-card rounded="xl">
        <v-form :disabled="pending" @submit.prevent="save">
          <v-card-title class="flex items-center justify-between gap-2 whitespace-normal text-lg font-semibold">
            {{ formTitle }}
            <v-btn icon="mdi-close" variant="text" color="icon" size="32" :aria-label="t('common.actions.close')"
              :disabled="pending" @click="closeDialog" />
          </v-card-title>
          <v-card-text>
            <v-text-field v-model="name" :label="t('projectSettings.dictionaries.name')" autofocus density="compact"
              :rules="[(value: string) => !!value?.trim() || t('projectSettings.dictionaries.nameRequired')]"
              hide-details="auto" validate-on="blur" />
            <p v-if="mutationError" class="mt-2 text-sm text-error" role="status">{{ mutationError }}</p>
          </v-card-text>
          <v-card-actions class="flex-wrap justify-end gap-y-2">
            <v-btn variant="outlined" color="primary" height="40" min-width="110" :disabled="pending" @click="closeDialog">
              {{ t('projectSettings.properties.cancel') }}
            </v-btn>
            <v-btn variant="flat" color="primary" class="text-white!" height="40" min-width="110" type="submit"
              :disabled="pending || !name.trim()" :loading="pending">
              {{ t(dialog.type === 'rename' ? 'common.actions.save' : 'common.actions.create') }}
            </v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>
    <DictionaryConfirmDialog
      v-else-if="dialog?.type === 'delete'"
      :title="t('projectSettings.dictionaries.deleteTitle')"
      :message="t('projectSettings.dictionaries.deleteWarning', { name: dialog.item.name })"
      :action="t('common.actions.delete')" color="error" :pending="pending" :error="mutationError"
      @close="closeDialog" @confirm="remove(dialog.item)"
    />
    <DictionaryRowsDialog
      v-else-if="dialog?.type === 'rows'"
      :workspace-slug="workspaceSlug" :project-id="projectId" :dictionary="dialog.item"
      @close="closeDialog" @changed="revision++"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import EditIcon from '@/components/icons/EditIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import {
  DICTIONARY_IN_USE, dictionaryErrorCode, projectDictionaries, type ProjectDictionary,
} from '@/services/project-dictionaries.service';
import { useUserStore } from '@/stores/user-store';
import DictionaryConfirmDialog from './DictionaryConfirmDialog.vue';
import DictionaryRowsDialog from './DictionaryRowsDialog.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string }>();
const { t } = useI18n();
const userStore = useUserStore();
const allowed = computed(() => userStore.projectRoleName === 'lead' || userStore.projectRoleName === 'admin');
const scope = [props.workspaceSlug, props.projectId] as const;
const dictionaries = shallowRef<ProjectDictionary[]>([]);
const revision = ref(0);
const loading = ref(false);
const loadFailed = ref(false);
const pending = ref(false);
const mutationError = ref('');
const name = ref('');
let disposed = false;
onScopeDispose(() => { disposed = true; });

type Dialog = { type: 'create' } | { type: 'rename' | 'rows' | 'delete'; item: ProjectDictionary };
const dialog = shallowRef<Dialog>();
const formTitle = computed(() => t(dialog.value?.type === 'rename'
  ? 'projectSettings.dictionaries.renameTitle' : 'projectSettings.dictionaries.createTitle'));
const disabled = computed(() => !allowed.value || loading.value || pending.value);
const createButton = useTemplateRef<{ $el: HTMLElement }>('createButton');
let dialogActivator: HTMLElement | undefined;

watch([dialog, disabled], ([currentDialog, blocked]) => {
  if (currentDialog || blocked || !dialogActivator) return;
  const target = dialogActivator.isConnected ? dialogActivator : createButton.value?.$el;
  dialogActivator = undefined;
  if (target && target.ownerDocument.activeElement === target.ownerDocument.body) {
    target.focus({ preventScroll: true });
  }
}, { flush: 'post' });

watch([revision, allowed], async ([_revision, canManage], _previous, onCleanup) => {
  if (!canManage) return;
  const request = new AbortController();
  onCleanup(() => request.abort());
  loading.value = true;
  loadFailed.value = false;
  try {
    const data = await projectDictionaries.list(...scope, request.signal);
    if (!request.signal.aborted) dictionaries.value = data;
  } catch {
    if (!request.signal.aborted) loadFailed.value = true;
  } finally {
    if (!request.signal.aborted) loading.value = false;
  }
}, { immediate: true });

function openDialog(event: MouseEvent, next: Dialog) {
  if (disabled.value) return;
  dialogActivator = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
  name.value = next.type === 'rename' ? next.item.name : '';
  mutationError.value = '';
  dialog.value = next;
}

function closeDialog() {
  if (!pending.value) dialog.value = undefined;
}

async function mutate(request: () => Promise<unknown>, message: string, fallback: string) {
  if (pending.value || !allowed.value || disposed) return;
  pending.value = true;
  mutationError.value = '';
  try {
    await request();
    if (disposed) return;
    dialog.value = undefined;
    toast.success(message);
    revision.value++;
  } catch (error) {
    if (!disposed) mutationError.value = dictionaryErrorCode(error) === DICTIONARY_IN_USE
      ? t('projectSettings.dictionaries.dictionaryInUse') : fallback;
  } finally {
    pending.value = false;
  }
}

function save() {
  const action = dialog.value;
  const value = name.value.trim();
  if (!value) return;
  if (action?.type === 'create') {
    return mutate(() => projectDictionaries.create(...scope, value),
      t('projectSettings.dictionaries.created'), t('projectSettings.properties.saveFailed'));
  }
  if (action?.type === 'rename') {
    return mutate(() => projectDictionaries.rename(...scope, action.item.id, value),
      t('projectSettings.dictionaries.renamed'), t('projectSettings.properties.saveFailed'));
  }
}

function remove(item: ProjectDictionary) {
  return mutate(() => projectDictionaries.remove(...scope, item.id),
    t('projectSettings.dictionaries.dictionaryDeleted'), t('projectSettings.properties.deleteFailed'));
}
</script>
