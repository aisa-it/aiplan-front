<template>
  <div class="form-answer-file rounded-lg border border-border">
    <div class="flex items-center justify-between gap-2 px-2 py-1">
      <v-icon icon="mdi-paperclip" aria-hidden="true" />
      <div class="flex items-center gap-1">
        <v-btn
          icon="mdi-link-variant"
          size="small"
          variant="text"
          :aria-label="t('forms.answers.copyAttachmentLink')"
          :title="t('forms.answers.copyAttachmentLink')"
          @click="copyLink"
        />
        <v-btn
          icon="mdi-download"
          size="small"
          variant="text"
          :aria-label="t('forms.answers.downloadAttachment')"
          :title="t('forms.answers.downloadAttachment')"
          :href="fileUrl"
          :download="asset.name ?? ''"
        />
        <v-btn
          v-if="previewKind"
          icon="mdi-magnify"
          size="small"
          variant="text"
          :aria-label="t('forms.answers.previewAttachment')"
          :title="t('forms.answers.previewAttachment')"
          @click="previewOpen = true"
        />
      </div>
    </div>
    <div class="flex min-w-0 items-center gap-2 px-3 pb-2 text-sm">
      <span class="min-w-0 flex-1 truncate" :title="fileName">{{ fileName }}</span>
      <span v-if="fileSize" class="shrink-0 text-medium-emphasis">{{ fileSize }}</span>
    </div>
  </div>

  <EditorImagePreview
    v-if="previewOpen && previewKind === 'image'"
    v-model="previewOpen"
    :src="fileUrl"
    :alt="fileName"
  />
  <v-dialog
    v-else-if="previewKind && previewKind !== 'image'"
    v-model="previewOpen"
    :width="previewKind === 'audio' ? 480 : '90vw'"
    :aria-labelledby="previewTitleId"
  >
    <v-card class="rounded-xl">
      <v-card-title class="flex items-center justify-between gap-2">
        <h3 :id="previewTitleId" class="min-w-0 truncate text-lg">
          {{ fileName }}
        </h3>
        <v-btn
          icon="mdi-close"
          density="compact"
          variant="text"
          :aria-label="t('common.actions.close')"
          @click="previewOpen = false"
        />
      </v-card-title>
      <v-card-text v-if="previewOpen">
        <div v-if="previewFailed" role="alert">
          <p class="mb-2">{{ t('forms.answers.previewUnavailable') }}</p>
          <v-btn variant="outlined" :href="fileUrl" :download="asset.name ?? ''">
            {{ t('forms.answers.downloadAttachment') }}
          </v-btn>
        </div>
        <video
          v-else-if="previewKind === 'video'"
          :src="fileUrl"
          class="mx-auto max-h-[60vh] max-w-full"
          controls
          muted
          playsinline
          @error="previewFailed = true"
        />
        <audio
          v-else-if="previewKind === 'audio'"
          :src="fileUrl"
          class="w-full"
          controls
          preload="metadata"
          @error="previewFailed = true"
        />
        <iframe
          v-else-if="pdfUrl"
          :src="pdfUrl"
          :title="fileName"
          class="h-[70vh] w-full"
        />
        <div v-else role="status" :aria-label="t('common.states.loading')">
          <v-progress-circular indeterminate color="primary" />
        </div>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { DtoFileAsset } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import EditorImagePreview from '@/modules/editor/components/EditorImagePreview.vue';
import { toast } from '@/modules/toast/toast';
import { getUrlFile } from '@/utils/helpers';

const previewExtensions = {
  image: ['png', 'jpeg', 'jpg', 'gif'],
  video: ['mp4', 'mov', 'wmv', 'webm', 'mkv'],
  audio: [
    'wav', 'aiff', 'aif', 'ape', 'flac', 'mp3', 'ogg', 'oga', 'opus', 'm4a',
    'aac', 'weba', 'wma',
  ],
  pdf: ['pdf'],
};
const fileSizeUnits = [
  [1024 ** 3, 'gigabyte'],
  [1024 ** 2, 'megabyte'],
  [1024, 'kilobyte'],
] as const;

const props = defineProps<{ asset: DtoFileAsset & { id: string } }>();
const { t, locale } = useI18n();
const previewTitleId = useId();
const previewOpen = ref(false);
const previewFailed = ref(false);
const pdfUrl = ref('');

const fileUrl = computed(() => getUrlFile(encodeURIComponent(props.asset.id)));
const fileName = computed(() => props.asset.name || t('forms.answers.attachment'));
const fileSize = computed(() => {
  const size = props.asset.size;
  if (size === undefined) return '';
  const [divisor, unit] = fileSizeUnits.find(([value]) => size >= value) ?? [1, 'byte'];
  return new Intl.NumberFormat(locale.value, {
    style: 'unit',
    unit,
    maximumFractionDigits: 1,
  }).format(size / divisor);
});
const previewKind = computed(() => {
  const ext = props.asset.name?.split('.').pop()?.toLowerCase();
  return Object.entries(previewExtensions).find(([, extensions]) =>
    ext && extensions.includes(ext),
  )?.[0];
});

watch([previewOpen, previewKind, fileUrl], async ([open, kind, url], _, onCleanup) => {
  previewFailed.value = false;
  pdfUrl.value = '';
  if (!open || kind !== 'pdf') return;

  const controller = new AbortController();
  const { signal } = controller;
  let objectUrl: string | undefined;
  onCleanup(() => {
    controller.abort();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  });

  try {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Unable to fetch the attachment preview');
    const file = await response.blob();
    if (signal.aborted) return;
    objectUrl = URL.createObjectURL(file.slice(0, file.size, 'application/pdf'));
    pdfUrl.value = objectUrl;
  } catch {
    if (!signal.aborted) previewFailed.value = true;
  }
});

async function copyLink() {
  try {
    await navigator.clipboard.writeText(new URL(fileUrl.value, window.location.origin).href);
    toast.success(t('forms.answers.attachmentLinkCopied'));
  } catch {
    toast.error(t('forms.answers.attachmentLinkCopyError'));
  }
}
</script>

<style scoped>
.form-answer-file {
  width: 232px;
  max-width: 100%;
}
</style>
