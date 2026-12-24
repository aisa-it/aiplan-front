<template>
  <v-navigation-drawer
    v-if="!isAiDocRoute"
    :model-value="!isNarrow || mobileOpen"
    :permanent="!isNarrow"
    :temporary="isNarrow"
    :rail="!isNarrow && mini"
    :rail-width="56"
    :width="isNarrow ? 300 : sidebarWidth"
    color="background"
    class="main-sidebar"
    :class="{
      'main-sidebar--resizing': isWidthResizing,
      'main-sidebar--resizing-height': isHeightResizing,
    }"
    @update:model-value="emit('update:mobileOpen', $event)"
    @mouseenter="showToggle = true"
    @mouseleave="showToggle = false"
  >
    <div
      class="sidebar-shell"
      :class="{ 'sidebar-shell--compact': compact }"
      data-tour="sidebar"
    >
      <div ref="sidebarMain" class="sidebar-main">
        <RouterLink
          v-if="workspaceSlug"
          class="sidebar-home"
          :class="{ 'sidebar-active': route.name === 'general-workspace' }"
          :to="{
            name: 'general-workspace',
            params: { workspace: workspaceSlug },
          }"
          :title="compact ? t('sidebar.home') : undefined"
          @click="closeMobile"
        >
          <HomeIcon
            :color="
              route.name === 'general-workspace'
                ? 'rgb(var(--v-theme-primary))'
                : 'currentColor'
            "
          />
          <span v-if="!compact">{{ t('sidebar.home') }}</span>
        </RouterLink>

        <template v-for="(section, index) in visibleSections" :key="section">
          <SidebarCompactSection
            v-if="compact"
            v-model:open="popupOpen[section]"
            :section="section"
            :active="isActive(section)"
            :project-memberships="projectMemberships"
            :can-create-project="canCreateProject"
            @navigate="onNavigate"
            @create-project="openProjectDialog"
            @import-jira="openJiraImport"
          />

          <SidebarExpandedSection
            v-else
            :section="section"
            :has-previous="index > 0"
            :previous-open="index > 0 && open[visibleSections[index - 1]]"
            :open="open[section]"
            :active="isActive(section)"
            :grow="sectionGrow(section)"
            :project-memberships="projectMemberships"
            :can-create-project="canCreateProject"
            :sprint-header-items="sprintHeaderItems"
            @resize="
              startHeightResize($event, section, visibleSections[index - 1])
            "
            @toggle="toggleSection($event, section)"
            @navigate="onNavigate"
            @create-project="openProjectDialog"
            @import-jira="openJiraImport"
            @open-notifications="openProjectNotifications"
          />
        </template>
      </div>

      <RouterLink
        v-if="workspaceSlug && !isDemo"
        class="sidebar-home sidebar-aidoc"
        :to="{ name: 'aidoc', params: { workspace: workspaceSlug } }"
        :title="compact ? t('aidoc.title') : undefined"
        :aria-label="t('aidoc.title')"
        @click="closeMobile"
      >
        <AIDocIcon aria-hidden="true" />
        <span v-if="!compact">{{ t('aidoc.title') }}</span>
      </RouterLink>

      <SidebarHelp
        v-model:open="helpOpen"
        :compact="compact"
        @open-guide="openUserGuide"
      />
    </div>

    <button
      v-if="!isNarrow && showToggle"
      class="sidebar-toggle"
      :aria-label="mini ? t('sidebar.expandMenu') : t('sidebar.collapseMenu')"
      @click="mini = !mini"
    >
      <span class="material-symbols-rounded sidebar-toggle-icon">{{
        mini ? 'chevron_right' : 'chevron_left'
      }}</span>
    </button>
    <div
      v-if="!isNarrow && !mini"
      class="sidebar-width-handle"
      @pointerdown="startWidthResize"
    />
  </v-navigation-drawer>
  <UserGuideDialog v-if="hasOpenedGuide" v-model="isGuideOpen" />
  <NewProjectDialog
    v-model="isProjectCreateOpen"
    :workspace-slug="workspaceSlug"
  />
  <JiraImportDialog
    v-if="isJiraImportOpen && workspaceSlug"
    v-model="isJiraImportOpen"
    :workspace-slug="workspaceSlug"
  />
  <ProjectNotificationsDialog
    v-if="notificationTarget"
    v-model="notificationTarget"
  />

  <UserFeedbackDialog v-model="isFeedbackOpen" :activator="feedbackActivator" />

  <SprintNotificationsDialog
    v-if="workspaceSlug"
    :key="workspaceSlug"
    v-model="sprintNotificationsWorkspace"
  />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useEventBus } from '@vueuse/core';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import HomeIcon from '@/components/icons/HomeIcon.vue';
import AIDocIcon from '@/components/icons/AIDocIcon.vue';
import { isAidocRoute as matchesAidocRoute } from '@/modules/aidoc/model/aidoc-route';
import NewProjectDialog from '@/components/dialogs/NewProjectDialog.vue';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useUserStore } from '@/stores/user-store';
import { useUtilsStore } from '@/stores/utils-store';
import SidebarCompactSection from './components/SidebarCompactSection.vue';
import SidebarExpandedSection from './components/SidebarExpandedSection.vue';
import SidebarHelp from './components/SidebarHelp.vue';
import {
  useSidebarPreferences,
  type SidebarSectionId,
} from './composables/useSidebarPreferences';
import { useProjectMemberships } from '@/modules/projects/composables/useProjectMemberships';
import ProjectNotificationsDialog from '@/modules/projects/components/ProjectNotificationsDialog.vue';
import type { ProjectNotificationTarget } from '@/modules/projects/model/project-notifications';
import SprintNotificationsDialog from '@/modules/sprints/components/SprintNotificationsDialog.vue';
import { openSprintEditorKey } from '@/modules/sprints/model/sprint-editor';
import UserFeedbackDialog from '@/modules/feedback/components/UserFeedbackDialog.vue';
import { openFeedbackDialogKey } from '@/modules/feedback/model/feedback-events';
import { useSidebarResize } from './composables/useSidebarResize';
import { useSidebarSections } from './composables/useSidebarSections';
import { useSidebarSortable } from './composables/useSidebarSortable';
import { formChangedEvent } from '@/modules/forms/model/form.events';

