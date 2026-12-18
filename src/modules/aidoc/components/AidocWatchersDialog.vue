<template>
  <v-dialog
    :model-value="!!target"
    :aria-labelledby="titleId"
    width="600"
    max-width="calc(100% - 32px)"
    persistent
  >
    <v-card v-if="target">
      <v-card-title class="d-flex align-center justify-space-between">
        <h2 :id="titleId" class="aidoc-watchers-title">{{ t('aidoc.watchers') }}</h2>
        <v-btn
          icon
          variant="text"
          color="icon"
          size="small"
          :aria-label="t('common.actions.close')"
          :disabled="saving"
          @click="target = null"
        ><CloseIcon /></v-btn>
      </v-card-title>

      <v-card-text v-if="loading" class="text-center">
        <DefaultLoader :aria-label="t('common.states.loading')" />
      </v-card-text>
      <v-card-text v-else-if="!document" role="alert">
        {{ t('aidoc.loadWatchersError') }}
      </v-card-text>
      <v-card-text v-else>
        <WorkspaceWatchersSelect
          :model-value="watchers"
          :workspace-slug="target.workspaceSlug"
          :current-user="userStore.user"
          :label="t('aidoc.watcher')"
          :name-for-user="userName"
          :disabled="!canChangeWatchers"
          :saving="saving"
          order-by="id"
          @update:model-value="updateWatchers"
        />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
export type AidocWatchersTarget = {
  workspaceSlug: string;
  docId: string;
};
</script>

<script setup lang="ts">
import { computed, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoDoc, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import WorkspaceWatchersSelect from '@/components/selects/WorkspaceWatchersSelect.vue';
import { toast } from '@/modules/toast';
import { docsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { defineRole } from '@/utils/permissions';

const target = defineModel<AidocWatchersTarget | null>({ required: true });
const { t } = useI18n();
const titleId = useId();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const document = shallowRef<DtoDoc>();
const watchers = ref<DtoUserLight[]>([]);
const loading = ref(false);
const saving = ref(false);
let requestSignal: AbortSignal | undefined;

const canChangeWatchers = computed(() => {
  const userId = userStore.user?.id;
  if (!document.value || !userId || target.value?.workspaceSlug !== workspaceStore.currentWorkspaceSlug) {
    return false;
  }
  return document.value.author?.id === userId ||
    defineRole(workspaceStore.meInWorkspace.role ?? 0) === 'admin';
});

watch(target, async (selection, _, onCleanup) => {
  document.value = undefined;
  watchers.value = [];
  loading.value = !!selection;
  saving.value = false;
  if (!selection) return;

  const controller = new AbortController();
  const { signal } = controller;
  requestSignal = signal;
  onCleanup(() => controller.abort());
  try {
    const { data } = await docsApi.getDoc(selection.workspaceSlug, selection.docId, { signal });
    if (signal.aborted) return;
    document.value = data;
    watchers.value = documentWatchers(data);
  } catch {
    // The response interceptor reports the error.
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}, { immediate: true });

function documentWatchers(doc: DtoDoc, known: DtoUserLight[] = []) {
  const details = doc.watchers ?? [];
  const usersById = new Map([...known, ...details].map((user) => [user.id, user]));
  const ids = doc.watcher_ids ?? details.flatMap((user) => user.id ? [user.id] : []);
  return [...new Set(ids)].map((id) => usersById.get(id) ?? { id });
}

function userName(user: DtoUserLight) {
  return [
    user.last_name?.trim(),
    user.first_name?.trim(),
    user.is_active === false ? `(${t('common.states.blocked')})` : undefined,
  ].filter(Boolean).join(' ') || user.email || t('projectSettings.control.noMember');
}

async function updateWatchers(users: DtoUserLight[]) {
  const selection = target.value;
  const signal = requestSignal;
  if (!selection || !signal || signal.aborted || !canChangeWatchers.value || saving.value) return;

  const previous = watchers.value;
  const unique = new Map(users.flatMap((user) => user.id ? [[user.id, user] as const] : []));
  const ids = [...unique.keys()];
  if (ids.length === previous.length && previous.every((user) => user.id && unique.has(user.id))) return;

  watchers.value = [...unique.values()];
  saving.value = true;
  try {
    const { data } = await docsApi.updateDoc(selection.workspaceSlug, selection.docId, {
      doc: JSON.stringify({ watcher_list: ids }),
    });
    if (signal.aborted || target.value !== selection) return;

    if (data?.watcher_ids || data?.watchers) {
      watchers.value = documentWatchers(data, watchers.value);
    }
    toast.success();
  } catch {
    if (!signal.aborted && target.value === selection) watchers.value = previous;
  } finally {
    if (!signal.aborted && target.value === selection) saving.value = false;
  }
}
</script>

<style scoped>
.aidoc-watchers-title {
  font-size: 20px;
  font-weight: 700;
}
</style>
