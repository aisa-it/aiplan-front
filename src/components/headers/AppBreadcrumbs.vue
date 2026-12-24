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
          v-if="visibleItems[index]?.icon === 'workspace'"
          :name="workspaceInfo?.name"
          :logo="workspaceInfo?.logo"
          :size="18"
          class="shrink-0"
        />
        <v-avatar v-else-if="visibleItems[index]?.icon === 'project' && project?.logo" size="18" rounded="sm" class="shrink-0">
          <v-img :src="getUrlFile(project.logo)" />
        </v-avatar>
        <span v-else-if="visibleItems[index]?.icon === 'project' && project?.emoji" aria-hidden="true" class="shrink-0">
          {{ formatProjectEmoji(project.emoji) }}
        </span>
        <AIDocIcon v-else-if="visibleItems[index]?.icon === 'aidoc'" :width="18" :height="18" class="shrink-0" />
        <SettingsIcon v-else-if="visibleItems[index]?.icon === 'settings'" :width="18" :height="18" color="currentColor" class="shrink-0" />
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
import AIDocIcon from '@/components/icons/AIDocIcon.vue'
import { isAidocRoute } from '@/modules/aidoc/model/aidoc-route'
import HomeIcon from '@/components/icons/HomeIcon.vue'
import SettingsIcon from '@/components/icons/SettingsIcon.vue'
import WorkspaceAvatar from '@/components/select-workspace/components/WorkspaceAvatar.vue'
import { getProjectRoute } from '@/modules/projects/model/project-routes'
import { formatProjectEmoji } from '@/modules/projects/model/project-emoji'
import { useProjectStore } from '@/stores/project-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { getUrlFile } from '@/utils/helpers'
import { getStringParam } from '@/utils/object'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'
import type { BreadcrumbItem } from '@/composables/useBreadcrumbs'

const { items, aidocDocumentTitle } = useBreadcrumbs()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { workspaceInfo } = storeToRefs(useWorkspaceStore())
const { project } = storeToRefs(useProjectStore())
const visibleItems = computed<BreadcrumbItem[]>(() => {
  const aidoc = isAidocRoute(route.name)
  if (!aidoc && route.name !== 'workspace-settings' && route.name !== 'project-settings') {
    return [...items.value]
  }

  const workspace = getStringParam(route.params.workspace)
  if (!workspace) return []
  const trail: BreadcrumbItem[] = [{
    title: workspaceInfo.value?.name ?? workspace,
    to: router.resolve({ name: 'general-workspace', params: { workspace } }).fullPath,
    icon: aidoc ? undefined : 'workspace',
  }]

  if (aidoc) {
    const isDocument = route.name === 'doc'
    trail.push({
      title: t('aidoc.title'),
      icon: 'aidoc',
      to: isDocument ? router.resolve({ name: 'aidoc', params: { workspace } }).fullPath : undefined,
    })
    if (isDocument) trail.push({ title: aidocDocumentTitle.value || t('aidoc.loading') })
    return trail
  }

  if (route.name === 'project-settings' && project.value) {
    const target = getProjectRoute(workspace, project.value)
    trail.push({
      title: project.value.name ?? '',
      to: target ? router.resolve(target).fullPath : undefined,
      icon: 'project',
    })
  }

  trail.push({ title: t('selectWorkspace.settings'), icon: 'settings' })
  return trail
})

const vuetifyItems = computed(() =>
  visibleItems.value.map((item, index) => ({
    ...item,
    disabled: index === visibleItems.value.length - 1 || !item.to,
  })),
)
</script>
