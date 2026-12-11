<template>
  <section class="project-workflow flex min-w-0 flex-col">
    <h2 class="text-xl font-medium">{{ t('projectSettings.workflow.title') }}</h2>
    <div v-if="showGuide" class="workflow-guide mx-4 mt-2 flex items-start gap-4 rounded border px-4 py-2 text-sm">
      <v-icon icon="mdi-information" color="primary" size="24" />
      <div>
        <p>{{ t('projectSettings.workflow.guide') }}</p>
        <ul class="mt-3 list-disc ps-4">
          <li>{{ t('projectSettings.workflow.unrestrictedState') }}</li>
          <li>{{ t('projectSettings.workflow.creationNodeGuide') }}</li>
          <li>{{ t('projectSettings.workflow.adminGuide') }}</li>
        </ul>
      </div>
    </div>

    <div class="min-h-0 flex-1">
      <div v-if="loading" class="grid h-full place-items-center" role="status" :aria-label="t('common.states.loading')">
        <DefaultLoader />
      </div>
      <div v-else-if="loadFailed" class="flex flex-wrap items-center gap-2 p-4">
        <span role="status">{{ t('projectSettings.states.loadFailed') }}</span>
        <v-btn variant="text" color="primary" @click="loadStates">{{ t('activities.ui.retry') }}</v-btn>
      </div>
      <ProjectWorkflowDiagram
        v-else-if="states"
        ref="diagram"
        :initial-flow="initialFlow"
        :states="states"
        :disabled="saving || !canEdit"
      />
    </div>

    <div class="flex flex-wrap justify-end gap-2 p-4">
      <v-btn color="primary" variant="outlined" width="110" height="40" :disabled="saving || !states"
        @click="diagram?.reset()">
        {{ t('projectSettings.properties.cancel') }}
      </v-btn>
      <v-btn color="primary" variant="flat" class="text-white!" width="110" height="40"
        :disabled="saving || !states || !canEdit" :loading="saving" @click="save">
        {{ t('common.actions.save') }}
      </v-btn>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import type { TypesStatesFlowGraph } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { toast } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { ProjectService } from '@/services/project.service';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByProject } from '@/utils/permissions';
import { isProjectStateGroup, PROJECT_STATE_GROUPS, type ProjectState } from '../model/project-states';
import ProjectWorkflowDiagram from './ProjectWorkflowDiagram.vue';

const props = defineProps<{
  workspaceSlug: string;
  projectKey: string;
  projectId: string;
  initialFlow?: TypesStatesFlowGraph;
}>();
const { t } = useI18n();
const { width, platform } = useDisplay();
const showGuide = computed(() => width.value >= 1024 || !(platform.value.android || platform.value.ios));
const projectStore = useProjectStore();
const workspaceStore = useWorkspaceStore();
const userStore = useUserStore();
const canEdit = computed(() => checkPermissionByProject(userStore.projectRoleName, 'project-settings'));
const saving = defineModel<boolean>('busy', { required: true });
const diagram = ref<InstanceType<typeof ProjectWorkflowDiagram>>();
const states = shallowRef<ProjectState[]>();
const loading = ref(false);
const loadFailed = ref(false);
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

async function loadStates() {
  if (loading.value || signal.aborted) return;
  loading.value = true;
  loadFailed.value = false;
  try {
    const { data } = await projectsApi.getStateList(props.workspaceSlug, props.projectId, undefined, { signal });
    if (signal.aborted) return;
    const groups = data ?? {};
    const order = [...PROJECT_STATE_GROUPS, ...Object.keys(groups).filter((key) => !isProjectStateGroup(key))];
    states.value = order.flatMap((group) => (groups[group] ?? []).filter((state): state is ProjectState => !!state.id));
  } catch {
    if (!signal.aborted) loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(loadStates);

async function save() {
  const editor = diagram.value;
  if (!editor || saving.value || !canEdit.value || signal.aborted) return;
  const { workspaceSlug, projectKey, projectId } = props;
  const requestKey = projectKey === projectStore.project?.identifier ? projectKey : projectId;
  const graph = editor.getGraph();
  saving.value = true;
  try {
    const updated = await ProjectService.updateProject(workspaceSlug, requestKey, { states_flow: graph });
    const current = projectStore.project;
    const route = projectStore.loadedProjectRoute;
    if (signal.aborted || workspaceStore.currentWorkspaceSlug !== workspaceSlug || current?.id !== projectId ||
      route?.workspaceSlug !== workspaceSlug || route.projectKey !== projectKey) return;

    const savedFlow = updated.states_flow ?? graph;
    projectStore.project = { ...current, states_flow: savedFlow };
    editor.commit(savedFlow);
    toast.success(t('projectSettings.workflow.saved'));
  } catch {
    // The response interceptor reports API errors and the graph keeps its draft.
  } finally {
    if (!signal.aborted) saving.value = false;
  }
}
</script>

<style scoped>
.project-workflow {
  height: max(390px, calc(100dvh - var(--v-layout-top) - 200px));
}

.workflow-guide {
  background-color: rgb(25 118 210 / 8%);
  border-color: rgb(25 118 210 / 25%);
}

@media (max-width: 384px) {
  .project-workflow {
    height: max(340px, calc(100dvh - var(--v-layout-top) - 220px));
  }
}
</style>
