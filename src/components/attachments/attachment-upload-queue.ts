import { onScopeDispose, reactive, ref, shallowRef } from 'vue';
import { uploadAttachment, type AttachmentTarget, type PendingAttachment } from './attachment-upload';

const parallelUploads = 5;
const uploadChunkSize = 16 * 1024 ** 2;
const uploadRetryDelays = [0, 1000, 3000, 5000];

type UploadItem = PendingAttachment & {
  id: number;
  status: 'pending' | 'uploading' | 'success' | 'error' | 'cancelled';
  progress: number;
};

const queues = new Map<string, ReturnType<typeof createUploadQueue>>();

export function useAttachmentUploadQueue(target: AttachmentTarget) {
  // Keep the queue for the current browser tab, even without an attachment block mounted.
  const key = `${target.type}:${target.id}`;
  let queue = queues.get(key);
  if (!queue) {
    queue = createUploadQueue(target, () => queues.delete(key));
    queues.set(key, queue);
  }
  onScopeDispose(queue.attach());
  return queue;
}

function createUploadQueue(target: AttachmentTarget, release: () => void) {
  const uploads = ref<UploadItem[]>([]);
  const completed = shallowRef<{ name: string }>();
  const activeUploads = new Map<number, AbortController>();
  let nextUploadId = 0;
  let views = 0;

  function clearDetachedSuccesses() {
    if (views > 0) return;
    uploads.value = uploads.value.filter(({ status }) => status !== 'success');
    if (!uploads.value.length && !activeUploads.size) release();
  }

  function attach() {
    views++;
    return () => {
      views--;
      clearDetachedSuccesses();
    };
  }

  function enqueue(file: File) {
    if (uploads.value.some((entry) => entry.file.name === file.name)) return false;
    uploads.value.push(reactive({ file, id: ++nextUploadId, status: 'pending', progress: 0 }));
    return true;
  }

  function startPendingUploads() {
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
      entry.status = 'success';
      entry.progress = 100;
      completed.value = { name: entry.file.name };
    } catch {
      if (!signal.aborted) entry.status = 'error';
    } finally {
      activeUploads.delete(entry.id);
      clearDetachedSuccesses();
      startPendingUploads();
    }
  }

  function cancel(entry: UploadItem) {
    if (entry.status !== 'pending' && entry.status !== 'uploading') return;
    entry.status = 'cancelled';
    activeUploads.get(entry.id)?.abort();
  }

  function retry(entry: UploadItem) {
    if (entry.status !== 'error' && entry.status !== 'cancelled') return;
    entry.status = 'pending';
    startPendingUploads();
  }

  function dismiss(entry: UploadItem) {
    if (entry.status === 'error' || entry.status === 'cancelled') {
      uploads.value = uploads.value.filter(({ id }) => id !== entry.id);
    }
  }

  function acknowledge(finished: Set<number>) {
    if (finished.size) uploads.value = uploads.value.filter(({ id }) => !finished.has(id));
  }

  return { uploads, completed, attach, enqueue, startPendingUploads, cancel, retry, dismiss, acknowledge };
}
