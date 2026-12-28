<template>
  <LoadPage v-if="project === undefined" />
  <q-page v-else class="q-pa-md">
    <div>
      <h3 class="q-mb-none q-mt-sm word-wrap">
        Настройки проекта {{ project?.name ?? '' }}
      </h3>
      <SettingsTabs
        :current-tab="projectSettingsTab"
        :list-tabs="listTabs"
        @set="handleSet"
      />

      <div
        class="column flex-center"
        style="width: 100%; height: calc(100vh - 300px)"
        v-if="isLoadingComponent"
      >
        <DefaultLoader class="self-center q-mt-md q-mb-md" />
      </div>

      <component
        v-else
        :is="activeTab"
        :open-dialog="isLeavingTabRestricted ? showDialog : false"
        @update="projectInfoRefresh"
        @set-restriction="handleRestrictionUpdate"
        @back-to-edition="resetTabRouting"
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
// core
import { useMeta } from 'quasar';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue';

// stores
import { useRolesStore } from 'stores/roles-store';
import { useProjectStore } from 'src/stores/project-store';

// components
import LoadPage from './LoadPage.vue';
import DefaultLoader from 'src/components/loaders/DefaultLoader.vue';
import SettingsTabs from 'src/shared/components/SettingsTabs.vue';

// stores
const projectStore = useProjectStore();

const { hasPermissionByProject } = useRolesStore();

const { roles } = storeToRefs(useRolesStore());

// store to refs
const { project } = storeToRefs(projectStore);

// tabs
const projectSettingsTab = ref(0);

const TIME_TRACKING_TAB = 11;
const isTimeTrackingEnabled = computed(
  () => project.value?.time_tracking_enabled === true,
);
// вкладка исчезла вместе с учётом времени — возвращаемся к «Основным»
watch(isTimeTrackingEnabled, (enabled) => {
  if (!enabled && projectSettingsTab.value === TIME_TRACKING_TAB)
    projectSettingsTab.value = 0;
});

const route = useRoute();

const metadata = ref({ title: 'Загрузка...' });

const isLoadingComponent = ref(false);

function asyncImport(loader: () => Promise<any>) {
  return defineAsyncComponent(async () => {
    isLoadingComponent.value = true;

    const component = await loader();

    isLoadingComponent.value = false;
    return component;
  });
}

const activeTab = computed(() => {
  switch (projectSettingsTab.value) {
    case 1:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/control/ui/ControlProjectSettings.vue'
          ),
      );
    case 2:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/members/ui/MembersProjectSettings.vue'
          ),
      );
    case 3:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/states/ui/StatesProjectSettings.vue'
          ),
      );
    case 4:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/labels/ui/LabelsProjectSettings.vue'
          ),
      );
    case 5:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/rules/ui/RulesProjectSettings.vue'
          ),
      );
    case 6:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/activities/ui/ActivitiesProjectSettings.vue'
          ),
      );
    case 7:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/new-issue-template/ui/NewIssueTemplate.vue'
          ),
      );
    case 8:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/custom-properties/ui/CustomPropertiesSettings.vue'
          ),
      );

    case 9:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/workflow/WorkflowProjectSettings.vue'
          ),
      );
    case 10:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/dictionaries/ui/DictionariesSettings.vue'
          ),
      );
    case TIME_TRACKING_TAB:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/time-tracking/ui/TimeTrackingProjectSettings.vue'
          ),
      );
    default:
      return asyncImport(
        () =>
          import(
            'src/modules/project-settings/general/ui/GeneralProjectSettings.vue'
          ),
      );
  }
});

const listTabs = computed(() => {
  const tabs = [
    {
      name: 0,
      label: 'Основные',
    },
    {
      name: 1,
      label: 'Управление',
    },
    {
      name: 2,
      label: 'Пользователи',
    },
    {
      name: 3,
      label: 'Статусы',
    },
    {
      name: 4,
      label: 'Теги',
    },
    {
      name: 5,
      label: 'Сценарии',
    },
    {
      name: 6,
      label: 'Активности',
    },
    {
      name: 7,
      label: 'Шаблоны задач',
    },
    {
      name: 8,
      label: 'Параметры',
      allowedRoles: ['owner', 'admin'],
    },
    {
      name: 9,
      label: 'Бизнес-процессы',
    },
    {
      name: 10,
      label: 'Справочники',
      allowedRoles: ['owner', 'admin'],
    },
    {
      name: TIME_TRACKING_TAB,
      label: 'Учёт времени',
      hidden: !isTimeTrackingEnabled.value,
    },
  ];

  return tabs.filter((tab) => {
    if (tab.hidden) return false;
    if (tab.allowedRoles) {
      return tab.allowedRoles.includes(roles.value.project);
    }
    return true;
  });
});

const isLeavingTabRestricted = ref<boolean>(false);
const showDialog = ref<boolean>(false);

useMeta(() => {
  return {
    title: metadata.value.title,
  };
});

const projectInfoRefresh = async () => {
  await projectStore
    .getProjectInfo(
      route.params.workspace as string,
      route.params.project as string,
    )
    .then(() => {
      metadata.value.title = `Настройки ${
        project.value?.name ? project.value?.name : ''
      }`;

      // Проверяем есть ли доступ к настройкам проекта
      if (!hasPermissionByProject(project.value, 'project-settings')) {
        window.location.href = '/access-denied';
      }
    });
};

const pendingTab = ref<number | null>();
const handleSet = (val: number) => {
  if (projectSettingsTab.value === 7) {
    if (isLeavingTabRestricted.value) {
      showDialog.value = true;
      pendingTab.value = val;
      return;
    } else {
      projectSettingsTab.value = val;
      if (pendingTab.value) {
        pendingTab.value = null;
      }
    }
  } else {
    projectSettingsTab.value = val;
  }
};

const handleRestrictionUpdate = (isRestricted: boolean) => {
  isLeavingTabRestricted.value = isRestricted;
  if (!isRestricted) {
    showDialog.value = false;
    if (pendingTab.value) {
      handleSet(pendingTab.value);
    }
  }
};

const resetTabRouting = () => {
  showDialog.value = false;
  if (pendingTab.value) {
    pendingTab.value = null;
  }
};

onMounted(() => {
  projectInfoRefresh();
});
</script>
