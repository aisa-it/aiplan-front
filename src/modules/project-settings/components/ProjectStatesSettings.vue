<template>
  <section class="min-w-0 pt-3">
    <h2 class="text-lg font-semibold">{{ t('projectSettings.tabs.states') }}</h2>
    <p class="mt-1 mb-4 text-sm">{{ t('projectSettings.states.hint') }}</p>

    <div v-if="loadFailed" class="my-4 flex flex-wrap items-center gap-2">
      <span role="status">{{ t('projectSettings.states.loadFailed') }}</span>
      <v-btn variant="text" color="primary" @click="reload">
        {{ t('activities.ui.retry') }}
      </v-btn>
    </div>
    <div v-if="loading && !states" class="flex justify-center py-8" role="status" :aria-label="t('common.states.loading')">
      <DefaultLoader />
    </div>

    <div v-if="states" class="project-state-groups grid gap-6 pr-3" :aria-busy="loading || !!pending">
      <section v-for="group in groups" :key="group.key">
        <div class="mb-2 flex items-center justify-between gap-2">
          <h3 class="text-base">{{ group.label }}</h3>
          <v-btn
            height="40" min-width="94" variant="outlined" color="primary"
            :disabled="actionsDisabled"
            @click="dialog = { type: 'create', group: group.knownGroup }"
          >
            {{ t('common.actions.add') }}
          </v-btn>
        </div>
        <ProjectStateGroupList
          :states="group.states"
          :sortable-group="!!group.knownGroup"
          :disabled="actionsDisabled"
          @edit="dialog = { type: 'edit', state: $event }"
          @remove="dialog = { type: 'delete', state: $event }"
          @reorder="reorderState"
        />
      </section>
    </div>

    <ProjectStateFormDialog
      v-if="dialog && dialog.type !== 'delete'"
      :state="dialog.type === 'edit' ? dialog.state : undefined"
      :group="dialog.type === 'create' ? dialog.group : undefined"
      :pending="!!pending"
      @close="dialog = undefined"
      @submit="saveState"
    />

    <v-dialog
      v-if="dialog?.type === 'delete'"
      :model-value="true"
      :aria-label="t('projectSettings.states.deleteTitle')"
      :persistent="!!pending"
      max-width="640"
      @update:model-value="(open) => { if (!open) dialog = undefined; }"
    >
      <v-card rounded="xl">
        <v-card-title>{{ t('projectSettings.states.deleteTitle') }}</v-card-title>
        <v-card-text>
          <i18n-t keypath="projectSettings.states.deleteQuestion" scope="global" tag="p" class="break-words">
            <template #name><b>"{{ dialog.state.name }}"</b></template>
          </i18n-t>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn
            color="primary" variant="outlined" height="40" min-width="100"
            :disabled="!!pending"
            @click="dialog = undefined"
          >
            {{ t('common.actions.cancel') }}
          </v-btn>
          <v-btn
            color="error" variant="flat" height="40" min-width="100"
            :loading="pending === 'delete'"
            @click="deleteState(dialog.state.id)"
          >
            {{ t('common.actions.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoStateLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { toast } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { checkPermissionByProject } from '@/utils/permissions';
import {
  isProjectStateGroup,
  PROJECT_STATE_GROUPS,
  type ProjectState,
  type ProjectStateDraft,
  type ProjectStateGroup,
} from '../model/project-states';
import ProjectStateFormDialog from './ProjectStateFormDialog.vue';
import ProjectStateGroupList from './ProjectStateGroupList.vue';

const props = defineProps<{ workspaceSlug: string; projectId: string; active: boolean }>();
const { t } = useI18n();
const userStore = useUserStore();
const actionController = new AbortController();
const { signal } = actionController;
onScopeDispose(() => actionController.abort());

const states = shallowRef<Record<string, DtoStateLight[]>>();
const loading = ref(false);
const loadFailed = ref(false);
const revision = ref(0);
const reload = () => revision.value++;

const groups = computed(() => {
  const source = states.value ?? {};
  const extraGroups = Object.keys(source).filter((key) => !isProjectStateGroup(key));
  return [...PROJECT_STATE_GROUPS, ...extraGroups].map((key) => {
    const knownGroup = isProjectStateGroup(key) ? key : undefined;
    return {
      key,
      knownGroup,
      label: knownGroup ? t(`projectSettings.states.groups.${knownGroup}`) : t('projectSettings.states.ungrouped'),
      states: (source[key] ?? []).filter((state): state is ProjectState => !!state.id),
    };
  });
});

watch([() => props.active, revision], async ([active], _old, onCleanup) => {
  if (!active) {
    loading.value = false;
    return;
  }
  const controller = new AbortController();
  onCleanup(() => controller.abort());
  loading.value = true;
  loadFailed.value = false;
  try {
    const { data } = await projectsApi.getStateList(
      props.workspaceSlug, props.projectId, undefined, { signal: controller.signal },
    );
    if (!controller.signal.aborted) states.value = data ?? {};
  } catch {
    if (!controller.signal.aborted) loadFailed.value = true;
  } finally {
    if (!controller.signal.aborted) loading.value = false;
  }
}, { immediate: true });

type StateDialog = { type: 'create'; group?: ProjectStateGroup }
  | { type: 'edit' | 'delete'; state: ProjectState };
type StateAction = StateDialog['type'] | 'reorder';
const dialog = ref<StateDialog>();
const pending = ref<StateAction>();
const actionsDisabled = computed(() =>
  !!pending.value || loading.value || loadFailed.value ||
  !checkPermissionByProject(userStore.projectRoleName, 'project-settings'),
);

async function mutate(action: StateAction, request: () => Promise<unknown>, message: string) {
  if (!props.active || actionsDisabled.value || signal.aborted) return;
  pending.value = action;
  try {
    await request();
    if (signal.aborted) return;
    dialog.value = undefined;
    toast.success(message);
    reload();
  } catch {
    // The response interceptor surfaces API errors while the dialog keeps its draft.
  } finally {
    pending.value = undefined;
  }
}

function saveState(draft: ProjectStateDraft) {
  const form = dialog.value;
  const { workspaceSlug, projectId } = props;
  if (form?.type === 'create') {
    return mutate('create',
      () => projectsApi.createState(workspaceSlug, projectId, draft, { signal }),
      t('projectSettings.states.created'),
    );
  }
  if (form?.type === 'edit') {
    return mutate('edit',
      () => projectsApi.updateState(workspaceSlug, projectId, form.state.id, draft, { signal }),
      t('projectSettings.states.updated'),
    );
  }
}

function deleteState(stateId: string) {
  return mutate('delete',
    () => projectsApi.deleteState(props.workspaceSlug, props.projectId, stateId, { signal }),
    t('projectSettings.states.deleted'),
  );
}

function reorderState(stateId: string, position: number) {
  return mutate('reorder',
    () => projectsApi.updateState(props.workspaceSlug, props.projectId, stateId, { group_seq_id: position }, { signal }),
    t('projectSettings.states.reordered'),
  );
}
</script>

<style scoped>
@media (min-width: 768px) {
  .project-state-groups {
    max-height: max(240px, calc(100dvh - 340px));
    overflow: auto;
  }
}
</style>
