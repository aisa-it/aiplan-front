import type { DtoAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { getUrlFile } from '@/utils/helpers';

export type AttachmentSource = {
  list: (signal: AbortSignal) => Promise<DtoAttachment[]>;
  remove: (attachmentId: string, signal: AbortSignal) => Promise<void>;
  shareLink: (file: SavedAttachment) => string;
  downloadAll?: (signal: AbortSignal) => Promise<{ blob: Blob; fileName: string }>;
};

export type SavedAttachment = {
  key: string;
  id?: string;
  assetId: string;
  name: string;
  size: number;
  contentType?: string;
  createdAt?: string;
  url: string;
};

const fileSizeUnits = [
  [1024 ** 3, 'gigabyte'],
  [1024 ** 2, 'megabyte'],
  [1024, 'kilobyte'],
] as const;

export function formatAttachmentSize(size: number, locale: string, maximumFractionDigits = 1) {
  const [divisor, unit] = fileSizeUnits.find(([value]) => size >= value) ?? [1, 'byte'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, maximumFractionDigits }).format(size / divisor);
}

export function attachmentNameParts(name: string) {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return { baseName: name, extension: '' };
  return { baseName: name.slice(0, dot), extension: name.slice(dot + 1).toLowerCase() };
}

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

export function attachmentIcon(extension: string) {
  return Object.entries(iconsByExtension).find(([, extensions]) => extensions.split(' ').includes(extension))?.[0]
    ?? 'mdi-file-outline';
}

export function toSavedAttachments(rows: DtoAttachment[], unnamed: string): SavedAttachment[] {
  return rows.flatMap(({ id, asset, created_at }) => {
    if (!asset?.id) return [];
    const date = created_at ? new Date(created_at) : undefined;
    const name = asset.name || unnamed;
    return [{
      key: id || asset.id,
      id,
      assetId: asset.id,
      name,
      size: asset.size ?? 0,
      contentType: asset.content_type || attachmentNameParts(name).extension,
      createdAt: date && !Number.isNaN(date.getTime()) ? created_at : undefined,
      url: getUrlFile(encodeURIComponent(asset.id)),
    }];
  });
}

const previewExtensions = {
  image: ['png', 'jpeg', 'jpg', 'gif', 'webp', 'bmp'],
  video: ['mp4', 'mov', 'wmv', 'webm', 'mkv'],
  audio: ['mp3', 'wav', 'ogg', 'oga', 'opus', 'm4a', 'aac', 'flac', 'aiff', 'aif', 'ape', 'weba', 'wma'],
  pdf: ['pdf'],
} as const;

export function attachmentPreviewKind(file: SavedAttachment) {
  const { extension } = attachmentNameParts(file.name);
  return (Object.keys(previewExtensions) as Array<keyof typeof previewExtensions>).find((kind) =>
    (previewExtensions[kind] as readonly string[]).includes(extension),
  );
}
