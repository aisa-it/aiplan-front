<template>
  <section class="entity-attachments">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="flex items-center gap-3 text-lg leading-6 font-semibold">
        {{ t('attachments.title') }}
        <span class="entity-attachment-count">{{ attachments.length }}</span>
      </h2>
      <template v-if="hasPendingUploads">
        <span class="text-xs" role="status">{{ t('attachments.uploading', uploadingCount) }}</span>
        <v-btn variant="text" color="primary" size="small" @click="cancelAll">{{ t('attachments.cancel') }}</v-btn>
      </template>
      <ActionMenu v-if="attachments.length" :items="menuItems" location="bottom end" plain>
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            class="ms-auto shrink-0"
            type="button"
            icon="mdi-dots-horizontal"
            variant="text"
            color="icon"
            size="small"
            :aria-label="t('attachments.actions')"
          />
        </template>
      </ActionMenu>
    </div>

    <AttachmentFilePicker
      v-if="canUpload"
      class="entity-attachment-picker"
      :label="t('attachments.add')"
      :max-file-size="maxSizeGb * 1024 ** 3"
      @select="selectFiles"
    />
    <ul v-if="oversized.length" role="alert" class="text-sm text-error">
      <li v-for="name in oversized" :key="name">{{ t('attachments.tooLarge', { name, max: maxSizeGb }) }}</li>
    </ul>

    <div v-if="loading && !attachments.length && !uploads.length" class="flex gap-2 overflow-hidden" role="status"
      :aria-label="t('common.states.loading')">
      <v-skeleton-loader v-for="index in 3" :key="index" type="image" class="w-50 shrink-0" />
    </div>
    <div v-if="loadFailed" class="flex flex-wrap items-center gap-2" role="status">
      <span>{{ t('attachments.loadError') }}</span>
      <v-btn color="primary" variant="text" size="small" @click="refresh()">{{ t('attachments.retry') }}</v-btn>
    </div>

    <div v-if="attachments.length || uploads.length" class="entity-attachment-carousel">
      <div ref="scroller" class="entity-attachment-scroller" @scroll.passive="updateScroll">
        <ul ref="cards" class="entity-attachment-cards">
          <li v-for="file in attachments" :key="file.key">
            <AttachmentCard
              :name="file.name"
              :size="file.size"
              :created-at="file.createdAt"
              :copy-label="t('sidebar.copyLink')"
              :download="{ url: file.url, label: t('attachments.download') }"
              :preview-label="attachmentPreviewKind(file) ? t('attachments.preview') : undefined"
              :remove-label="canRemove && file.id ? t('common.actions.delete') : undefined"
              @copy="copyLink(file)"
              @preview="preview = file"
              @remove="deleteTarget = file"
            />
          </li>
          <li v-for="entry in uploads" :key="entry.id">
            <AttachmentCard :name="entry.file.name" :size="entry.file.size">
              <template #icon>
                <v-progress-circular v-if="entry.status === 'uploading'" :model-value="entry.progress"
                  color="primary" size="42" />
                <v-icon v-else-if="entry.status === 'success'" icon="mdi-check-circle-outline" color="success" size="42" />
                <v-icon v-else-if="entry.status === 'error'" icon="mdi-alert-circle-outline" color="error" size="42" />
                <v-icon v-else icon="mdi-upload-outline" size="42" />
              </template>
              <template v-if="entry.status !== 'success'" #actions>
                <v-btn v-if="entry.status === 'pending' || entry.status === 'uploading'" type="button" icon="mdi-close"
                  :size="28" :aria-label="t('attachments.cancel')" :title="t('attachments.cancel')" @click="cancel(entry)" />
                <template v-else>
                  <v-btn type="button" icon="mdi-refresh" :size="28" :disabled="!canUpload"
                    :aria-label="t('attachments.retryUpload')" :title="t('attachments.retryUpload')" @click="retry(entry)" />
                  <v-btn type="button" icon="mdi-delete-outline" :size="28" color="error"
                    :aria-label="t('common.actions.delete')" :title="t('common.actions.delete')" @click="dismiss(entry)" />
                </template>
              </template>
              <template #metadata>
                <span class="truncate" :title="uploadLabel(entry.status)">
                  {{ entry.status === 'uploading' ? `${entry.progress}%` : uploadLabel(entry.status) }}
                </span>
              </template>
              <template v-if="entry.status === 'uploading'" #footer>
                <v-progress-linear :model-value="entry.progress" color="primary" :height="3" />
              </template>
            </AttachmentCard>
          </li>
        </ul>
      </div>
      <v-btn v-if="canScrollBack" class="entity-attachment-arrow entity-attachment-arrow--back" type="button"
        icon="mdi-chevron-left" size="small" variant="flat" :aria-label="t('attachments.scrollBack')" @click="scroll(-300)" />
      <v-btn v-if="canScrollForward" class="entity-attachment-arrow entity-attachment-arrow--forward" type="button"
        icon="mdi-chevron-right" size="small" variant="flat" :aria-label="t('attachments.scrollForward')" @click="scroll(300)" />
    </div>
    <p class="entity-attachment-limit text-xs">{{ t('attachments.sizeLimit', { max: maxSizeGb }) }}</p>

    <AttachmentListDialog
      v-if="listOpen"
      v-model="listOpen"
      :files="attachments"
      :can-remove="canRemove"
      :can-download-all="!!source.downloadAll"
      :downloading="downloading"
      @copy="copyLink"
      @preview="preview = $event"
      @remove="deleteTarget = $event"
      @download-all="downloadAll"
    />
    <AttachmentPreview v-if="preview" :model-value="true" :file="preview"
      @update:model-value="(visible) => { if (!visible) preview = undefined; }" />
    <v-dialog
      :model-value="!!deleteTarget"
      max-width="484"
      :persistent="deleting"
      :aria-labelledby="deleteTitleId"
      @update:model-value="(visible) => { if (!visible && !deleting) deleteTarget = undefined; }"
    >
      <v-card rounded="xl">
        <v-card-title :id="deleteTitleId" class="entity-attachment-delete-title">{{ t('attachments.deleteTitle') }}</v-card-title>
        <v-card-text class="entity-attachment-delete-text wrap-anywhere">
          <i18n-t keypath="attachments.deleteConfirm" scope="global" tag="p">
            <template #name><strong>"{{ deleteTarget?.name }}"</strong></template>
          </i18n-t>
          <p>{{ t('attachments.deleteWarning') }}</p>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="outlined" color="primary" :height="40" :disabled="deleting" @click="deleteTarget = undefined">
            {{ t('attachments.cancelDelete') }}
          </v-btn>
          <v-btn variant="flat" color="error" :height="40" :loading="deleting" :disabled="!canRemove" @click="deleteAttachment">
            {{ t('common.actions.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core';
import { computed, defineAsyncComponent, onScopeDispose, ref, shallowRef, toRef, useId, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import ActionMenu from '@/components/menus/ActionMenu.vue';
import { toast } from '@/modules/toast';
import AttachmentCard from './AttachmentCard.vue';
import AttachmentFilePicker from './AttachmentFilePicker.vue';
import type { AttachmentTarget } from './attachment-upload';
import { attachmentPreviewKind, type AttachmentSource, type SavedAttachment } from './entity-attachments';
import { useEntityAttachments } from './useEntityAttachments';

const AttachmentListDialog = defineAsyncComponent(() => import('./AttachmentListDialog.vue'));
const AttachmentPreview = defineAsyncComponent(() => import('./AttachmentPreview.vue'));
const props = withDefaults(defineProps<{
  target: AttachmentTarget;
  source: AttachmentSource;
  maxSizeGb: number;
  canUpload: boolean;
  canRemove: boolean;
  showSuccessNotifications?: boolean;
}>(), { showSuccessNotifications: true });
const emit = defineEmits<{ changed: [] }>();
const { t } = useI18n();
const {
  attachments, uploads, loading, loadFailed, uploadingCount, hasPendingUploads,
  enqueue, cancel, cancelAll, retry, dismiss, remove, refresh,
} = useEntityAttachments(props.target, props.source, toRef(props, 'canUpload'), toRef(props, 'showSuccessNotifications'),
  () => emit('changed'));
defineExpose({ refresh });
const listOpen = ref(false);
const preview = shallowRef<SavedAttachment>();
const deleteTarget = shallowRef<SavedAttachment>();
const deleting = ref(false);
const downloading = ref(false);
const downloadLifetime = new AbortController();
onScopeDispose(() => downloadLifetime.abort());
const deleteTitleId = useId();
const oversized = ref<string[]>([]);
const scroller = useTemplateRef<HTMLDivElement>('scroller');
const cards = useTemplateRef<HTMLUListElement>('cards');
const canScrollBack = ref(false);
const canScrollForward = ref(false);
const menuItems = computed(() => [
  ...(props.source.downloadAll ? [{
    label: t('attachments.downloadAll'),
    icon: 'download',
    onClick: downloadAll,
    disabledReason: downloading.value ? t('common.states.loading') : undefined,
  }] : []),
  { label: t('attachments.openList'), icon: 'list', onClick: () => { listOpen.value = true; } },
]);

useResizeObserver([scroller, cards], updateScroll);

function updateScroll() {
  const element = scroller.value;
  if (!element) return;
  canScrollBack.value = element.scrollLeft > 1;
  canScrollForward.value = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
}

function scroll(delta: number) {
  scroller.value?.scrollBy({ left: delta, behavior: 'smooth' });
}

function selectFiles(files: File[], invalid: string[]) {
  oversized.value = invalid;
  enqueue(files);
}

function uploadLabel(status: (typeof uploads.value)[number]['status']) {
  switch (status) {
    case 'pending': return t('attachments.pending');
    case 'error': return t('attachments.uploadError');
    case 'cancelled': return t('attachments.cancelled');
    case 'success': return t('attachments.added');
    default: return '';
  }
}

async function copyLink(file: SavedAttachment) {
  try {
    await navigator.clipboard.writeText(props.source.shareLink(file));
    if (props.showSuccessNotifications) toast.success(t('attachments.copied'));
  } catch {
    toast.error(t('attachments.copyError'));
  }
}

async function downloadAll() {
  if (!props.source.downloadAll || downloading.value) return;
  const { signal } = downloadLifetime;
  downloading.value = true;
  try {
    const { blob, fileName } = await props.source.downloadAll(signal);
    if (signal.aborted) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // The attachment source reports API errors.
  } finally {
    downloading.value = false;
  }
}

async function deleteAttachment() {
  const id = deleteTarget.value?.id;
  if (!id || !props.canRemove || deleting.value) return;
  deleting.value = true;
  try {
    await remove(id);
    if (props.showSuccessNotifications) toast.success(t('attachments.deleted'));
    deleteTarget.value = undefined;
  } catch {
    // Leave the confirmation open after a failed request.
  } finally {
    deleting.value = false;
  }
}
</script>

<style scoped>
.entity-attachments {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.entity-attachment-picker :deep(.attachment-dropzone) { min-height: 90px; }
.entity-attachment-limit { margin-top: -8px; }

.entity-attachment-count {
  display: inline-flex;
  min-width: 23px;
  height: 18px;
  align-items: center;
  justify-content: center;
  padding-inline: 8px;
  border-radius: 12px;
  color: #474a52;
  background-color: #bac4d5;
  font-size: 12px;
  font-weight: 400;
}

.entity-attachment-delete-title { font-size: 18px; font-weight: 600; }
.entity-attachment-delete-text { letter-spacing: normal; }
.entity-attachment-carousel { position: relative; }
.entity-attachment-scroller { overflow-x: auto; scrollbar-width: none; }
.entity-attachment-cards { display: flex; width: max-content; gap: 16px; padding-inline: 8px; }
.entity-attachment-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  opacity: 0;
  pointer-events: none;
  background: rgb(var(--v-theme-border));
  color: rgb(var(--v-theme-icon));
}
.entity-attachment-arrow--back { inset-inline-start: 4px; }
.entity-attachment-arrow--forward { inset-inline-end: 4px; }

@media (hover: hover) {
  .entity-attachment-carousel:hover .entity-attachment-arrow,
  .entity-attachment-arrow:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }
}

@media (hover: none) {
  .entity-attachment-arrow { display: none; }
}
</style>
