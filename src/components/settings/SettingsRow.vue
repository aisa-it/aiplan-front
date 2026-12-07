<template>
  <div class="grid min-w-0 items-start gap-y-2 md:grid-cols-2 md:gap-x-5">
    <div>
      <h2 class="text-lg font-semibold">{{ title }}</h2>
      <p class="mt-1 text-sm">{{ hint }}</p>
    </div>
    <div class="min-w-0">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; hint: string }>();
</script>
