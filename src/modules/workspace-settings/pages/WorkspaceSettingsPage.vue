<template>
  <div v-if="workspace" class="min-w-0 px-4 pb-8 pt-6 sm:pt-7">
    <h1
      class="mb-6 break-words text-[clamp(1.75rem,4vw,2.625rem)] font-normal leading-tight"
    >
      {{ t('workspaceSettings.title', { name: workspace.name ?? '' }) }}
    </h1>

    <v-tabs
      v-model="activeTab"
      :aria-label="t('selectWorkspace.settings')"
      color="icon"
      hide-slider
      class="workspace-settings-tabs mb-8"
    >
      <v-tab
        v-for="tab in tabs"
        :key="tab"
        :value="tab"
        :id="'workspace-tab-' + tab"
        :aria-controls="'workspace-panel-' + tab"
        :data-id="tabDataIds[tab]"
      >
        {{ t(`workspaceSettings.tabs.${tab}`) }}
      </v-tab>
    </v-tabs>

    <div
      v-for="tab in tabs"
      v-show="activeTab === tab"
      :id="'workspace-panel-' + tab"
      :key="tab"
      role="tabpanel"
      :aria-labelledby="'workspace-tab-' + tab"
    >
      <WorkspaceGeneralSettings
        v-if="tab === 'general'"
        :key="`general-${slug}`"
        :slug="slug"
        :workspace="workspace"
      />
      <WorkspaceMembersSettings
        v-else-if="tab === 'members'"
        :key="`members-${slug}`"
        :slug="slug"
        :workspace="workspace"
        :active="activeTab === 'members'"
      />
      <template v-else-if="tab === 'activities'">
        <WorkspaceActivitiesSettings
          v-if="activeTab === 'activities'"
          :key="`activities-${slug}`"
          :slug="slug"
        />
      </template>
      <template v-else-if="tab === 'statistics'">
        <WorkspaceStatisticsSettings
          v-if="activeTab === 'statistics'"
          :key="`statistics-${slug}`"
          :slug="slug"
        />
      </template>
      <WorkspaceIntegrationsSettings
        v-else-if="tab === 'integrations'"
        :key="`integrations-${slug}`"
        :slug="slug"
        :active="activeTab === 'integrations'"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed, ref, watch } from 'vue';
import { useTitle } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { useWorkspaceStore } from '@/stores/workspace-store';
import WorkspaceActivitiesSettings from '../components/WorkspaceActivitiesSettings.vue';
import WorkspaceGeneralSettings from '../components/WorkspaceGeneralSettings.vue';
import WorkspaceIntegrationsSettings from '../components/WorkspaceIntegrationsSettings.vue';
import WorkspaceMembersSettings from '../components/WorkspaceMembersSettings.vue';
import WorkspaceStatisticsSettings from '../components/WorkspaceStatisticsSettings.vue';

const props = defineProps<{ slug: string }>();
const { t } = useI18n();
const { workspaceInfo } = storeToRefs(useWorkspaceStore());
const workspace = computed(() =>
  workspaceInfo.value?.slug === props.slug ? workspaceInfo.value : undefined,
);
const tabs = [
  'general',
  'members',
  'activities',
  'statistics',
  'integrations',
] as const;
const activeTab = ref<(typeof tabs)[number]>('general');
const tabDataIds: Partial<Record<(typeof tabs)[number], string>> = {
  members: 'members-workspace-settings',
  integrations: 'integration-workspace-settings',
};

watch(
  () => props.slug,
  () => {
    activeTab.value = 'general';
  },
);
useTitle(
  computed(() =>
    workspace.value
      ? t('workspaceSettings.documentTitle', {
          name: workspace.value.name ?? '',
        })
      : t('common.states.loading'),
  ),
  { restoreOnUnmount: (original) => original },
);
</script>

<style scoped>
.workspace-settings-tabs {
  --v-tabs-height: 48px;
}

.workspace-settings-tabs :deep(.v-slide-group__content) {
  align-items: center;
  gap: 20px;
  padding-inline: 4px;
}

.workspace-settings-tabs :deep(.v-tab) {
  min-width: 150px;
  height: 36px;
  border-radius: 8px;
  box-shadow: var(--shadow-default);
  letter-spacing: normal;
  text-transform: none;
}

.workspace-settings-tabs :deep(.v-tab--selected) {
  background-color: rgb(var(--v-theme-border));
  box-shadow: none;
}

@media (max-width: 600px) {
  .workspace-settings-tabs :deep(.v-slide-group__content) {
    gap: 8px;
  }

  .workspace-settings-tabs :deep(.v-tab) {
    min-width: max-content;
  }
}
</style>
