<template>
  <div v-if="workspace" class="min-w-0 px-4 pb-8 pt-6 sm:pt-7">
    <h1
      class="mb-6 break-words text-[clamp(1.75rem,4vw,2.625rem)] font-normal leading-tight"
    >
      {{ t('workspaceSettings.title', { name: workspace.name ?? '' }) }}
    </h1>

    <SettingsTabs
      v-model="activeTab"
      :label="t('selectWorkspace.settings')"
      :tabs="tabItems"
      id-prefix="workspace"
    />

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
        :in-admin-panel="inAdminPanel"
      />
      <WorkspaceMembersSettings
        v-else-if="tab === 'members'"
        :key="`members-${slug}`"
        :slug="slug"
        :workspace="workspace"
        :active="activeTab === 'members'"
        :in-admin-panel="inAdminPanel"
      />
      <template v-else-if="tab === 'activities'">
        <EntityActivitiesList
          v-if="activeTab === 'activities'"
          :key="`activities-${slug}`"
          :workspace-slug="slug"
          :entity="{ type: 'workspace' }"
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
import SettingsTabs from '@/components/settings/SettingsTabs.vue';
import { EntityActivitiesList } from '@/modules/activities';
import { useWorkspaceStore } from '@/stores/workspace-store';
import WorkspaceGeneralSettings from '../components/WorkspaceGeneralSettings.vue';
import WorkspaceIntegrationsSettings from '../components/WorkspaceIntegrationsSettings.vue';
import WorkspaceMembersSettings from '../components/WorkspaceMembersSettings.vue';
import WorkspaceStatisticsSettings from '../components/WorkspaceStatisticsSettings.vue';

const props = defineProps<{ slug: string; inAdminPanel?: boolean }>();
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
const tabItems = computed(() =>
  tabs.map((tab) => ({
    value: tab,
    label: t(`workspaceSettings.tabs.${tab}`),
    dataId: tabDataIds[tab],
  })),
);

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
