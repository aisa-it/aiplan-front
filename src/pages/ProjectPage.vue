<template>
  <div
    class="flex h-[calc(100dvh-var(--v-layout-top))] min-h-0 flex-col overflow-hidden"
  >
    <div class="flex justify-between min-w-0 items-center px-4 py-3">
      <div
        class="min-w-0 max-w-[calc(100%-60px)] text-xl font-normal leading-8"
      >
        <v-skeleton-loader
          v-if="isLoading"
          type="text"
          width="300"
          class="max-w-full"
        />

        <span v-else class="block truncate">
          {{ t('common.screens.project.tasksTitle', { name: project?.name }) }}
        </span>
      </div>
      <IssueListFilters
        v-if="issueListScope && !isLoading && !isCalendar"
        :settings="viewSettings"
        :hidden-columns="project?.hide_fields"
        :statuses="statuses"
        :property-templates="propertyTemplates"
        :options-loading="optionsLoading"
        @change="saveSettings"
        @reset="saveSettings(DEFAULT_PROJECT_ISSUE_VIEW_SETTINGS, true)"
      />
    </div>

    <v-tabs
      v-model="currentTab"
      align-tabs="start"
      color="primary"
      :grow="mobile"
      class="project-tabs mb-2"
    >
      <v-tab
        v-for="tab in tabs"
        :key="tab.value"
        :value="tab.value"
        color="primary"
      >
        <component
          :is="tab.icon"
          :class="{ 'rotate-90': tab.value === 'pinned' }"
        />
        <span
          class="text-base normal-case tracking-[0.5px] ml-2 hidden sm:inline"
          >{{ t(tab.labelKey) }}</span
        >
      </v-tab>
    </v-tabs>

    <v-tabs-window
      v-model="currentTab"
      class="project-tabs-window min-h-0 flex-1"
    >
      <v-tabs-window-item
        v-for="tab in tabs"
        :key="tab.value"
        :value="tab.value"
        class="h-full min-h-0"
      >
        <ProjectIssueCalendar
          v-if="tab.value === 'general' && issueListScope && !isLoading && isCalendar"
          :key="`calendar:${issueListScope.workspaceSlug}:${issueListScope.projectId}`"
          :scope="issueListScope"
          :workspace-id="workspaceInfo?.id"
          :view-settings="viewSettings"
        />
        <ProjectIssueList
          v-else-if="tab.value === 'general' && issueListScope && !isLoading"
          :key="`${issueListScope.workspaceSlug}:${issueListScope.projectId}`"
          :scope="issueListScope"
          :view-settings="viewSettings"
          :hide-parent="project?.hide_fields?.includes('sub_issues_count')"
          :property-templates="propertyTemplates"
        />
        <IssueTableSkeleton v-else-if="tab.value === 'general' && isLoading" />
        <PinnedIssueList
          v-else-if="tab.value === 'pinned' && currentTab === 'pinned' && issueListScope && !isLoading"
          :key="`pinned-${issueListScope.projectId}`"
          :scope="issueListScope"
        />
        <ProjectAnalytics
          v-else-if="tab.value === 'analytics' && currentTab === 'analytics' && analyticsScope"
          :key="`${analyticsScope.workspaceSlug}:${analyticsScope.projectId}`"
          :scope="analyticsScope"
        />
      </v-tabs-window-item>
    </v-tabs-window>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import type { TypesViewProps } from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { useProjectStore } from '@/stores/project-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import type { MessageKey } from '@/i18n';
import AnalyticsIcon from '@/components/icons/AnalyticsIcon.vue';
import DotListIcon from '@/components/icons/DotListIcon.vue';
import PinIcon from '@/components/icons/PinIcon.vue';

import {
  ProjectIssueList,
  IssueTableSkeleton,
  PinnedIssueList,
  ProjectAnalytics,
  type ProjectIssueListScope,
} from '@/modules/issues';
import IssueListFilters from '@/modules/issues/components/IssueListFilters.vue';
import { DEFAULT_PROJECT_ISSUE_VIEW_SETTINGS, DEFAULT_VISIBLE_ISSUE_COLUMNS } from '@/modules/issues/model/issue-list.defaults';
import { useProjectIssueOptions } from '@/modules/issues/composables/useProjectIssueOptions';