const props = defineProps<{ mobileOpen: boolean }>();
const emit = defineEmits<{ 'update:mobileOpen': [value: boolean] }>();
const { t } = useI18n();
const route = useRoute();
const { width: viewportWidth } = useDisplay();
const isNarrow = computed(() => viewportWidth.value < 1024);
const compact = computed(() => !isNarrow.value && mini.value);
const isAiDocRoute = computed(() => matchesAidocRoute(route.name));
const { isDemo } = storeToRefs(useUtilsStore());
const workspaceStore = useWorkspaceStore();
const { currentWorkspaceSlug, workspaceSummary } = storeToRefs(workspaceStore);
const { workspaceRoleName } = storeToRefs(useUserStore());
const workspaceSlug = computed(() => currentWorkspaceSlug.value);
const preferences = useSidebarPreferences(workspaceSlug);
const { mini, width: sidebarWidth, weights, setVisibleOrder } = preferences;
const {
  isWidthResizing,
  isHeightResizing,
  startWidthResize,
  startHeightResize,
} = useSidebarResize(sidebarWidth, viewportWidth, weights);
const { memberships: projectMemberships } = useProjectMemberships(
  currentWorkspaceSlug,
  computed(() => workspaceSummary.value?.projects ?? []),
);
const showToggle = ref(false);
const hasOpenedGuide = ref(false);
const isGuideOpen = ref(false);
const UserGuideDialog = defineAsyncComponent(
  () => import('@/modules/user-guide/components/UserGuideDialog.vue'),
);
const isProjectCreateOpen = ref(false);
const isJiraImportOpen = ref(false);
const isFeedbackOpen = ref(false);
const feedbackActivator = shallowRef<HTMLElement>();
useEventBus(openFeedbackDialogKey).on((activator) => {
  feedbackActivator.value = activator;
  closeMobile();
  isFeedbackOpen.value = true;
});
const JiraImportDialog = defineAsyncComponent(
  () => import('@/modules/import-jira/components/JiraImportDialog.vue'),
);
const notificationTarget = ref<ProjectNotificationTarget | null>(null);
const sprintNotificationsWorkspace = ref<string | null>(null);
const popupOpen = ref<Record<SidebarSectionId, boolean>>({
  projects: false,
  sprints: false,
  forms: false,
});
const sidebarMain = ref<HTMLElement | null>(null);
const { ignoreNextClick } = useSidebarSortable(
  sidebarMain,
  computed(() => compact.value || isAiDocRoute.value),
  preferences.sections,
  setVisibleOrder,
);
const sprintEditor = useEventBus(openSprintEditorKey);
const {
  open,
  helpOpen,
  visibleSections,
  canCreateProject,
  sprintHeaderItems,
  sectionGrow,
  toggleSection,
} = useSidebarSections(
  preferences,
  workspaceRoleName,
  isNarrow,
  viewportWidth,
  ignoreNextClick,
  () => {
    const slug = workspaceSlug.value;
    if (slug) sprintEditor.emit({ workspaceSlug: slug });
  },
  openSprintNotifications,
);
watch(() => route.fullPath, onNavigate);
useEventBus(formChangedEvent).on(({ workspaceSlug }) => {
  if (currentWorkspaceSlug.value === workspaceSlug) {
    void workspaceStore.getWorkspaceSummary(workspaceSlug).catch(() => {});
  }
});
watch(
  currentWorkspaceSlug,
  (slug) => {
    notificationTarget.value = null;
    sprintNotificationsWorkspace.value = null;
    isJiraImportOpen.value = false;
    if (slug) void workspaceStore.getWorkspaceSummary(slug).catch(() => {});
  },
  { immediate: true },
);
watch(
  viewportWidth,
  (value) => {
    if (value >= 1024)
      sidebarWidth.value = Math.min(
        sidebarWidth.value,
        Math.max(300, value / 2),
      );
  },
  { immediate: true },
);
function closeMobile() {
  if (isNarrow.value && props.mobileOpen) emit('update:mobileOpen', false);
}
function openUserGuide() {
  closeMobile();
  hasOpenedGuide.value = true;
  isGuideOpen.value = true;
}
function openProjectDialog() {
  popupOpen.value.projects = false;
  closeMobile();
  isProjectCreateOpen.value = true;
}
function openJiraImport() {
  onNavigate();
  isJiraImportOpen.value = true;
}
function openProjectNotifications(target: ProjectNotificationTarget) {
  closeMobile();
  notificationTarget.value = target;
}
function openSprintNotifications() {
  closeMobile();
  sprintNotificationsWorkspace.value = workspaceSlug.value;
}
function onNavigate() {
  popupOpen.value.projects = false;
  popupOpen.value.sprints = false;
  popupOpen.value.forms = false;
  closeMobile();
}
function isActive(id: SidebarSectionId) {
  if (id === 'forms') return route.name === 'forms' || route.name === 'form-answers';
  return id === 'projects'
    ? route.name === 'workspace-projects' || route.path.includes('/projects/')
    : route.name === 'sprint' || route.name === 'sprints';
}
</script>

<style scoped src="./styles/MainSidebar.css"></style>
<style src="./styles/MainSidebar.global.css"></style>
