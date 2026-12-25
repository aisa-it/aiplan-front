<template>
  <q-header style="z-index: 1000">
    <q-toolbar
      :style="isNyLightsVisible ? 'margin-bottom: 20px' : ''"
      class="header"
    >
      <q-btn
        v-if="Screen.lt.md || isAiDocRoute"
        flat
        dense
        class="q-mr-sm btn-only-icon-sm"
        aria-label="Menu"
        @click="emits('toggle')"
      >
        <MenuIcon />
      </q-btn>

      <WorkspaceButton></WorkspaceButton>

      <template v-if="workspaceInfo">
        <q-breadcrumbs
          active-color="grey-9"
          style="font-size: 14px; font-weight: 800; overflow-x: auto"
          class="q-ml-md header-breadcrumbs"
        >
          <q-breadcrumbs-el
            v-for="(crumb, index) in breadCrumbsHistory"
            :key="index"
            :to="crumb?.url"
            @click="crumb?.click?.()"
          >
            <HomeIcon
              v-if="!workspaceInfo?.logo && crumb?.type === 'workspace'"
              class="q-mr-xs"
              :width="20"
              :height="20"
            />

            <q-icon
              v-if="crumb?.icon === 'settings'"
              name="settings"
              class="q-mr-xs"
            ></q-icon>

            <UserIcon
              v-else-if="!crumb?.icon && crumb?.type === 'profile'"
              class="q-mr-xs"
              :width="20"
              :height="20"
            />

            <AIDocIcon
              class="q-mr-xs"
              :width="18"
              :height="18"
              v-else-if="!crumb?.icon && crumb?.type === 'aidoc'"
            />

            <div
              v-else-if="crumb?.icon && crumb?.type === 'project'"
              class="q-mr-xs"
            >
              <q-img
                v-if="crumb?.logo"
                :src="getUrlFile(crumb?.logo)"
                :style="`width: 20px; height: 20px; border-radius: 4px; color: white;`"
              />
              <div v-else>{{ crumb?.icon }}</div>
            </div>
            <q-img
              v-else-if="crumb?.icon"
              :src="crumb?.icon"
              :style="'width: 18px; height: 18px; margin: 0 4px 0 0; border-radius: 4px; color: white'"
              spinner-size="18px"
            ></q-img>

            <span
              v-show="crumb?.name"
              :style="`max-width: ${crumbMaxWidth} !important`"
              class="breadcrumbs-title"
            >
              {{ crumb?.name }}
            </span>
          </q-breadcrumbs-el>
        </q-breadcrumbs>

        <q-space />
      </template>

      <q-toolbar-title v-else>АИПлан</q-toolbar-title>
      <SearchPanel />
    </q-toolbar>
    <FlowerLine v-if="utilsStore.wd" />
  </q-header>
</template>

<script setup lang="ts">
// core
import { Screen } from 'quasar';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import { computed } from 'vue';

// stores
import { useUserStore } from 'src/stores/user-store';
import { useUtilsStore } from 'src/stores/utils-store';
import { useProjectStore } from 'src/stores/project-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useSingleIssueStore } from 'src/stores/single-issue-store';
import { useAiDocStore } from 'src/stores/aidoc-store';
import { useSprintStore } from 'src/modules/sprints/stores/sprint-store';

import { getUrlFile } from 'src/utils/helpers';
import { useNyLightsVisible } from 'src/composables/useNyLights';

// components
import UserIcon from 'src/components/icons/UserIcon.vue';
import SearchPanel from 'src/components/search-panel/SearchPanel.vue';
import HomeIcon from 'src/components/icons/HomeIcon.vue';
import MenuIcon from 'src/components/icons/MenuIcon.vue';
import AIDocIcon from 'src/components/icons/AIDocIcon.vue';
import FlowerLine from 'src/components/FlowerLine.vue';
import WorkspaceButton from 'src/modules/select-workspace/components/WorkspaceButton.vue';

const emits = defineEmits<{
  toggle: [];
}>();

// на странице АИДока кнопка меню показывается всегда (сворачивает его меню)
const isAiDocRoute = computed(() => route.path.includes('/aidoc'));

// stores
const userStore = useUserStore();
const utilsStore = useUtilsStore();
// место под гирлянду; дровер компенсирует его в MainLayout (.ny-layout)
const isNyLightsVisible = useNyLightsVisible();
const projectStore = useProjectStore();
const workspaceStore = useWorkspaceStore();
const singleIssueStore = useSingleIssueStore();
const aidocStore = useAiDocStore();
const sprintStore = useSprintStore();

