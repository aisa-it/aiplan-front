<template>
  <component v-if="iconComponent" :is="iconComponent" :width="size" :height="size" />
  <v-icon v-else :icon="icon" :size="size" color="icon" />
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import FileMediaIcon from '@/components/icons/FileMediaIcon.vue';
import FilePdfIcon from '@/components/icons/FilePdfIcon.vue';
import FilePictureIcon from '@/components/icons/FilePictureIcon.vue';
import FileTableIcon from '@/components/icons/FileTableIcon.vue';
import FileZIPIcon from '@/components/icons/FileZIPIcon.vue';
import { attachmentIcon } from './entity-attachments';

const props = defineProps<{ extension: string; size: number }>();
const icons: Record<string, Component> = {
  'mdi-file-image': FilePictureIcon,
  'mdi-file-music': FileMediaIcon,
  'mdi-file-video': FileMediaIcon,
  'mdi-file-pdf-box': FilePdfIcon,
  'mdi-file-table': FileTableIcon,
  'mdi-folder-zip': FileZIPIcon,
};
const icon = computed(() => attachmentIcon(props.extension));
const iconComponent = computed(() => icons[icon.value]);
</script>
