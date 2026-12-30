<template>
  <component :is="to ? RouterLink : 'span'" :to="to"
    :target="to && openInNew ? '_blank' : undefined" :rel="to && openInNew ? 'noopener' : undefined"
    class="text-xs whitespace-pre-wrap max-[600px]:wrap-break-word"
    :class="{ 'hover:underline': to }">
    {{ identifier }}-{{ sequenceId }}
  </component>
</template>

<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router';

defineProps<{
  identifier?: string;
  sequenceId?: number;
  to?: RouteLocationRaw;
  openInNew?: boolean;
}>();
</script>
