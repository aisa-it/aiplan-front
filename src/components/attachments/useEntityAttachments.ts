import { computed, onMounted, onScopeDispose, reactive, ref, shallowRef, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { toast } from '@/modules/toast';
import { uploadAttachment, type AttachmentTarget, type PendingAttachment } from './attachment-upload';
import { toSavedAttachments, type AttachmentSource, type SavedAttachment } from './entity-attachments';

const parallelUploads = 5;
const uploadChunkSize = 16 * 1024 ** 2;
const uploadRetryDelays = [0, 1000, 3000, 5000];

type UploadItem = PendingAttachment & {
  id: number;
  status: 'pending' | 'uploading' | 'success' | 'error' | 'cancelled';
  progress: number;
};

export function useEntityAttachments(target: AttachmentTarget, source: AttachmentSource, canUpload: Ref<boolean>) {
  const { t } = useI18n();
  const attachments = shallowRef<SavedAttachment[]>([]);
  const uploads = ref<UploadItem[]>([]);
  const loading = ref(true);
  const loadFailed = ref(false);
  const activeUploads = new Map<number, AbortController>();
  const lifetime = new AbortController();
  let listRequest: AbortController | undefined;
  let nextUploadId = 0;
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
    for (const controller of activeUploads.values()) controller.abort();
  });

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
      uploads.value = uploads.value.filter(({ id }) => !finished.has(id));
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
      if (uploads.value.some((entry) => entry.file.name === file.name)) {
        toast.error(t('attachments.duplicate', { name: file.name }));
        continue;
      }
      uploads.value.push(reactive({ file, id: ++nextUploadId, status: 'pending', progress: 0 }));
    }
    startPendingUploads();
  }

  function startPendingUploads() {
    if (lifetime.signal.aborted || !canUpload.value) return;
    const available = parallelUploads - activeUploads.size;
    const pending = uploads.value.filter((entry) => entry.status === 'pending' && !activeUploads.has(entry.id));
    for (const entry of pending.slice(0, available)) void upload(entry);
  }

  async function upload(entry: UploadItem) {
    const controller = new AbortController();
    activeUploads.set(entry.id, controller);
    entry.status = 'uploading';
    const { signal } = controller;

    try {
      await uploadAttachment(target, entry, {
        signal,
        chunkSize: uploadChunkSize,
        retryDelays: uploadRetryDelays,
        onProgress: (uploaded) => {
          if (!signal.aborted && entry.file.size) entry.progress = Math.min(99, Math.floor(uploaded * 100 / entry.file.size));
        },
      });
      if (signal.aborted) return;
      // Keep the entry visible until a refresh can show the persisted attachment.
      // If the list request fails, a retry of the list must not upload the file again.
      entry.status = 'success';
      entry.progress = 100;
      toast.success(t('attachments.addedForFile', { name: entry.file.name }));
      void refresh();
    } catch {
      if (!signal.aborted) entry.status = 'error';
    } finally {
      activeUploads.delete(entry.id);
      startPendingUploads();
    }
  }

  function cancel(entry: UploadItem) {
    if (entry.status !== 'pending' && entry.status !== 'uploading') return;
    entry.status = 'cancelled';
    activeUploads.get(entry.id)?.abort();
  }

  function cancelAll() {
    for (const entry of uploads.value) cancel(entry);
    toast.message(t('attachments.cancelled'));
  }

  function retry(entry: UploadItem) {
    if (!canUpload.value || (entry.status !== 'error' && entry.status !== 'cancelled')) return;
    entry.status = 'pending';
    startPendingUploads();
  }

  function dismiss(entry: UploadItem) {
    if (entry.status === 'error' || entry.status === 'cancelled') {
      uploads.value = uploads.value.filter(({ id }) => id !== entry.id);
    }
  }

  async function remove(attachmentId: string) {
    const { signal } = lifetime;
    await source.remove(attachmentId, signal);
    if (signal.aborted) return;
    attachments.value = attachments.value.filter(({ id }) => id !== attachmentId);
    void refresh();
  }

  return {
    attachments, uploads, loading, loadFailed, uploadingCount, hasPendingUploads,
    enqueue, cancel, cancelAll, retry, dismiss, remove, refresh,
  };
}
