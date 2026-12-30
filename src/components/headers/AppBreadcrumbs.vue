<template>
  <v-breadcrumbs
    v-if="items.length"
    :items="vuetifyItems"
    :style="{ '--breadcrumb-count': items.length }"
    :aria-label="t('common.navigation.breadcrumbs')"
    divider="/"
    class="app-breadcrumbs"
  >
    <template #title="{ item, index }">
      <span class="breadcrumbs-title">
        <v-avatar
          v-if="items[index]?.image"
          :size="items[index].imageSize ?? 18"
          rounded="sm"
          class="shrink-0"
          aria-hidden="true"
        >
          <v-img :src="items[index].image" cover />
        </v-avatar>
        <span v-else-if="items[index]?.emoji" class="shrink-0" aria-hidden="true">
          {{ items[index].emoji }}
        </span>
        <AIDocIcon v-else-if="items[index]?.icon === 'aidoc'" :width="18" :height="18" class="shrink-0" aria-hidden="true" />
        <SettingsIcon v-else-if="items[index]?.icon === 'settings'" :width="18" :height="18" color="currentColor" class="shrink-0" aria-hidden="true" />
        <HomeIcon v-else-if="items[index]?.icon === 'home'" :width="20" :height="20" class="shrink-0" aria-hidden="true" />
        <UserIcon v-else-if="items[index]?.icon === 'profile'" :width="20" :height="20" class="shrink-0" aria-hidden="true" />
        <span class="truncate" :title="item.title">{{ item.title }}</span>
      </span>
    </template>
  </v-breadcrumbs>
  <v-app-bar-title v-else class="min-w-0 text-base">АИПлан</v-app-bar-title>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AIDocIcon from '@/components/icons/AIDocIcon.vue'
import HomeIcon from '@/components/icons/HomeIcon.vue'
import SettingsIcon from '@/components/icons/SettingsIcon.vue'
import UserIcon from '@/components/icons/UserIcon.vue'
import { useBreadcrumbs } from '@/composables/useBreadcrumbs'

const { items } = useBreadcrumbs()
const { t } = useI18n()

const vuetifyItems = computed(() =>
  items.value.map(({ title, to, onClickCapture }) => ({
    title,
    to,
    onClickCapture,
    disabled: !to,
  })),
)
</script>