// store to refs
const { issueData, currentIssueID } = storeToRefs(singleIssueStore);
const { user } = storeToRefs(userStore);
const { project } = storeToRefs(projectStore);
const { workspaceInfo } = storeToRefs(workspaceStore);
const { selectedDocTitle } = storeToRefs(aidocStore);
const { sprint } = storeToRefs(sprintStore);

// vars
const route = useRoute();

const breadCrumbsHistory = computed(() => {
  let currentPath = route?.fullPath
    .split('/')
    .filter((path) => !['', 'projects', 'issues'].includes(path));
  let existPath = [];
  existPath[0] = {
    icon: workspaceInfo.value?.logo
      ? `/api/auth/file/${workspaceInfo.value?.logo}`
      : '',
    name: workspaceInfo.value?.name,
    url: `/${workspaceInfo.value?.slug}`,
    type: 'workspace',
  };

  if (currentPath[1] === 'settings')
    existPath[1] = {
      icon: 'settings',
      name: 'Настройки',
      url: `/${workspaceInfo.value.slug}/settings`,
      type: 'settings',
    };
  else if (currentPath[1] === 'aidoc')
    existPath[1] = {
      name: 'АИДок',
      url: `/${workspaceInfo.value.slug}/aidoc`,
      type: 'aidoc',
    };
  else if (currentPath[1] === 'sprints') {
    existPath[1] = {
      name: `${sprint.value?.name || ''}`,
      url: `/${workspaceInfo.value?.slug}/sprints/${sprint.value?.id}`,
      type: 'sprint',
    };
  } else if (project.value)
    existPath[1] = {
      icon: `${
        project.value?.emoji
          ? String.fromCodePoint(
              parseInt(project.value?.emoji?.value ?? project.value?.emoji),
            )
          : ''
      }`,
      logo: project.value?.logo,
      name: ` ${project.value?.name ?? ''}`,
      url: `/${workspaceInfo.value?.slug}/projects/${project.value?.identifier || project.value?.id}`,
      type: 'project',
      click: () => singleIssueStore.closePreview(),
    };
  else if (user.value && currentPath.includes('profile'))
    existPath[1] = {
      icon: user.value?.avatar,
      name: 'Профиль',
      type: 'profile',
    };

  if (currentPath[2] === 'settings')
    existPath[2] = {
      icon: 'settings',
      name: 'Настройки',
      url: `/${workspaceInfo.value.slug}/projects/${project.value?.id}/settings`,
      type: 'settings',
    };
  else if (currentIssueID.value) {
    if (issueData.value?.parent_detail) {
      existPath[2] = {
        name: `${
          issueData.value?.project_detail.identifier && currentIssueID.value
            ? issueData.value?.project_detail.identifier +
              '-' +
              issueData.value?.parent_detail.sequence_id
            : ''
        } `,
        url: `/${workspaceInfo.value.slug}/projects/${issueData.value?.project_detail.identifier ?? project.value?.identifier ?? project.value?.id}/issues/${issueData.value?.parent_detail.sequence_id}`,

        type: 'issue',
      };
      existPath[3] = {
        name: `${
          issueData.value?.project_detail.identifier && currentIssueID.value
            ? issueData.value?.project_detail.identifier +
              '-' +
              issueData.value?.sequence_id
            : ''
        } `,

        type: 'issue',
      };
    } else
      existPath[2] = {
        name: `${
          issueData.value?.project_detail.identifier && currentIssueID.value
            ? issueData.value?.project_detail.identifier +
              '-' +
              issueData.value?.sequence_id
            : ''
        } `,
        type: 'issue',
      };
  } else if (currentPath[1] === 'aidoc' && currentPath[2]) {
    existPath[2] = {
      name: `${selectedDocTitle.value || 'Документ'}`,
      type: 'document',
    };
  }
  return existPath;
});

// Ширина одной крошки: на десктопе делим свободное место шапки поровну,
// на мобильных — фиксированный потолок, а длинный хвост уезжает в
// горизонтальный скролл контейнера (overflow-x: auto на q-breadcrumbs).
const crumbMaxWidth = computed(() => {
  if (Screen.width > 600) {
    const reserved = Screen.width > 1019 ? 670 : 400;
    return `calc((100vw - ${reserved}px) / ${breadCrumbsHistory.value.length})`;
  }
  return '35vw';
});
</script>

<style lang="scss">
.breadcrumbs-title {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}

// Крошки в одну строку: длинный хвост уезжает в горизонтальный скролл
// контейнера, а не переносится второй строкой в шапке
.header-breadcrumbs > div,
.header-breadcrumbs .q-breadcrumbs__el {
  flex-wrap: nowrap;
  white-space: nowrap;
}
</style>
