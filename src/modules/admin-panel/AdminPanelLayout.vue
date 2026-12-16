<template>
  <v-app>
    <v-navigation-drawer
      id="admin-panel-navigation"
      v-model="drawerOpen"
      :mobile-breakpoint="1024"
      :order="narrow ? 1 : -1"
      :width="300"
      color="background"
      border="e"
    >
      <nav :aria-label="t('adminPanel.settings')">
        <div class="flex h-[50px] items-center justify-between gap-2 px-4">
          <span class="font-semibold">{{ t('adminPanel.settings') }}</span>
          <v-btn
            :to="homeRoute"
            icon
            variant="text"
            color="icon"
            size="36"
            :aria-label="t('adminPanel.home')"
          >
            <HomeIcon :width="22" :height="22" />
            <v-tooltip activator="parent" :text="t('adminPanel.home')" />
          </v-btn>
        </div>
        <v-list class="py-0">
          <v-list-item
            v-for="section in adminPanelSections"
            :key="section.name"
            :to="{ name: section.name }"
            :active="activeSection === section.name"
            :aria-current="activeSection === section.name ? 'page' : undefined"
            color="primary"
            class="admin-panel-nav-item px-4 text-sm"
            @click="closeMobileDrawer"
          >
            {{ t(`adminPanel.sections.${section.title}`) }}
          </v-list-item>
        </v-list>
      </nav>
    </v-navigation-drawer>

    <v-app-bar flat height="50" color="background" border="b">
      <v-btn
        icon
        variant="text"
        size="36"
        class="ms-2 shrink-0"
        :aria-label="t(drawerOpen ? 'sidebar.collapseMenu' : 'sidebar.openMenu')"
        :aria-expanded="drawerOpen"
        aria-controls="admin-panel-navigation"
        @click="drawerOpen = !drawerOpen"
      >
        <MenuIcon :width="18" :height="18" />
      </v-btn>
      <v-app-bar-title class="min-w-0 text-base font-semibold" :class="xs ? 'ms-0' : 'ms-2'">
        <span :class="{ 'whitespace-normal': xs }">{{ t('adminPanel.title') }}</span>
      </v-app-bar-title>
      <template #append>
        <SearchPanel hide-create :compact="xs" />
      </template>
    </v-app-bar>

    <v-main>
      <RouterView v-slot="{ Component, route: pageRoute }">
        <component :is="Component" :key="pageRoute.path" />
      </RouterView>
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { useDisplay } from 'vuetify';
import HomeIcon from '@/components/icons/HomeIcon.vue';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import SearchPanel from '@/components/search-panel/SearchPanel.vue';
import { useUserStore } from '@/stores/user-store';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { adminPanelSections } from './navigation';

const { t } = useI18n();
const route = useRoute();
const activeSection = computed(() => route.meta.adminSection ?? route.name);
const { width, xs } = useDisplay();
const narrow = computed(() => width.value < 1024);
const drawerOpen = ref(!narrow.value);
const userStore = useUserStore();
const workspacesStore = useWorkspacesStore();

const homeRoute = computed(() => {
  const lastSlug = userStore.user?.last_workspace_slug;
  const preferred = workspacesStore.workspaces.find(({ slug }) => slug === lastSlug);
  const workspace = preferred?.slug ?? workspacesStore.workspaces.find(({ slug }) => slug)?.slug;
  return workspace ? { name: 'general-workspace', params: { workspace } } : { name: 'main' };
});

function closeMobileDrawer(event: MouseEvent | KeyboardEvent) {
  if (narrow.value && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    drawerOpen.value = false;
  }
}

useTitle(computed(() => t('adminPanel.title')));
</script>

<style scoped>
.admin-panel-nav-item.v-list-item--active:not(:hover) :deep(.v-list-item__overlay) {
  opacity: 0;
}
</style>
