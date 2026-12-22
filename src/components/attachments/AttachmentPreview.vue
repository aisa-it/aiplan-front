<template>
  <EditorImagePreview
    v-if="kind === 'image'"
    v-model="open"
    :src="file.url"
    :alt="file.name"
  />
  <v-dialog
    v-else
    v-model="open"
    :width="kind === 'audio' ? 480 : '90vw'"
    :aria-labelledby="titleId"
  >
    <v-card rounded="xl">
      <v-card-title class="flex items-center justify-between gap-2">
        <h3 :id="titleId" class="min-w-0 truncate">{{ file.name }}</h3>
        <v-btn icon="mdi-close" size="small" variant="text"
          :aria-label="t('common.actions.close')" @click="open = false" />
      </v-card-title>
      <v-card-text v-if="open">
        <div v-if="failed" role="alert">
          <p class="mb-2">{{ t('attachments.previewError') }}</p>
          <v-btn variant="outlined" :href="file.url" :download="file.name">{{ t('attachments.download') }}</v-btn>
        </div>
        <video v-else-if="kind === 'video'" :src="file.url" class="mx-auto max-h-[60dvh] max-w-full"
          muted playsinline controls @error="failed = true" />
        <audio v-else-if="kind === 'audio'" :src="file.url" class="w-full"
          controls preload="metadata" @error="failed = true" />
        <iframe v-else-if="objectUrl" :src="objectUrl" :title="file.name" class="h-[70dvh] w-full" />
        <div v-else class="flex justify-center" role="status" :aria-label="t('common.states.loading')">
          <v-progress-circular indeterminate color="primary" />
        </div>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import EditorImagePreview from '@/modules/editor/components/EditorImagePreview.vue';
import { attachmentPreviewKind, type SavedAttachment } from './entity-attachments';

const props = defineProps<{ file: SavedAttachment }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const titleId = useId();
const kind = computed(() => attachmentPreviewKind(props.file));
const failed = ref(false);
const objectUrl = ref('');

watch([open, kind, () => props.file.url], async ([visible, previewKind, url], _, onCleanup) => {
  failed.value = false;
  objectUrl.value = '';
  if (!visible || previewKind !== 'pdf') return;
  const controller = new AbortController();
  const { signal } = controller;
  let temporaryUrl: string | undefined;
  onCleanup(() => {
    controller.abort();
    if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
  });
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Unable to fetch the attachment preview');
    const blob = await response.blob();
    if (signal.aborted) return;
    temporaryUrl = URL.createObjectURL(blob.slice(0, blob.size, 'application/pdf'));
    objectUrl.value = temporaryUrl;
  } catch {
    if (!signal.aborted) failed.value = true;
  }
}, { immediate: true });
</script>
