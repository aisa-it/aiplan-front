<template>
  <section class="min-w-0 pt-3">
    <h2 class="text-lg font-semibold">{{ t('projectSettings.tabs.labels') }}</h2>
    <p class="mt-1 mb-4 text-sm">{{ t('projectSettings.labels.hint') }}</p>
    <v-btn color="primary" variant="outlined" height="40" :disabled="actionsDisabled"
      aria-haspopup="dialog" @click="openDialog($event, { type: 'create' })">
      {{ t('projectSettings.labels.add') }}
    </v-btn>

    <div v-if="loadFailed" class="my-4 flex flex-wrap items-center gap-2">
      <span role="status">{{ t('projectSettings.labels.loadFailed') }}</span>
      <v-btn variant="text" color="primary" @click="reload">{{ t('activities.ui.retry') }}</v-btn>
    </div>
    <div v-if="loading && !tags.length" class="flex justify-center py-8" role="status" :aria-label="t('common.states.loading')">
      <DefaultLoader />
    </div>

    <ul class="mt-4 grid list-none gap-4 p-0" :aria-busy="loading || pending">
      <li v-for="tag in tags" :key="tag.id"
        class="flex min-w-0 items-center gap-4 rounded-lg border border-border p-4">
        <span class="size-5 shrink-0 rounded-full" :style="{ backgroundColor: getThemeColor(tag.color) }" aria-hidden="true" />
        <h3 class="min-w-0 flex-1 text-sm leading-5 font-medium [overflow-wrap:anywhere]">{{ tag.name }}</h3>
        <div class="flex shrink-0">
          <v-btn
            icon variant="text" color="icon" size="32"
            :aria-label="t('common.actions.edit')"
            :disabled="actionsDisabled"
            aria-haspopup="dialog"
            @click="openDialog($event, { type: 'edit', tag })"
          >
            <EditIcon :width="24" :height="24" />
            <v-tooltip activator="parent" :text="t('common.actions.edit')" />
          </v-btn>
          <v-btn
            icon variant="text" color="error" size="32"
            :aria-label="t('common.actions.delete')"
            :disabled="actionsDisabled"
            aria-haspopup="dialog"
            @click="openDialog($event, { type: 'delete', tag })"
          >
            <BinIcon :width="24" :height="24" color="currentColor" />
            <v-tooltip activator="parent" :text="t('common.actions.delete')" />
          </v-btn>
        </div>
      </li>
    </ul>

    <ProjectLabelFormDialog
      v-if="dialog && dialog.type !== 'delete'"
      :tag="dialog.type === 'edit' ? dialog.tag : undefined"
      :pending="pending"
      @close="cancelDialog"
      @submit="saveTag"
    />
    <v-dialog
      v-if="dialog?.type === 'delete'"
      :model-value="true"
      :aria-label="t('projectSettings.labels.deleteTitle')"
      :persistent="pending"
      max-width="640"
      @update:model-value="(open) => { if (!open) cancelDialog(); }"
    >
      <v-card rounded="xl">
        <v-card-title>{{ t('projectSettings.labels.deleteTitle') }}</v-card-title>
        <v-card-text>
          <i18n-t keypath="projectSettings.labels.deleteQuestion" scope="global" tag="p" class="[overflow-wrap:anywhere]">
            <template #name><b>"{{ dialog.tag.name }}"</b></template>
          </i18n-t>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn color="primary" variant="outlined" height="40" min-width="110"
            :disabled="pending" @click="cancelDialog">
            {{ t('common.actions.cancel') }}
          </v-btn>
          <v-btn color="error" variant="flat" class="text-white!" height="40" min-width="110"
            :disabled="pending" :loading="pending" @click="deleteTag(dialog.tag.id)">
            {{ t('common.actions.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoLabelLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import EditIcon from '@/components/icons/EditIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByProject } from '@/utils/permissions';
import { useProjectPalette } from '../composables/useProjectPalette';
import ProjectLabelFormDialog from './ProjectLabelFormDialog.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string; active: boolean }>();
const { t } = useI18n();
const { getThemeColor } = useProjectPalette();
const userStore = useUserStore();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

type ProjectLabel = DtoLabelLight & { id: string };
type LabelDialog = { type: 'create' } | { type: 'edit' | 'delete'; tag: ProjectLabel };
const tags = shallowRef<ProjectLabel[]>([]);
const dialog = ref<LabelDialog>();
let dialogActivator: HTMLElement | undefined;
const pending = ref(false);
const loading = ref(false);
const loadFailed = ref(false);
const revision = ref(0);
const reload = () => revision.value++;
const actionsDisabled = computed(() =>
  pending.value || loading.value || loadFailed.value ||
  !checkPermissionByProject(userStore.projectRoleName, 'project-settings'),
);

function openDialog(event: MouseEvent, action: LabelDialog) {
  dialogActivator = event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined;
  dialog.value = action;
}

async function cancelDialog() {
  if (pending.value) return;
  const activator = dialogActivator;
  dialogActivator = undefined;
  dialog.value = undefined;
  await nextTick();
  if (props.active && !dialog.value && activator?.isConnected) {
    activator.focus({ preventScroll: true });
  }
}

watch([() => props.active, revision], async ([active], _previous, onCleanup) => {
  if (!active) {
    loading.value = false;
    return;
  }
  const request = new AbortController();
  onCleanup(() => request.abort());
  loading.value = true;
  loadFailed.value = false;
  try {
    const { data } = await projectsApi.getIssueLabelList(
      props.workspaceSlug, props.projectId, undefined, { signal: request.signal },
    );
    if (!request.signal.aborted) {
      tags.value = (data ?? []).filter((tag): tag is ProjectLabel => !!tag.id);
    }
  } catch {
    if (!request.signal.aborted) loadFailed.value = true;
  } finally {
    if (!request.signal.aborted) loading.value = false;
  }
}, { immediate: true });

async function mutate(request: () => Promise<unknown>, message: string) {
  if (!props.active || actionsDisabled.value || signal.aborted) return;
  pending.value = true;
  try {
    await request();
    if (signal.aborted) return;
    dialog.value = undefined;
    dialogActivator = undefined;
    toast.success(message);
    reload();
  } catch {
    // The response interceptor surfaces API errors while the dialog keeps its draft.
  } finally {
    pending.value = false;
  }
}

function saveTag(tag: { name: string; color: string }) {
  const action = dialog.value;
  const { workspaceSlug, projectId } = props;
  if (action?.type === 'create') {
    return mutate(
      () => projectsApi.createIssueLabel(workspaceSlug, projectId, tag, { signal }),
      t('projectSettings.labels.created'),
    );
  }
  if (action?.type === 'edit') {
    return mutate(
      () => projectsApi.updateIssueLabel(workspaceSlug, projectId, action.tag.id, tag, { signal }),
      t('projectSettings.labels.updated'),
    );
  }
}

function deleteTag(id: string) {
  return mutate(
    () => projectsApi.deleteIssueLabel(props.workspaceSlug, props.projectId, id, { signal }),
    t('projectSettings.labels.deleted'),
  );
}
</script>