const ProjectIssueCalendar = defineAsyncComponent(
  () => import('@/modules/issues/components/calendar/components/ProjectIssueCalendar.vue'),
);

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
}>();

import { useDisplay } from 'vuetify';

type ProjectTab = 'general' | 'pinned' | 'analytics';

type TabLabelKey = Extract<
  MessageKey,
  | 'common.screens.project.tabs.general'
  | 'common.screens.project.tabs.pinned'
  | 'common.screens.project.tabs.analytics'
>;

const tabs: Array<{
  value: ProjectTab;
  labelKey: TabLabelKey;
  icon: typeof DotListIcon;
}> = [
  {
    value: 'general',
    labelKey: 'common.screens.project.tabs.general',
    icon: DotListIcon,
  },
  {
    value: 'pinned',
    labelKey: 'common.screens.project.tabs.pinned',
    icon: PinIcon,
  },
  {
    value: 'analytics',
    labelKey: 'common.screens.project.tabs.analytics',
    icon: AnalyticsIcon,
  },
];

const { t } = useI18n();

const currentTab = ref<ProjectTab>('general');

const { mobile } = useDisplay();
const projectStore = useProjectStore();
const { project, meInProject, isLoading } = storeToRefs(projectStore);
const { workspaceInfo } = storeToRefs(useWorkspaceStore());
const isCalendar = computed(() => meInProject.value?.view_props?.issueView === 'calendar');

function withoutHiddenColumns(settings?: TypesViewProps) {
  const hidden = project.value?.hide_fields;
  if (!hidden?.length) return settings;
  const columns = settings?.columns_to_show ?? DEFAULT_VISIBLE_ISSUE_COLUMNS;
  return { ...settings, columns_to_show: columns.filter((column) => !hidden.includes(column)) };
}

const viewSettings = computed(() => withoutHiddenColumns(meInProject.value?.view_props));

const issueListScope = computed<ProjectIssueListScope | undefined>(() => {
  const workspaceSlug = props.workspaceSlug;

  if (!props.workspaceSlug || !project.value?.id) {
    return undefined;
  }

  return {
    type: 'project',
    workspaceSlug,
    projectId: project.value.id,
  };
});
const { currentWorkspaceSlug } = storeToRefs(useWorkspaceStore());
const analyticsScope = computed(() => {
  const currentProject = project.value;
  if (
    isLoading.value ||
    currentWorkspaceSlug.value !== props.workspaceSlug ||
    (currentProject?.id !== props.projectId &&
      currentProject?.identifier?.toLowerCase() !== props.projectId.toLowerCase())
  ) {
    return undefined;
  }

  return issueListScope.value;
});

const {
  statuses,
  propertyTemplates,
  isLoading: optionsLoading,
} = useProjectIssueOptions(issueListScope);

function saveSettings(patch: TypesViewProps, replace = false) {
  const scope = issueListScope.value;
  if (!scope) return;
  const hidden = project.value?.hide_fields;
  if (!replace && patch.columns_to_show && hidden?.length) {
    const current = meInProject.value?.view_props?.columns_to_show ?? DEFAULT_VISIBLE_ISSUE_COLUMNS;
    const remaining = patch.columns_to_show.filter((column) => !hidden.includes(column));
    const selected = new Set(remaining);
    // Keep hidden columns in their slots while applying the new visible order.
    const columns = current.flatMap((column) => {
      if (hidden.includes(column)) return [column];
      return selected.delete(column) ? remaining.splice(0, 1) : [];
    });
    patch = { ...patch, columns_to_show: [...columns, ...remaining] };
  }
  void projectStore.updateViewSettings(scope.workspaceSlug, scope.projectId, patch, { replace }).catch(() => {});
}
</script>

<style scoped>
.project-tabs {
  flex: 0 0 auto;
}

.project-tabs-window :deep(.v-window__container),
.project-tabs-window :deep(.v-window-item) {
  height: 100%;
  min-height: 0;
}
</style>
