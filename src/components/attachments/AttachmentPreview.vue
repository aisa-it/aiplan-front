<template>
  <EditorImagePreview
    v-if="kind === 'image'"
    v-model="open"
    :src="file.url"
    :alt="file.name"
  />
  <v-dialog
    v-else-if="kind === 'pdf'"
    v-model="open"
    width="80vw"
    :aria-label="file.name"
  >
    <iframe v-if="open" :src="file.url" :title="file.name" class="block h-[80dvh] w-full" />
  </v-dialog>
  <v-dialog
    v-else-if="kind === 'audio'"
    v-model="open"
    width="480"
    max-width="90vw"
    :aria-labelledby="titleId"
  >
    <v-card rounded="sm" class="pa-4">
      <h3 :id="titleId" class="truncate text-center text-sm font-semibold" :title="file.name">{{ file.name }}</h3>
      <template v-if="open">
        <div v-if="failed" class="mt-3 text-center" role="alert">
          <p class="mb-2">{{ t('attachments.previewError') }}</p>
          <v-btn variant="outlined" :href="file.url" :download="file.name">{{ t('attachments.download') }}</v-btn>
        </div>
        <AttachmentAudioPlayer v-else :key="file.url" :src="file.url" @error="failed = true" />
      </template>
    </v-card>
  </v-dialog>
  <v-dialog
    v-else
    v-model="open"
    width="90vw"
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
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import EditorImagePreview from '@/modules/editor/components/EditorImagePreview.vue';
import AttachmentAudioPlayer from './AttachmentAudioPlayer.vue';
import { attachmentPreviewKind, type SavedAttachment } from './entity-attachments';

const props = defineProps<{ file: SavedAttachment }>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const titleId = useId();
const kind = computed(() => attachmentPreviewKind(props.file));
const failed = ref(false);
watch([open, kind, () => props.file.url], () => {
  failed.value = false;
});
</script>
