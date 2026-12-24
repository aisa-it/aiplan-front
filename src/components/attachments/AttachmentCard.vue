<template>
  <div ref="card" class="attachment-card" :class="{ 'attachment-card--actions-open': actionsOpen }" :title="name">
    <div class="attachment-card__thumbnail">
      <div class="attachment-card__icon" aria-hidden="true">
        <slot name="icon">
          <AttachmentTypeIcon :extension="extension" :size="42" />
        </slot>
      </div>
      <button v-if="hasActions" type="button" class="attachment-card__touch-trigger"
        :aria-expanded="actionsOpen" :aria-label="t('attachments.rowActions', { name })"
        @click="actionsOpen = !actionsOpen" />
      <div v-if="hasActions" class="attachment-card__actions" @click="actionsOpen = false">
        <v-btn
          v-if="copyLabel"
          type="button"
          icon="mdi-link-variant"
          size="28"
          rounded="sm"
          variant="flat"
          :disabled="disabled"
          :title="copyLabel"
          :aria-label="copyLabel"
          @click="emit('copy')"
        />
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
        <slot name="actions" />
      </div>
    </div>
    <div class="attachment-card__details">
      <div class="attachment-card__row">
        <span class="min-w-0 truncate">{{ fileName }}</span>
        <span class="shrink-0 text-xs font-semibold">{{ formattedSize }}</span>
      </div>
      <div class="attachment-card__row attachment-card__metadata">
        <slot name="metadata">
          <time v-if="timestamp" :datetime="timestamp" class="truncate">
            {{ formattedDate }}
          </time>
        </slot>
        <span v-if="extension" class="ml-auto shrink-0 font-semibold">.{{ extension }}</span>
      </div>
    </div>
    <slot name="footer" />
  </div>
</template>

<script setup lang="ts">
import { onClickOutside } from '@vueuse/core';
import { computed, ref, useSlots, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import AttachmentTypeIcon from './AttachmentTypeIcon.vue';
import { attachmentNameParts } from './entity-attachments';

const props = defineProps<{
  name: string;
  size: number;
  createdAt?: string | Date;
  download?: { url: string; label: string };
  previewLabel?: string;
  copyLabel?: string;
  removeLabel?: string;
  disabled?: boolean;
}>();
const emit = defineEmits<{ preview: []; remove: []; copy: [] }>();
const { locale, t } = useI18n();
const slots = useSlots();
const card = useTemplateRef('card');
const actionsOpen = ref(false);
const hasActions = computed(() => !!(props.download || props.previewLabel || props.removeLabel || props.copyLabel || slots.actions));
watch(actionsOpen, (open, _, onCleanup) => {
  if (open) onCleanup(onClickOutside(card, () => { actionsOpen.value = false; }));
});

const fileSizeUnits = ['KB', 'MB', 'GB', 'TB'];
const nameParts = computed(() => attachmentNameParts(props.name));
const fileName = computed(() => nameParts.value.baseName);
const extension = computed(() => nameParts.value.extension);

const formattedSize = computed(() => {
  let size = props.size / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < fileSizeUnits.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${Number(size.toFixed(1))} ${fileSizeUnits[unitIndex]}`;
});
const timestamp = computed(() => props.createdAt instanceof Date ? props.createdAt.toISOString() : props.createdAt);
const formattedDate = computed(() => {
  if (!props.createdAt) return '';
  const options = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' } as const;
  if (props.createdAt instanceof Date) return new Intl.DateTimeFormat(locale.value, options).format(props.createdAt);
  const parts = props.createdAt.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!parts) return props.createdAt;
  // Show the date and clock time from the API, independent of the browser's zone.
  return new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' })
    .format(new Date(`${parts[1]}T${parts[2]}:00Z`));
});
</script>

<style scoped>
.attachment-card {
  --attachment-hover: rgb(var(--v-theme-primary) / 30%);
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
  --attachment-hover: rgb(var(--v-theme-primary) / 24%);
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

.attachment-card__touch-trigger {
  display: none;
  position: absolute;
  inset: 0;
}

.attachment-card--actions-open .attachment-card__actions {
  opacity: 1;
  pointer-events: auto;
}

.attachment-card__actions:focus-within {
  opacity: 1;
  pointer-events: auto;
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

@media (hover: hover) {
  .attachment-card:hover .attachment-card__actions {
    opacity: 1;
    pointer-events: auto;
  }
}

@media (hover: none) {
  .attachment-card__touch-trigger {
    display: block;
  }
  .attachment-card--actions-open .attachment-card__actions {
    inset-inline: max(0px, (100% - 150px) / 2);
    background-color: rgb(var(--v-theme-surface));
    background-image: linear-gradient(var(--attachment-hover), var(--attachment-hover));
  }
}
</style>
