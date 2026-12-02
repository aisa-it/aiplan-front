<template>
  <v-app>
    <MainHeader @toggle-menu="mobileMenuOpen = !mobileMenuOpen" />
    <MainSidebar v-model:mobile-open="mobileMenuOpen" />
    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, ref, shallowRef } from 'vue'
import MainHeader from '@/components/headers/MainHeader.vue'
import MainSidebar from '@/components/sidebar/MainSidebar.vue'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'
import { createFormHandlerKey } from '@/modules/forms/composables/form-create-handler'

const { setBreadcrumbs, addBreadcrumb, reset } = useBreadcrumbs()
const mobileMenuOpen = ref(false)
provide(createFormHandlerKey, shallowRef<(() => void) | null>(null))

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
