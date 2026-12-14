<template>
  <v-btn
    :icon="!label"
    variant="text"
    :ripple="false"
    :class="label ? 'header-menu-action' : 'header-icon-btn'"
  >
    <ConferenceIcon />
    {{ label }}
  </v-btn>
</template>

<script setup lang="ts">
import ConferenceIcon from '@/components/icons/ConferenceIcon.vue'

defineProps<{ label?: string }>();
</script>
