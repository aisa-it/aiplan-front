<template>
  <span class="jira-project-avatar" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <img
      v-if="src && src !== failedSrc"
      :key="src"
      :src="src"
      :width="size"
      :height="size"
      loading="lazy"
      alt=""
      @error="failedSrc = src"
    />
    <JiraIcon v-else :width="size" :height="size" />
  </span>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import JiraIcon from '../icons/JiraIcon.vue';

defineProps<{ src?: string; size: 16 | 24 }>();
const failedSrc = ref<string>();
</script>

<style scoped>
.jira-project-avatar {
  display: inline-flex;
  flex: none;
  overflow: hidden;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: rgb(var(--v-theme-border));
}

.jira-project-avatar img {
  display: block;
  object-fit: cover;
}
</style>
