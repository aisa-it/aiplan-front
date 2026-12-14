<template>
  <div>
    <template v-if="!file">
      <v-btn
        type="button"
        block
        variant="outlined"
        :color="message ? 'error' : 'primary'"
        :disabled="disabled"
        :aria-describedby="describedBy"
        :aria-invalid="Boolean(message)"
        class="form-attachment-dropzone"
        :class="{ 'form-attachment-dropzone--active': dragging }"
        @click="fileInput?.click()"
        @dragenter.prevent="onDragOver"
        @dragover.prevent="onDragOver"
        @dragleave.prevent="onDragLeave"
        @drop.prevent.stop="onDrop"
      >
        <LinkIcon aria-hidden="true" />
        <span class="whitespace-normal">{{ t('forms.fill.attachment.choose') }}</span>
      </v-btn>
      <input
        ref="fileInput"
        type="file"
        hidden
        :disabled="disabled"
        @change="onFileChange"
      />
    </template>

    <div v-else class="px-2 pt-4">
      <AttachmentCard
        :name="file.name"
        :size="file.size"
        :created-at="selectedAt"
        :download="fileUrl ? { url: fileUrl, label: t('forms.fill.attachment.download') } : undefined"
        :preview-label="previewKind ? t('forms.fill.attachment.preview') : undefined"
        :remove-label="t('forms.fill.attachment.remove')"
        :disabled="disabled"
        @preview="openPreview"
        @remove="file = null"
      />
    </div>

    <p v-if="message" :id="errorId" class="mt-1 text-sm text-error" role="alert">
      {{ message }}
    </p>
    <div class="text-xs" :class="{ 'mt-2 text-medium-emphasis': !file }">
      <p v-if="!file">
        {{ t('forms.fill.attachment.formats') }}:
        <v-dialog max-width="570" :aria-labelledby="formatsTitleId">
          <template #activator="{ props: activatorProps }">
            <button type="button" class="font-semibold" v-bind="activatorProps">
              {{ t('forms.fill.attachment.showFormats') }}
            </button>
          </template>
          <template #default="{ isActive }">
            <v-card class="rounded-xl">
              <v-card-title :id="formatsTitleId">
                {{ t('forms.fill.attachment.formats') }}
              </v-card-title>
              <v-card-text>
                <p v-for="(extensions, group) in formatGroups" :key="group" class="mb-1">
                  <strong>{{ t('forms.fill.attachment.formatGroups.' + group) }}:</strong>
                  {{ extensions }}
                </p>
              </v-card-text>
              <v-card-actions class="justify-end">
                <v-btn color="primary" variant="outlined" @click="isActive.value = false">
                  {{ t('common.actions.close') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </template>
        </v-dialog>
      </p>
      <p :id="sizeLimitId">{{ t('forms.fill.attachment.sizeLimit', { size: maxSize }) }}</p>
    </div>

    <EditorImagePreview
      v-if="file && fileUrl && previewOpen && previewKind === 'image'"
      v-model="previewOpen"
      :src="fileUrl"
      :alt="file.name"
    />
    <v-dialog
      v-else-if="file && fileUrl && previewKind && previewKind !== 'image'"
      v-model="previewOpen"
      :width="previewKind === 'audio' ? 480 : '90vw'"
      :aria-labelledby="previewTitleId"
    >
      <v-card class="rounded-xl">
        <v-card-title class="flex items-center justify-between gap-2">
          <h3 :id="previewTitleId" class="min-w-0 truncate text-lg">
            {{ file.name }}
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
            <p class="mb-2">{{ t('forms.fill.attachment.previewUnavailable') }}</p>
            <v-btn variant="outlined" :href="fileUrl" :download="file.name">
              {{ t('forms.fill.attachment.download') }}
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
            v-else
            :src="fileUrl"
            :title="file.name"
            class="h-[70vh] w-full"
          />
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<script lang="ts">
const selectionDates = new WeakMap<File, Date>();
</script>

<script setup lang="ts">
import { useObjectUrl } from '@vueuse/core';
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import AttachmentCard from '@/components/attachments/AttachmentCard.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import EditorImagePreview from '@/modules/editor/components/EditorImagePreview.vue';

const formatGroups = {
  documents: '.doc, .docx, .xls, .xlsx, .ppt, .pptx, .pdf, .txt, .rtf, .odt, .ods, .odp',
  images: '.jpg, .jpeg, .png, .gif, .svg, .bmp, .tiff, .tif',
  archives: '.zip, .rar, .7z',
  audio: '.mp3, .wav, .ogg, .oga, .opus, .m4a, .aac, .flac',
  video: '.mp4, .avi, .mov, .mkv',
  other: '.csv, .html, .htm, .json, .xml',
};
const previewExtensions = {
  image: ['png', 'jpeg', 'jpg', 'gif'],
  video: ['mp4', 'mov', 'wmv', 'webm', 'mkv'],
  audio: [
    'wav', 'aiff', 'aif', 'ape', 'flac', 'mp3', 'ogg', 'oga', 'opus', 'm4a',
    'aac', 'weba', 'wma',
  ],
  pdf: ['pdf'],
};
const bytesPerMegabyte = 1024 ** 2;

const props = defineProps<{
  authenticated: boolean;
  disabled?: boolean;
  error?: string;
}>();
const file = defineModel<File | null>({ required: true });
const { t } = useI18n();

const fileInput = ref<HTMLInputElement>();
const dragging = ref(false);
const tooLarge = ref(false);
const previewOpen = ref(false);
const previewFailed = ref(false);
const formatsTitleId = useId();
const previewTitleId = useId();
const errorId = useId();
const sizeLimitId = useId();

const maxSize = computed(() => (props.authenticated ? 50 : 5));
const message = computed(() =>
  tooLarge.value ? t('forms.fill.attachment.tooLarge', { size: maxSize.value }) : props.error,
);
const describedBy = computed(() =>
  message.value ? sizeLimitId + ' ' + errorId : sizeLimitId,
);
const selectedAt = computed(() => file.value ? selectionDates.get(file.value) : undefined);
const previewKind = computed(() => {
  const ext = file.value?.name.split('.').pop()?.toLowerCase();
  return Object.entries(previewExtensions).find(([, extensions]) =>
    ext && extensions.includes(ext),
  )?.[0];
});
const fileUrl = useObjectUrl(computed(() =>
  previewKind.value === 'pdf'
    ? file.value?.slice(0, file.value.size, 'application/pdf')
    : file.value,
));

watch(file, () => {
  tooLarge.value = false;
  previewOpen.value = false;
});

function selectFile(selected: File | undefined) {
  if (props.disabled || !selected) return;

  tooLarge.value = selected.size > maxSize.value * bytesPerMegabyte;
  if (!tooLarge.value) {
    selectionDates.set(selected, new Date());
    file.value = selected;
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  selectFile(input.files?.[0]);
  input.value = '';
}

function onDragOver(event: DragEvent) {
  const transfer = event.dataTransfer;
  if (props.disabled || !transfer?.types.includes('Files')) return;

  transfer.dropEffect = 'copy';
  dragging.value = true;
}

function onDragLeave(event: DragEvent) {
  const { currentTarget, relatedTarget } = event;
  if (
    currentTarget instanceof Node &&
    relatedTarget instanceof Node &&
    currentTarget.contains(relatedTarget)
  ) {
    return;
  }

  dragging.value = false;
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  selectFile(event.dataTransfer?.files[0]);
}

function openPreview() {
  previewFailed.value = false;
  previewOpen.value = true;
}
</script>

<style scoped>
.form-attachment-dropzone {
  min-height: 156px;
  border-style: dashed;
  text-transform: none;
}

.form-attachment-dropzone--active {
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 10%, transparent);
}

</style>
