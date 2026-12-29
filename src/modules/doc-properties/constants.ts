import { DocPropertyType } from './services/api';

export const DOC_PROPERTY_TYPE_LABELS: Record<DocPropertyType, string> = {
  string: 'Строка',
  number: 'Число',
  boolean: 'Да/Нет',
};

export const DOC_PROPERTY_TYPE_OPTIONS = (
  Object.keys(DOC_PROPERTY_TYPE_LABELS) as DocPropertyType[]
).map((value) => ({ value, label: DOC_PROPERTY_TYPE_LABELS[value] }));
