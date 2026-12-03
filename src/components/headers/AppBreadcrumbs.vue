<template>
  <v-breadcrumbs
    v-if="visibleItems.length"
    :items="vuetifyItems"
    divider="/"
    class="app-breadcrumbs"
  >
    <template #title="{ item, index }">
      <span class="breadcrumbs-title">
        <WorkspaceAvatar
          v-if="isSettings && index === 0"
          :name="workspaceInfo?.name"
          :logo="workspaceInfo?.logo"
          :size="18"
          class="shrink-0"
        />
        <SettingsIcon v-else-if="isSettings" :width="18" :height="18" color="currentColor" class="shrink-0" />
        <HomeIcon
          v-else-if="visibleItems[index]?.icon === 'home'"
          :width="20"
          :height="20"
          class="shrink-0"
        />
        <span class="truncate">{{ item.title }}</span>
      </span>
    </template>
  </v-breadcrumbs>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import HomeIcon from '@/components/icons/HomeIcon.vue'
import SettingsIcon from '@/components/icons/SettingsIcon.vue'
import WorkspaceAvatar from '@/components/select-workspace/components/WorkspaceAvatar.vue'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'
import type { BreadcrumbItem } from '@/composables/useBreadcrumbs'

const { items } = useBreadcrumbs()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { workspaceInfo } = storeToRefs(useWorkspaceStore())
const isSettings = computed(() => route.name === 'workspace-settings')
const visibleItems = computed<BreadcrumbItem[]>(() => isSettings.value ? [
  {
    title: workspaceInfo.value?.name ?? String(route.params.workspace ?? ''),
    to: router.resolve({ name: 'general-workspace', params: { workspace: route.params.workspace } }).fullPath,
  },
  { title: t('selectWorkspace.settings') },
] : [...items.value])

const vuetifyItems = computed(() =>
  visibleItems.value.map((item, index) => ({
    ...item,
    disabled: index === visibleItems.value.length - 1 || !item.to,
  })),
)
</script>
