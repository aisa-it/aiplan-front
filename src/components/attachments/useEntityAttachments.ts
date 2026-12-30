import { computed, onMounted, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { toast } from '@/modules/toast';
import type { AttachmentTarget } from './attachment-upload';
import { useAttachmentUploadQueue } from './attachment-upload-queue';
import { toSavedAttachments, type AttachmentSource, type SavedAttachment } from './entity-attachments';

export function useEntityAttachments(
  target: AttachmentTarget, source: AttachmentSource, canUpload: Ref<boolean>, showSuccessNotifications: Ref<boolean>,
  onChanged: () => void,
) {
  const { t } = useI18n();
  const queue = useAttachmentUploadQueue(target);
  const { uploads, cancel, dismiss } = queue;
  const attachments = shallowRef<SavedAttachment[]>([]);
  const loading = ref(true);
  const loadFailed = ref(false);
  const lifetime = new AbortController();
  let listRequest: AbortController | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;
  const uploadingCount = computed(() => uploads.value.filter(({ status }) => status === 'uploading').length);
  const hasPendingUploads = computed(() => uploads.value.some(({ status }) => status === 'pending' || status === 'uploading'));

  onMounted(() => {
    void refresh();
    pollTimer = setInterval(() => {
      if (!listRequest && document.visibilityState === 'visible') void refresh(true);
    }, 5000);
  });
  onScopeDispose(() => {
    clearInterval(pollTimer);
    lifetime.abort();
    listRequest?.abort();
  });

  watch(queue.completed, (completed) => {
    if (showSuccessNotifications.value && completed) toast.success(t('attachments.addedForFile', completed));
    if (completed) onChanged();
    void refresh();
  }, { flush: 'sync' });

  async function refresh(quiet = false) {
    if (lifetime.signal.aborted) return;
    listRequest?.abort();
    const controller = new AbortController();
    listRequest = controller;
    const { signal } = controller;
    const finished = new Set(uploads.value.filter(({ status }) => status === 'success').map(({ id }) => id));
    if (!quiet) {
      loading.value = true;
      loadFailed.value = false;
    }

    try {
      const rows = await source.list(signal);
      if (signal.aborted) return;
      attachments.value = toSavedAttachments(rows, t('attachments.unnamed'));
      queue.acknowledge(finished);
      loadFailed.value = false;
    } catch {
      if (!signal.aborted && !quiet) loadFailed.value = true;
    } finally {
      if (listRequest === controller) {
        listRequest = undefined;
        loading.value = false;
      }
    }
  }

  function enqueue(files: File[]) {
    if (!canUpload.value) return;
    for (const file of files) {
      if (!queue.enqueue(file)) {
        toast.error(t('attachments.duplicate', { name: file.name }));
      }
    }
    queue.startPendingUploads();
  }

  function cancelAll() {
    for (const entry of uploads.value) cancel(entry);
    toast.message(t('attachments.cancelled'));
  }

  function retry(entry: (typeof uploads.value)[number]) {
    if (canUpload.value) queue.retry(entry);
  }

  async function remove(attachmentId: string) {
    const { signal } = lifetime;
    await source.remove(attachmentId, signal);
    if (signal.aborted) return;
    attachments.value = attachments.value.filter(({ id }) => id !== attachmentId);
    onChanged();
    void refresh();
  }

  return {
    attachments, uploads, loading, loadFailed, uploadingCount, hasPendingUploads,
    enqueue, cancel, cancelAll, retry, dismiss, remove, refresh,
  };
}
