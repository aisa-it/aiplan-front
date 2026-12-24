import { adminPanelApi } from '@/services/clients';

export async function downloadFeedbackExport(signal: AbortSignal) {
  const { data, headers } = await adminPanelApi.exportFeedbackList({ format: 'blob', signal });
  const csv = data.stream().pipeThrough(new DecompressionStream('gzip'));
  const file = await new Response(csv, { headers: { 'Content-Type': 'text/csv;charset=utf-8' } }).blob();
  signal.throwIfAborted();

  const disposition = headers['content-disposition'];
  const name = typeof disposition === 'string'
    ? /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition)
    : undefined;
  const fileName = (name?.[1] ?? name?.[2])?.trim().replace(/\.gz$/i, '') || 'feedbacks.csv';

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }
}
