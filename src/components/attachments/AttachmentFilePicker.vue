<template>
  <div
    @dragenter.prevent="onDragOver"
    @dragover.prevent="onDragOver"
    @dragleave="onDragLeave"
    @drop.stop.prevent="onDrop"
  >
    <v-btn
      type="button"
      block
      color="primary"
      :variant="isDragging ? 'tonal' : 'outlined'"
      :disabled="disabled"
      class="attachment-dropzone"
      @click="fileInput?.click()"
    >
      <template #prepend><LinkIcon aria-hidden="true" /></template>
      <span class="whitespace-normal text-center">{{ label }}</span>
    </v-btn>
    <input ref="fileInput" type="file" class="hidden" multiple :disabled="disabled" @change="onFileChange" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';

const props = defineProps<{ label: string; disabled?: boolean; maxFileSize: number }>();
const emit = defineEmits<{ select: [files: File[], oversized: string[]] }>();
const fileInput = ref<HTMLInputElement>();
const isDragging = ref(false);

function selectFiles(selection?: FileList | null) {
  if (props.disabled || !selection?.length) return;
  const valid: File[] = [];
  const oversized: string[] = [];
  for (const file of Array.from(selection)) {
    if (file.size > props.maxFileSize) oversized.push(file.name);
    else valid.push(file);
  }
  emit('select', valid, oversized);
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  selectFiles(input.files);
  input.value = '';
}

function onDragOver(event: DragEvent) {
  if (props.disabled || !event.dataTransfer?.types.includes('Files')) return;
  event.dataTransfer.dropEffect = 'copy';
  isDragging.value = true;
}

function onDragLeave(event: DragEvent) {
  const target = event.currentTarget as HTMLElement;
  if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
  isDragging.value = false;
}

function onDrop(event: DragEvent) {
  isDragging.value = false;
  selectFiles(event.dataTransfer?.files);
}
</script>

<style scoped>
.attachment-dropzone {
  min-height: 88px;
  border-style: dashed;
}
</style>
