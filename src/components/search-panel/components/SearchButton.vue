<template>
  <v-btn
    :icon="!label"
    variant="text"
    :ripple="false"
    :class="label ? 'header-menu-action' : 'header-icon-btn'"
  >
    <SearchIcon />
    {{ label }}
  </v-btn>
</template>

<script setup lang="ts">
import SearchIcon from '@/components/icons/SearchIcon.vue'

defineProps<{ label?: string }>();
</script>
