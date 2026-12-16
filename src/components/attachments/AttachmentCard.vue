<template>
  <div class="attachment-card" :title="name">
    <div class="attachment-card__thumbnail">
      <div class="attachment-card__icon" aria-hidden="true">
        <FilePictureIcon v-if="icon === 'mdi-file-image'" :width="42" :height="42" />
        <v-icon v-else :icon="icon" size="38" />
      </div>
      <div v-if="download || previewLabel || removeLabel" class="attachment-card__actions">
        <v-btn
          v-if="download"
          icon="mdi-download-outline"
          size="28"
          rounded="sm"
          variant="flat"
          :href="download.url"
          :download="name"
          :disabled="disabled"
          :title="download.label"
          :aria-label="download.label"
        />
        <v-btn
          v-if="previewLabel"
          type="button"
          icon="mdi-magnify-plus-outline"
          size="28"
          rounded="sm"
          variant="flat"
          :disabled="disabled"
          :title="previewLabel"
          :aria-label="previewLabel"
          @click="emit('preview')"
        />
        <v-btn
          v-if="removeLabel"
          type="button"
          icon="mdi-delete-outline"
          size="28"
          rounded="sm"
          variant="flat"
          class="attachment-card__remove"
          :disabled="disabled"
          :title="removeLabel"
          :aria-label="removeLabel"
          @click="emit('remove')"
        />
      </div>
    </div>
    <div class="attachment-card__details">
      <div class="attachment-card__row">
        <span class="min-w-0 truncate">{{ fileName }}</span>
        <span class="shrink-0 text-xs font-semibold">{{ formattedSize }}</span>
      </div>
      <div class="attachment-card__row attachment-card__metadata">
        <time v-if="createdAt" :datetime="createdAt.toISOString()" class="truncate">
          {{ formattedDate }}
        </time>
        <span v-if="extension" class="ml-auto shrink-0 font-semibold">.{{ extension }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import FilePictureIcon from '@/components/icons/FilePictureIcon.vue';

const props = defineProps<{
  name: string;
  size: number;
  createdAt?: Date;
  download?: { url: string; label: string };
  previewLabel?: string;
  removeLabel?: string;
  disabled?: boolean;
}>();
const emit = defineEmits<{ preview: []; remove: [] }>();
const { locale } = useI18n();

const fileSizeUnits = ['KB', 'MB', 'GB', 'TB'];
const iconsByExtension: Record<string, string> = {
  'mdi-file-image': 'png jpg jpeg gif webp svg bmp tif tiff psd ai eps',
  'mdi-file-pdf-box': 'pdf',
  'mdi-file-table': 'xls xlsx ods csv',
  'mdi-file-document': 'doc docx odt rtf ppt pptx odp',
  'mdi-folder-zip': 'zip rar tar gz bz2 7z',
  'mdi-file-video': 'mp4 avi mov webm mkv wmv flv 3gp',
  'mdi-file-music': 'mp3 wav ogg oga opus m4a aac flac aiff aif ape weba wma',
  'mdi-file-code': 'js ts jsx tsx css html htm json xml yaml yml md txt vue py sql',
};

const extensionIndex = computed(() => {
  const index = props.name.lastIndexOf('.');
  return index > 0 && index < props.name.length - 1 ? index : props.name.length;
});
const fileName = computed(() => props.name.slice(0, extensionIndex.value));
const extension = computed(() => props.name.slice(extensionIndex.value + 1).toLowerCase());
const icon = computed(() => Object.entries(iconsByExtension).find(
  ([, extensions]) => extensions.split(' ').includes(extension.value),
)?.[0] ?? 'mdi-file-outline');

const formattedSize = computed(() => {
  let size = props.size / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < fileSizeUnits.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${Number(size.toFixed(1))} ${fileSizeUnits[unitIndex]}`;
});
const formattedDate = computed(() => props.createdAt && new Intl.DateTimeFormat(locale.value, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}).format(props.createdAt));
</script>

<style scoped>
.attachment-card {
  --attachment-hover: rgb(255 255 255 / 60%);
  --attachment-action: #fff;
  width: 200px;
  max-width: 100%;
  overflow: hidden;
  border: 1px solid rgb(var(--v-theme-border));
  border-radius: 8px;
  background-color: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-text));
}

.v-theme--dark .attachment-card {
  --attachment-hover: rgb(0 0 0 / 18%);
  --attachment-action: #474a52;
}

.attachment-card__thumbnail,
.attachment-card__actions {
  display: flex;
  align-items: center;
  justify-content: center;
}

.attachment-card__thumbnail {
  position: relative;
  height: 90px;
}

.attachment-card__actions {
  position: absolute;
  inset: 0;
  gap: 5px;
  opacity: 0;
  pointer-events: none;
  background-color: var(--attachment-hover);
  transition: opacity 0.2s ease;
}

.attachment-card__icon {
  transition: opacity 0.2s ease;
}

.attachment-card:hover .attachment-card__actions,
.attachment-card:focus-within .attachment-card__actions {
  opacity: 1;
  pointer-events: auto;
}

.attachment-card:hover .attachment-card__icon:has(+ .attachment-card__actions),
.attachment-card:focus-within .attachment-card__icon:has(+ .attachment-card__actions) {
  opacity: 0;
}

.attachment-card__actions .v-btn {
  background-color: var(--attachment-action);
  color: inherit;
}

.attachment-card__actions .attachment-card__remove {
  color: rgb(var(--v-theme-error));
}

.attachment-card__actions .v-btn:focus-visible {
  outline: 2px solid rgb(var(--v-theme-text));
  outline-offset: 1px;
}

.attachment-card__details {
  min-height: 48px;
  padding: 8px 8px 3px;
  background-color: rgb(var(--v-theme-border));
  font-size: 14px;
  line-height: 20px;
}

.attachment-card__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.attachment-card__metadata {
  font-size: 12px;
  line-height: 17px;
  color: color-mix(in srgb, currentColor 75%, transparent);
}

@media (hover: none) {
  .attachment-card__actions {
    opacity: 1;
    pointer-events: auto;
  }

  .attachment-card__icon:has(+ .attachment-card__actions) {
    opacity: 0;
  }
}
</style>
