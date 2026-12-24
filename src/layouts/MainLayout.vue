<template>
  <v-app>
    <MainHeader :show-menu-toggle="onAidocPage" @toggle-menu="toggleMenu" />
    <MainSidebar v-model:mobile-open="mobileMenuOpen" />
    <v-main :class="{ 'aidoc-main': onAidocPage }">
      <router-view />
    </v-main>
    <FormEditorDialog
      v-if="formEditor && workspaceStore.currentWorkspaceSlug"
      :key="workspaceStore.currentWorkspaceSlug"
      :workspace-slug="workspaceStore.currentWorkspaceSlug"
      :form-slug="formEditor.slug"
      @close="formEditor = null"
    />
    <DeleteFormDialog
      v-if="formToDelete"
      v-model="formToDelete"
      :deleting="deleting"
      @confirm="confirmDeleteForm"
    />
    <SprintEditorDialog
      v-if="sprintTarget && workspaceId"
      :target="sprintTarget"
      :workspace-id="workspaceId"
      :can-create-folder="checkPermissionByWs(userStore.workspaceRoleName, 'create-sprint')"
      @close="sprintTarget = null"
      @changed="onSprintChanged"
    />
    <ReleaseNotesDialog
      v-if="hasOpenedReleaseNotes"
      v-model="releaseNotesOpen"
      :activator="releaseNotesActivator"
      :notes="releaseNotes"
      :load-state="releaseNotesState"
      @retry="retryReleaseNotes"
    />
  </v-app>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useEventBus } from '@vueuse/core'
import { useRoute } from 'vue-router'
import { useAidocDrawer } from '@/modules/aidoc/composables/useAidocDrawer'
import { createAidocHandlerKey } from '@/modules/aidoc/model/aidoc-create-handler'
import { isAidocRoute } from '@/modules/aidoc/model/aidoc-route'
import MainHeader from '@/components/headers/MainHeader.vue'
import MainSidebar from '@/components/sidebar/MainSidebar.vue'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'
import DeleteFormDialog from '@/modules/forms/components/DeleteFormDialog.vue'
import { provideFormManagement } from '@/modules/forms/composables/useFormManagement'
import { useReleaseNotes } from '@/modules/release-notes/composables/useReleaseNotes'
import { openReleaseNotesKey } from '@/modules/release-notes/model/release-notes-events'
import { openSprintEditorKey, sprintChangedKey, type SprintEditorTarget } from '@/modules/sprints/model/sprint-editor'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { useUserStore } from '@/stores/user-store'
import { checkPermissionByWs } from '@/utils/permissions'

const FormEditorDialog = defineAsyncComponent(
  () => import('@/modules/forms/components/FormEditorDialog.vue'),
)
const { setBreadcrumbs, addBreadcrumb, reset } = useBreadcrumbs()
const mobileMenuOpen = ref(false)
const route = useRoute()
const onAidocPage = computed(() => isAidocRoute(route.name))
const { open: aidocMenuOpen } = useAidocDrawer()

function toggleMenu() {
  const menu = onAidocPage.value ? aidocMenuOpen : mobileMenuOpen
  menu.value = !menu.value
}

const { formEditor, formToDelete, deleting, confirmDeleteForm } = provideFormManagement()
provide(createAidocHandlerKey, shallowRef<(() => void) | null>(null))

const ReleaseNotesDialog = defineAsyncComponent(() => import('@/modules/release-notes/components/ReleaseNotesDialog.vue'))
const {
  open: releaseNotesOpen,
  activator: releaseNotesActivator,
  notes: releaseNotes,
  loadState: releaseNotesState,
  openFromMenu: openReleaseNotesFromMenu,
  loadNotes: retryReleaseNotes,
} = useReleaseNotes()
const hasOpenedReleaseNotes = ref(false)
watch(releaseNotesOpen, () => { hasOpenedReleaseNotes.value = true }, { once: true })

useEventBus(openReleaseNotesKey).on((activator) => {
  mobileMenuOpen.value = false
  openReleaseNotesFromMenu(activator)
})

const SprintEditorDialog = defineAsyncComponent(() => import('@/modules/sprints/components/SprintEditorDialog.vue'))
const workspaceStore = useWorkspaceStore()
const userStore = useUserStore()
const sprintTarget = shallowRef<SprintEditorTarget | null>(null)
const workspaceId = computed(() => workspaceStore.workspaceInfo?.id)
const sprintChanges = useEventBus(sprintChangedKey)

useEventBus(openSprintEditorKey).on((target) => {
  const permission = target.sprintId ? 'edit-sprint' : 'create-sprint'
  if (!sprintTarget.value && workspaceId.value && target.workspaceSlug === workspaceStore.currentWorkspaceSlug &&
    checkPermissionByWs(userStore.workspaceRoleName, permission)) {
    sprintTarget.value = target
  }
})

watch(() => workspaceStore.currentWorkspaceSlug, () => { sprintTarget.value = null })

function onSprintChanged(target: SprintEditorTarget) {
  sprintChanges.emit(target)
  if (target.workspaceSlug === workspaceStore.currentWorkspaceSlug) {
    void workspaceStore.getWorkspaceSummary(target.workspaceSlug).catch(() => {})
  }
}

// Временный пример заполенения крошек, не факт что будем наполнять крошки в компонентах
onMounted(() => {
  setBreadcrumbs([{ title: 'Моё пространство', to: '/', icon: 'home' }])
  addBreadcrumb({ title: 'Проект', to: '/' })
  addBreadcrumb({ title: 'Задача-123' })
})

onBeforeUnmount(() => {
  reset()
})
</script>

<style scoped>
.aidoc-main { display: flex; }
.aidoc-main:has(.main-sidebar--resizing) { transition: none; }
</style>
