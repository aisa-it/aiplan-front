<template>
  <q-layout
    v-show="$q.loading.isActive === false"
    view="hHh Lpr lff"
    :class="{ 'ny-layout': isNyLightsVisible }"
    style="max-height: 100%; max-width: 100%"
  >
    <LightsNewYear v-if="isNyLightsVisible" />
    <SnowFall v-if="isNyTheme && isSnowEnable" />
    <div>
      <MainHeader @toggle="onToggleDrawer" />
      <PrimaryLoader v-show="generalLoader === true" />

      <template v-if="!isAiDocRoute">
        <!-- На мобильных всегда показываем MainLayoutDrawer (NavMenu), управляется кнопкой в шапке -->
        <MainLayoutDrawer
          v-if="!miniState || isMobileView"
          v-model:drawer-open="leftDrawerOpen"
          @close="miniState = true"
        />
        <NavBar v-else v-model:mini-state="miniState" />
      </template>
      <AiDocDrawer v-else />

      <q-page-container>
        <router-view v-slot="{ Component, route }">
          <transition
            appear
            name="fade"
            enter-active-class="animated fadeIn"
            leave-active-class="animated fadeOut"
          >
            <component :is="Component" :key="getPageKey(route)" />
          </transition>
        </router-view>
      </q-page-container>
    </div>

    <ReleaseNotePreviewDialog v-model="isShowReleaseNote" />
  </q-layout>
</template>

<script setup lang="ts">
// core
import { useQuasar, useMeta, Screen } from 'quasar';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import { useRouter } from 'vue-router';
import { ref, computed, onUnmounted, onBeforeMount, shallowRef } from 'vue';

// stores
import { useUserStore } from 'src/stores/user-store';
import { useUtilsStore } from 'src/stores/utils-store';
import { useLoaderStore } from 'src/stores/loader-store';
import { useFiltersStore } from 'src/modules/search-issues/stores/filters-store';
import { useAqlStore } from 'src/modules/search-issues/aql/stores/aql-store';

import { useSingleIssueStore } from 'src/stores/single-issue-store';

// helpers
import { appVisibleTimeout } from 'src/utils/visibilityApp';
import { useNyLightsVisible } from 'src/composables/useNyLights';

// components
import PrimaryLoader from 'src/components/loaders/PrimaryLoader.vue';
import LightsNewYear from 'src/components/LightsNewYear.vue';
import ReleaseNotePreviewDialog from 'components/dialogs/ReleaseNotePreviewDialog.vue';
import SnowFall from 'src/components/SnowFall.vue';
import MainHeader from 'src/components/headers/MainHeader.vue';
import NavBar from 'src/components/drawers/NavBar.vue';
import MainLayoutDrawer from 'src/components/drawers/MainLayoutDrawer.vue';
import AiDocDrawer from 'src/components/drawers/AiDocDrawer.vue';
import { watch } from 'vue';
import { useWorkspaceStoreV2 } from 'src/stores/workspace-store-v2';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useRolesStore } from 'src/stores/roles-store';
import { useAiDocStore } from 'src/stores/aidoc-store';
import { isServerVersionNewer } from 'src/utils/helpers';
import { getPageKey } from 'src/utils/pageKey';

// stores
const userStore = useUserStore();
const utilsStore = useUtilsStore();
const loaderStore = useLoaderStore();
const singleIssueStore = useSingleIssueStore();
const filterStore = useFiltersStore();
const aqlStore = useAqlStore();

// store to refs
const { currentIssueID } = storeToRefs(singleIssueStore);
const { user, userWorkspaces } = storeToRefs(userStore);
const { generalLoader } = storeToRefs(loaderStore);

const rolesStore = useRolesStore();
const workspaceStore = useWorkspaceStore();
const aiDocStore = useAiDocStore();
const { openReleaseNote } = storeToRefs(utilsStore);
const { workspaceInfo, currentWorkspaceSlug, meInWorkspace } =
  storeToRefs(workspaceStore);

