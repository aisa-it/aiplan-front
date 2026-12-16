<template>
  <v-app>
    <MainHeader @toggle-menu="mobileMenuOpen = !mobileMenuOpen" />
    <MainSidebar v-model:mobile-open="mobileMenuOpen" />
    <v-main>
      <router-view />
    </v-main>
    <FormEditorDialog
      v-if="formEditor && workspaceSlug"
      :key="workspaceSlug"
      :workspace-slug="workspaceSlug"
      :form-slug="formEditor.slug"
      @close="formEditor = null"
    />
    <DeleteFormDialog
      v-if="formToDelete"
      v-model="formToDelete"
      :deleting="deleting"
      @confirm="confirmDeleteForm"
    />
  </v-app>
</template>

<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import MainHeader from '@/components/headers/MainHeader.vue'
import MainSidebar from '@/components/sidebar/MainSidebar.vue'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'
import DeleteFormDialog from '@/modules/forms/components/DeleteFormDialog.vue'
import { provideFormManagement } from '@/modules/forms/composables/useFormManagement'
import { useWorkspaceStore } from '@/stores/workspace-store'

const FormEditorDialog = defineAsyncComponent(
  () => import('@/modules/forms/components/FormEditorDialog.vue'),
)
const { setBreadcrumbs, addBreadcrumb, reset } = useBreadcrumbs()
const mobileMenuOpen = ref(false)
const { currentWorkspaceSlug: workspaceSlug } = storeToRefs(useWorkspaceStore())
const { formEditor, formToDelete, deleting, confirmDeleteForm } = provideFormManagement()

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
