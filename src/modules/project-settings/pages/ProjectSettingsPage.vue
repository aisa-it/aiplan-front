<template>
  <div v-if="project?.id" class="min-w-0 px-4 pb-8 pt-6 sm:pt-7">
    <h1 class="mb-6 break-words text-[clamp(1.75rem,4vw,2.625rem)] font-normal leading-tight">
      {{ t('projectSettings.title', { name: project.name ?? '' }) }}
    </h1>

    <SettingsTabs
      v-model="activeTab"
      :label="t('projects.settings')"
      :tabs="tabs"
      id-prefix="project-settings"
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
        :key="`${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project="project"
      />
      <ProjectControlSettings
        v-else-if="tab.value === 'control'"
        :key="`${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project-key="projectKey"
        :project="project"
        :active="activeTab === 'control'"
      />
      <ProjectMembersSettings
        v-else-if="tab.value === 'members'"
        :key="`${workspaceSlug}:${projectKey}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :project-key="projectKey"
        :project="project"
        :active="activeTab === 'members'"
      />
      <ProjectStatesSettings
        v-else-if="tab.value === 'states'"
        :key="`${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :active="activeTab === 'states'"
      />
      <ProjectLabelsSettings
        v-else-if="tab.value === 'labels'"
        :key="`${workspaceSlug}:${project.id}`"
        :workspace-slug="workspaceSlug"
        :project-id="project.id"
        :active="activeTab === 'labels'"
      />
      <KeepAlive v-else-if="tab.value === 'rules'" :key="`${workspaceSlug}:${projectKey}:${project.id}`">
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
          :key="`${workspaceSlug}:${project.id}`"
          :workspace-slug="workspaceSlug"
          :entity="{ type: 'project', id: project.id, identifier: project.identifier ?? projectKey }"
        />
      </template>
      <p v-else class="text-sm text-medium-emphasis">
        {{ t('projectSettings.placeholder') }}
      </p>
    </div>
  </div>
  <PageLoader v-else />
</template>

<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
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
const activeTab = ref<(typeof tabKeys)[number]>('general');
const tabs = computed(() =>
  tabKeys
    .filter((tab) =>
      tab !== 'properties' && tab !== 'dictionaries' ||
      projectRoleName.value === 'lead' || projectRoleName.value === 'admin',
    )
    .map((value) => ({ value, label: t(`projectSettings.tabs.${value}`) })),
);

watch([() => props.workspaceSlug, () => project.value?.id], () => {
  activeTab.value = 'general';
});
useTitle(computed(() =>
  project.value
    ? t('projectSettings.documentTitle', { name: project.value.name ?? '' })
    : t('common.states.loading'),
), { restoreOnUnmount: (original) => original });
</script>