// vars
const router = useRouter();
const $q = useQuasar();
const route = useRoute();
const leftDrawerOpen = ref(!Screen.lt.md);
const refreshInterval = ref();
const isShowReleaseNote = shallowRef(false);
const { workspace } = storeToRefs(useWorkspaceStoreV2());

// на мобильных (узкий вьюпорт) левое меню с NavMenu открывается по кнопке в шапке
const isMobileView = computed(() => Screen.lt.md);

// открытие/закрытие левого меню по кнопке в шапке (на мобильных)
const onToggleDrawer = () => {
  // на странице АИДока кнопка открывает его собственное меню
  if (isAiDocRoute.value) {
    aiDocStore.toggleMenu();
    return;
  }
  if (miniState.value) miniState.value = false;
  leftDrawerOpen.value = !leftDrawerOpen.value;
};

// const STORAGE_KEY = 'leftDrawerOpen';
const STORAGE_KEY = 'isMiniState';

const miniState = ref(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'true'));

watch(miniState, (value) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
});

onBeforeMount(async () => {
  appVisibleTimeout(() => userStore.getUserInfo());
  currentIssueID.value = route.params.issue as string;

  // запрос в адресе любой страницы: окно поиска откроется поверх неё
  const aqlInAddress = route.query.aql;
  if (route.name !== 'aql-search' && aqlInAddress != null)
    aqlStore.setQueryFromRoute(
      (Array.isArray(aqlInAddress) ? aqlInAddress[0] : aqlInAddress) ?? '',
    );

  if (user.value?.status === 'На звонке') {
    await userStore.updateCurrentUser({
      status: '',
      status_emoji: '',
      status_end_date: null,
    });
  }

  if (route.name === 'filters') {
    filterStore.setFilterId(route.params.filterId as string);

    router.replace(
      `/${user.value?.last_workspace_slug || userWorkspaces.value[0]?.slug}`,
    );
    return;
  }

  if (route.name === 'aql-search') {
    // ссылка без запроса тоже открывает поиск в режиме AQL
    const aql = route.query.aql;
    aqlStore.setQueryFromRoute((Array.isArray(aql) ? aql[0] : aql) ?? '');

    // пользователь ещё не загружен — корневой роут сам выберет пространство
    router.replace(
      `/${user.value?.last_workspace_slug || userWorkspaces.value[0]?.slug || ''}`,
    );
    return;
  }

  await utilsStore.getVersion().then(async (data) => {
    await utilsStore.getReleaseNotes().then((d) => {
      if (!d?.length) return;

      if (d[0].tag_name !== data.version) return;

      if (isServerVersionNewer(data.version)) {
        localStorage.setItem('appVersion', data.version);
        utilsStore.openReleaseNote = true;
      }
    });
  });

  isShowReleaseNote.value = openReleaseNote.value;
});
onUnmounted(() => {
  clearInterval(refreshInterval.value);
});

useMeta({
  title: 'АИПлан | Инструмент управления проектами.',
});

const isSnowEnable = computed(() => localStorage.getItem('snow') === 'enable');
const isAiDocRoute = computed(() => route.path.includes('/aidoc'));
const isNyTheme = computed(() => utilsStore.ny === true);
// Гирлянда видна; по этому же условию MainHeader держит под ней отступ
const isNyLightsVisible = useNyLightsVisible();

// TODO: убрать
watch(
  () => workspace?.value,
  async () => {
    workspaceInfo.value = workspace.value;
    currentWorkspaceSlug.value = workspace?.value?.slug;
    await workspaceStore.getMeInWorkspace(currentWorkspaceSlug.value);
    rolesStore.defineWorkspaceRole(meInWorkspace.value);
  },
  { immediate: true },
);
</script>

<style lang="scss">
// Гирлянда добавляет margin-bottom 20px у q-toolbar в MainHeader,
// из-за чего q-header становится выше и Quasar опускает дровер на эти 20px
// (QDrawer берёт top из высоты шапки). Дровер должен начинаться под
// тулбаром (50px), как и в обычной теме; на мобильных он полноэкранный.
.ny-layout {
  > div > .q-drawer-container > .q-drawer:not(.q-drawer--mobile) {
    top: 50px !important;
  }
}
</style>
