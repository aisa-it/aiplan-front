import { isAxiosError } from 'axios';
import { httpClient } from '@/services/clients';

const UPLOAD_ENDPOINT = '/api/auth/attachments/tus/';
const TUS_CONTENT_TYPE = 'application/offset+octet-stream';
const TUS_HEADERS = { 'Tus-Resumable': '1.0.0' };

export type AttachmentTarget = { type: 'issue' | 'doc'; id: string };
export type PendingAttachment = { file: File; path?: string };

type UploadOptions = {
  signal?: AbortSignal;
  onProgress?: (uploaded: number) => void;
  chunkSize?: number;
  retryDelays?: readonly number[];
};

const encodeMetadata = (metadata: Record<string, string>) =>
  Object.entries(metadata)
    .map(([key, value]) => {
      if (!value) return key;

      const bytes = new TextEncoder().encode(value);
      return `${key} ${btoa(String.fromCharCode(...bytes))}`;
    })
    .join(',');

const startUpload = async (target: AttachmentTarget, file: File, signal?: AbortSignal) => {
  const { headers } = await httpClient.post(UPLOAD_ENDPOINT, null, {
    signal,
    headers: {
      ...TUS_HEADERS,
      'Content-Type': false,
      'Upload-Length': file.size,
      'Upload-Metadata': encodeMetadata({
        file_name: file.name,
        file_type: file.type,
        file_size: String(file.size),
        [`${target.type}_id`]: target.id,
        entity_type: target.type,
      }),
    },
  });

  const { location } = headers;
  if (typeof location !== 'string' || !location) {
    throw new Error(
      'The attachment upload response did not include a location',
    );
  }

  const endpoint = new URL(UPLOAD_ENDPOINT, window.location.origin);
  const { pathname, search } = new URL(location, endpoint);
  if (!pathname.startsWith(UPLOAD_ENDPOINT)) {
    throw new Error('The attachment upload returned an unexpected path');
  }

  return pathname + search;
};

const getUploadOffset = async (path: string, size: number, signal?: AbortSignal) => {
  const { headers, status } = await httpClient.head(path, {
    signal,
    headers: TUS_HEADERS,
    validateStatus: (code) =>
      (code >= 200 && code < 300) || code === 404 || code === 410,
  });
  if (status === 404 || status === 410) return undefined;

  const offset = Number(headers['upload-offset'] ?? NaN);
  const length = Number(headers['upload-length'] ?? NaN);
  if (
    length !== size ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > size
  ) {
    throw new Error('The attachment server returned invalid upload progress');
  }
  return offset;
};

async function uploadRemaining(target: AttachmentTarget, upload: PendingAttachment, options: UploadOptions) {
  const { file } = upload;
  const { signal, onProgress } = options;
  let path = upload.path;
  let offset: number | undefined =
    path === undefined ? undefined : await getUploadOffset(path, file.size, signal);

  if (path === undefined || offset === undefined) {
    path = await startUpload(target, file, signal);
    upload.path = path;
    offset = 0;
  }

  onProgress?.(offset);
  while (offset < file.size) {
    const start: number = offset;
    const end = Math.min(file.size, start + (options.chunkSize ?? file.size));
    const content = file.slice(start, end, TUS_CONTENT_TYPE);
    const { headers } = await httpClient.patch<void>(path, content, {
      signal,
      headers: {
        ...TUS_HEADERS,
        'Content-Type': TUS_CONTENT_TYPE,
        'Upload-Offset': start,
      },
      onUploadProgress: onProgress && ((event) => onProgress(start + Math.min(content.size, event.loaded))),
    });
    if (Number(headers['upload-offset'] ?? NaN) !== end) {
      throw new Error('The attachment server did not confirm a complete upload');
    }
    offset = end;
    onProgress?.(offset);
  }
}

function waitToRetry(delay: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, delay);
    function abort() {
      clearTimeout(timer);
      reject(signal?.reason);
    }
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
  });
}

export async function uploadAttachment(target: AttachmentTarget, upload: PendingAttachment, options: UploadOptions = {}) {
  const delays = options.retryDelays ?? [];
  for (let attempt = 0; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      await uploadRemaining(target, upload, options);
      return;
    } catch (error) {
      const delay = delays[attempt];
      if (delay === undefined || options.signal?.aborted || !upload.path || !isAxiosError(error)) throw error;
      const status = error.response?.status;
      if (status !== undefined && status < 500 && ![408, 409, 423, 429].includes(status)) throw error;
      await waitToRetry(delay, options.signal);
    }
  }
}
