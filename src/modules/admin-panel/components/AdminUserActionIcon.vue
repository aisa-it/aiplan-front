<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path :d="paths[action]" :stroke="colors[action]" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ action: 'block' | 'unblock' | 'remove'; size?: number }>(), { size: 24 });

const paths = {
  block: 'M15 9V6C15 4.34315 13.6569 3 12 3C10.3431 3 9 4.34315 9 6V9M10 13L12 15M12 15L14 17M12 15L14 13M12 15L10 17M8 21H16C17.6569 21 19 19.6569 19 18V12C19 10.3431 17.6569 9 16 9H8C6.34315 9 5 10.3431 5 12V18C5 19.6569 6.34315 21 8 21Z',
  unblock: 'M12 12V15M12 15V18M12 15H15M12 15H9M9 6C9 4.34315 10.3431 3 12 3C13.6569 3 15 4.34315 15 6V9M8 21H16C17.6569 21 19 19.6569 19 18V12C19 10.3431 17.6569 9 16 9H8C6.34315 9 5 10.3431 5 12V18C5 19.6569 6.34315 21 8 21Z',
  remove: 'M9 9L12 12M12 12L15 15M12 12L15 9M12 12L9 15M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z',
};
const colors = { block: '#DC3E3E', unblock: '#05BD8D', remove: '#DC3E3E' };
</script>
