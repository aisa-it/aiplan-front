import type { DtoRequestAnswer } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { FormDetails } from './form.types';

export type FillField = NonNullable<FormDetails['fields']>[number];
export type FillValue = string | number | boolean | string[] | File | null;
export type FillFieldError =
  | 'required'
  | 'number'
  | 'date'
  | 'color'
  | 'textLength'
  | 'selection';

const MAX_FORM_NUMBER = 9_999_999_999_999;

export function getFieldOptions(field: FillField): string[] {
  const options = field.validate?.opt;
  if (!Array.isArray(options)) return [];

  return options.map((option: unknown) => {
    const value =
      option && typeof option === 'object' && 'value' in option
        ? option.value
        : option;
    if (typeof value === 'string') return value;
    return typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
  });
}

function isNumericField(field: FillField): boolean {
  return (
    field.type === 'numeric' ||
    ((field.type === 'input' || field.type === 'textarea') &&
      field.validate?.value_type === 'numeric')
  );
}

export function getInitialValue(field: FillField): FillValue {
  if (isNumericField(field)) return null;
  switch (field.type) {
    case 'checkbox':
      return false;
    case 'multiselect':
      return [];
    case 'input':
    case 'textarea':
    case 'color':
      return '';
    default:
      return null;
  }
}

function matchesDependency(
  dependency: NonNullable<FillField['depend_on']>,
  parent: FillField,
  value: FillValue,
): boolean {
  if (parent.type === 'checkbox') {
    return typeof value === 'boolean' && String(value) === String(dependency.value);
  }
  if (parent.type !== 'select' && parent.type !== 'multiselect') return false;

  const expected =
    dependency.option_index == null
      ? dependency.value
      : getFieldOptions(parent)[dependency.option_index];
  if (expected == null || expected === '') return false;
  const option = String(expected);
  return Array.isArray(value) ? value.includes(option) : value === option;
}

export function getFormPages(
  fields: readonly FillField[],
  values: readonly FillValue[],
): number[][] {
  const depths: (number | undefined)[] = [];

  function getVisibleDepth(index: number): number {
    const cached = depths[index];
    if (cached !== undefined) return cached;
    const field = fields[index];
    if (!field) return -1;

    depths[index] = -1;
    const dependency = field.depend_on;
    const parentIndex = dependency?.field_index;
    if (!dependency || parentIndex == null) {
      depths[index] = 0;
      return 0;
    }

    const parent = fields[parentIndex];
    if (!parent || !Number.isInteger(parentIndex)) return -1;
    const parentDepth = getVisibleDepth(parentIndex);
    const parentValue = values[parentIndex];
    if (
      parentDepth < 0 ||
      !matchesDependency(
        dependency,
        parent,
        parentValue === undefined ? getInitialValue(parent) : parentValue,
      )
    ) return -1;

    return (depths[index] = parentDepth + 1);
  }

  const pages: number[][] = [];
  fields.forEach((_, index) => {
    const depth = getVisibleDepth(index);
    if (depth >= 0) (pages[depth] ??= []).push(index);
  });
  return pages;
}

function isMissing(value: FillValue | undefined): boolean {
  return (
    value == null ||
    (typeof value === 'string' && !value.trim()) ||
    (Array.isArray(value) && !value.length)
  );
}

function getNumber(value: FillValue | undefined): number | undefined {
  const number = typeof value === 'string' && /^\d+$/.test(value.trim())
    ? Number(value)
    : value;
  if (
    typeof number === 'number' &&
    Number.isInteger(number) &&
    number >= 0 &&
    number <= MAX_FORM_NUMBER
  ) return number;
}

function getDateTimestamp(value: FillValue | undefined): number | undefined {
  if (typeof value !== 'string') return;

  const date = /^\d{2}\.\d{2}\.\d{4}$/.test(value)
    ? value.split('.').reverse().join('-')
    : value;
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return;

  const parsed = new Date(`${date}T00:00:00Z`);
  const timestamp = parsed.getTime();
  if (Number.isFinite(timestamp) && parsed.toISOString().slice(0, 10) === date) {
    return timestamp;
  }
}

function getColor(value: FillValue | undefined): string | undefined {
  if (typeof value !== 'string') return;
  const hex = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex}`;
}

export function getFieldError(
  field: FillField,
  value: FillValue | undefined,
): FillFieldError | undefined {
  if (field.type === 'checkbox') return;
  if (isMissing(value)) return field.required ? 'required' : undefined;
  if (isNumericField(field) && getNumber(value) === undefined) return 'number';
  if (field.type === 'date' && getDateTimestamp(value) === undefined) return 'date';
  if (field.type === 'color' && getColor(value) === undefined) return 'color';

  const maxLength = field.type === 'input' ? 300 : 1000;
  if (
    (field.type === 'input' || field.type === 'textarea') &&
    typeof value === 'string' &&
    value.length > maxLength
  ) return 'textLength';

  if (field.type === 'select' || field.type === 'multiselect') {
    const options = getFieldOptions(field);
    const valid = field.type === 'select'
      ? typeof value === 'string' && options.includes(value)
      : Array.isArray(value) && value.every((option) => option && options.includes(option));
    if (!valid) return 'selection';
  }
}

function serializeValue(
  field: FillField,
  value: FillValue,
  uploadedIds: WeakMap<File, string>,
) {
  if (isMissing(value)) return null;
  if (isNumericField(field)) return getNumber(value) ?? null;
  if (field.type === 'date') return getDateTimestamp(value) ?? null;
  if (field.type === 'color') return getColor(value) ?? null;
  if (field.type === 'attachment') {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? uploadedIds.get(value) ?? null
      : null;
  }
  return value;
}

export function buildFormAnswers(
  fields: readonly FillField[],
  values: readonly FillValue[],
  uploadedIds: WeakMap<File, string>,
): DtoRequestAnswer[] {
  const visible = new Set(getFormPages(fields, values).flat());
  return fields.map((field, index) => {
    if (!visible.has(index)) return { value: null };
    const value = values[index];
    return {
      value: serializeValue(
        field,
        value === undefined ? getInitialValue(field) : value,
        uploadedIds,
      ),
    };
  });
}
