<template>
  <div v-if="project?.id" class="min-w-0 px-4 pb-8 pt-6 sm:pt-7">
    <h1 class="mb-6 break-words text-[clamp(1.75rem,4vw,2.625rem)] font-normal leading-tight">
      {{ t('projectSettings.title', { name: project.name ?? '' }) }}
    </h1>

    <SettingsTabs
      :model-value="activeTab"
      :label="t('projects.settings')"
      :tabs="tabs"
      id-prefix="project-settings"
      @update:model-value="selectTab"
    />

    <div
      v-for="tab in tabs"
      v-show="activeTab === tab.value"
      :id="`project-settings-panel-${tab.value}`"
      :key="tab.value"
      :aria-labelledby="`project-settings-tab-${tab.value}`"
      role="tabpanel"
    >
      <ProjectGeneralSettings
        v-if="tab.value === 'general'"
        :key="`general:${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project="project"
      />
      <ProjectControlSettings
        v-else-if="tab.value === 'control'"
        :key="`control:${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project-key="projectKey"
        :project="project"
        :active="activeTab === 'control'"
      />
      <ProjectMembersSettings
        v-else-if="tab.value === 'members'"
        :key="`members:${workspaceSlug}:${projectKey}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project-key="projectKey"
        :project="project"
        :active="activeTab === 'members'"
      />
      <ProjectStatesSettings
        v-else-if="tab.value === 'states'"
        :key="`states:${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :active="activeTab === 'states'"
      />
      <ProjectLabelsSettings
        v-else-if="tab.value === 'labels'"
        :key="`labels:${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :active="activeTab === 'labels'"
      />
      <KeepAlive v-else-if="tab.value === 'rules'" :key="`rules:${workspaceSlug}:${projectKey}:${project.id}`">
        <ProjectRulesSettings
          v-if="activeTab === 'rules'"
          :workspace-slug="workspaceSlug"
          :project-id="project.id"
          :project-key="projectKey"
        />
      </KeepAlive>
      <template v-else-if="tab.value === 'activities'">
        <EntityActivitiesList
          v-if="activeTab === 'activities'"
          :key="`activities:${workspaceSlug}:${project.id}`"
          :workspace-slug="workspaceSlug"
          :entity="{ type: 'project', id: project.id, identifier: project.identifier ?? projectKey }"
        />
      </template>
      <template v-else-if="tab.value === 'templates'">
        <ProjectIssueTemplatesSettings
          v-if="activeTab === 'templates'"
          :key="`templates:${workspaceSlug}:${project.id}`"
          v-model:dirty="templateDirty"
          v-model:busy="templateBusy"
          :workspace-slug="workspaceSlug"
          :project-id="project.id"
          :project-identifier="project.identifier ?? projectKey"
        />
      </template>
      <ProjectPropertiesSettings
        v-else-if="tab.value === 'properties'"
        :key="`properties:${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project-key="projectKey"
        :active="activeTab === 'properties'"
      />
      <template v-else-if="tab.value === 'workflow'">
        <ProjectWorkflowSettings
          v-if="activeTab === 'workflow'"
          :key="`workflow:${workspaceSlug}:${projectKey}:${project.id}`"
          v-model:busy="workflowBusy"
          :workspace-slug="workspaceSlug"
          :project-key="projectKey"
          :project-id="project.id"
          :initial-flow="project.states_flow"
        />
      </template>
      <template v-else-if="tab.value === 'dictionaries'">
        <ProjectDictionariesSettings
          v-if="activeTab === 'dictionaries'"
          :key="`dictionaries:${workspaceSlug}:${project.id}`"
          :workspace-slug="workspaceSlug"
          :project-id="project.id"
        />
      </template>
      <p v-else class="text-sm text-medium-emphasis">
        {{ t('projectSettings.placeholder') }}
      </p>
    </div>
    <v-dialog
      :model-value="!!confirmDiscard"
      :aria-label="t('projectSettings.templates.discardTitle')"
      max-width="550"
      @update:model-value="(open) => { if (!open) finishDiscard(false); }"
    >
      <v-card rounded="xl">
        <v-card-title class="whitespace-normal">{{ t('projectSettings.templates.discardTitle') }}</v-card-title>
        <v-card-text>{{ t('projectSettings.templates.discardText') }}</v-card-text>
        <v-card-actions class="flex-wrap justify-end gap-y-2">
          <v-btn variant="outlined" color="primary" height="40" min-width="180" @click="finishDiscard(false)">
            {{ t('projectSettings.templates.backToTemplate') }}
          </v-btn>
          <v-btn variant="flat" color="primary" height="40" min-width="180" @click="finishDiscard(true)">
            {{ t('common.actions.close') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
  <PageLoader v-else />
</template>

<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { computed, defineAsyncComponent, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import PageLoader from '@/components/loaders/PageLoader.vue';
import SettingsTabs from '@/components/settings/SettingsTabs.vue';
import { EntityActivitiesList } from '@/modules/activities';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import ProjectGeneralSettings from '../components/ProjectGeneralSettings.vue';
import ProjectControlSettings from '../components/ProjectControlSettings.vue';
import ProjectMembersSettings from '../components/ProjectMembersSettings.vue';
import ProjectStatesSettings from '../components/ProjectStatesSettings.vue';
import ProjectLabelsSettings from '../components/ProjectLabelsSettings.vue';
import ProjectRulesSettings from '../components/ProjectRulesSettings.vue';
import ProjectIssueTemplatesSettings from '../components/ProjectIssueTemplatesSettings.vue';
import ProjectPropertiesSettings from '../components/ProjectPropertiesSettings.vue';

const ProjectWorkflowSettings = defineAsyncComponent({
  loader: () => import('../components/ProjectWorkflowSettings.vue'),
  loadingComponent: PageLoader,
});
const ProjectDictionariesSettings = defineAsyncComponent({
  loader: () => import('../components/dictionaries/ProjectDictionariesSettings.vue'),
  loadingComponent: PageLoader,
});

const props = defineProps<{ workspaceSlug: string; projectKey: string }>();
const { t } = useI18n();
const { project: loadedProject, loadedProjectRoute } = storeToRefs(useProjectStore());
const { currentWorkspaceSlug } = storeToRefs(useWorkspaceStore());
const { projectRoleName } = storeToRefs(useUserStore());

const project = computed(() => {
  const info = loadedProject.value;
  if (
    currentWorkspaceSlug.value === props.workspaceSlug &&
    loadedProjectRoute.value?.workspaceSlug === props.workspaceSlug &&
    loadedProjectRoute.value.projectKey === props.projectKey
  ) {
    return info;
  }
});

const tabKeys = [
  'general',
  'control',
  'members',
  'states',
  'labels',
  'rules',
  'activities',
  'templates',
  'properties',
  'workflow',
  'dictionaries',
] as const;
type ProjectSettingsTab = (typeof tabKeys)[number];
const activeTab = ref<ProjectSettingsTab>('general');
const templateDirty = ref(false);
const templateBusy = ref(false);
const workflowBusy = ref(false);
const confirmDiscard = shallowRef<(confirmed: boolean) => void>();
const tabs = computed(() =>
  tabKeys
    .filter((tab) =>
      tab !== 'properties' && tab !== 'dictionaries' ||
      projectRoleName.value === 'lead' || projectRoleName.value === 'admin',
    )
    .map((value) => ({ value, label: t(`projectSettings.tabs.${value}`) })),
);

function confirmSettingsExit() {
  if (workflowBusy.value) return false;
  if (activeTab.value !== 'templates') return true;
  if (templateBusy.value) return false;
  if (!templateDirty.value) return true;

  return new Promise<boolean>((resolve) => {
    confirmDiscard.value?.(false);
    confirmDiscard.value = resolve;
  });
}

function finishDiscard(confirmed: boolean) {
  const resolve = confirmDiscard.value;
  confirmDiscard.value = undefined;
  resolve?.(confirmed);
}

async function selectTab(tab: ProjectSettingsTab) {
  if (tab !== activeTab.value && await confirmSettingsExit()) activeTab.value = tab;
}

onBeforeRouteLeave(confirmSettingsExit);
onBeforeRouteUpdate((to, from) => {
  if (to.params.workspace === from.params.workspace && to.params.project === from.params.project) return true;
  return confirmSettingsExit();
});
onScopeDispose(() => finishDiscard(false));

watch([() => props.workspaceSlug, () => project.value?.id], () => {
  finishDiscard(false);
  templateDirty.value = false;
  templateBusy.value = false;
  workflowBusy.value = false;
  activeTab.value = 'general';
});
useTitle(computed(() =>
  project.value
    ? t('projectSettings.documentTitle', { name: project.value.name ?? '' })
    : t('common.states.loading'),
), { restoreOnUnmount: (original) => original });
</script>
