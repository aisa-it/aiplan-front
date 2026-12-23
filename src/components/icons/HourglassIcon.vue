<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    :width="width"
    :height="height"
    :class="color ? '' : 'default-icon-color'"
  >
    <path
      d="M7.5 5H16.5M7.5 19H16.5M8.5 5V7.5C8.5 8.4 8.9 9.3 9.7 9.9L12 12L14.3 9.9C15.1 9.3 15.5 8.4 15.5 7.5V5M8.5 19V16.5C8.5 15.6 8.9 14.7 9.7 14.1L12 12L14.3 14.1C15.1 14.7 15.5 15.6 15.5 16.5V19"
      :stroke="color"
      stroke-width="1.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    color?: string;
    width?: number;
    height?: number;
  }>(),
  {
    width: 24,
    height: 24,
  },
);
</script>
