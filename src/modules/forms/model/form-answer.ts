import type {
  DtoFileAsset,
  DtoFormAnswer,
  TypesFormFields,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import dayjs from 'dayjs';

export type FormAnswerField = Omit<TypesFormFields, 'value'> & {
  value?: unknown;
};

export type FormAnswer = Omit<DtoFormAnswer, 'fields'> & {
  fields?: FormAnswerField[];
};

type AnswerLabels = {
  yes: string;
  no: string;
  empty: string;
  attachment: string;
};

function readOptionValue(value: unknown): unknown {
  return value && typeof value === 'object' && 'value' in value
    ? value.value
    : value;
}

function formatScalar(value: unknown): string {
  if (typeof value === 'string') return value.trim() ? value : '';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return String(value);
  return '';
}

export function formatAnswerValue(
  field: FormAnswerField,
  labels: AnswerLabels,
): string {
  const value = readOptionValue(field.value);

  if (field.type === 'checkbox') {
    if (value === true || value === 'true') return labels.yes;
    if (value === false || value === 'false') return labels.no;
    return labels.empty;
  }

  if (field.type === 'attachment') {
    return typeof value === 'string' && value.trim()
      ? labels.attachment
      : labels.empty;
  }

  if (field.type === 'date') {
    if (typeof value !== 'number' && typeof value !== 'string') {
      return labels.empty;
    }
    const date = dayjs(value);
    return date.isValid() ? date.format('DD.MM.YYYY') : labels.empty;
  }

  const formatted = Array.isArray(value)
    ? value
        .map((option) => formatScalar(readOptionValue(option)))
        .filter(Boolean)
        .join(', ')
    : formatScalar(value);
  return formatted || labels.empty;
}

export function getAnswerAttachment(
  answer: FormAnswer | null | undefined,
  value: unknown,
): (DtoFileAsset & { id: string }) | undefined {
  const id = readOptionValue(value);
  if (typeof id !== 'string' || !id.trim()) return;

  const asset =
    answer?.attachments?.find((attachment) => attachment.id === id)?.asset ??
    (answer?.attachment?.id === id ? answer.attachment.asset : undefined);
  if (asset?.id) return { ...asset, id: asset.id };
}
