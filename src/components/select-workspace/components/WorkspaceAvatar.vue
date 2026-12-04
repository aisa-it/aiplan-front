<template>
  <v-avatar color="primary" variant="tonal" :size="size" rounded="lg" class="text-xs">
    <v-img v-if="logo && logo !== emptyLogo" :src="getUrlFile(logo)" cover>
      <template #error>{{ letter }}</template>
    </v-img>
    <span v-else>{{ letter }}</span>
  </v-avatar>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getUrlFile } from '@/utils/helpers'

const props = withDefaults(defineProps<{
  name?: string
  logo?: string | null
  size?: number
}>(), { size: 32 })

const emptyLogo = '00000000-0000-0000-0000-000000000000'
const letter = computed(() => props.name?.trim()?.[0]?.toUpperCase() || 'А')
</script>
