import type { DtoProjectPropertyTemplate } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export const PROPERTY_TYPES = [
  'string', 'boolean', 'select', 'multiselect', 'link', 'lookup', 'date', 'datetime',
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export type PropertyDependency =
  | { parent_template_id: string; mode: 'options_map'; options_map: Record<string, string[]> }
  | { parent_template_id: string; mode: 'row_filter'; row_filter_attr: string };

// The installed SDK predates lookup, multiselect and property dependencies.
export type ProjectProperty = Omit<DtoProjectPropertyTemplate, 'type' | 'options'> & {
  id: string;
  type?: string;
  options?: string[] | null;
  dictionary_id?: string | null;
  dependency?: PropertyDependency | null;
  unique_values?: boolean;
};

export interface ProjectPropertyForm {
  name: string;
  type: PropertyType;
  options?: string[];
  dictionary_id?: string;
  dependency?: PropertyDependency | { parent_template_id: null };
  only_admin: boolean;
  unique_values: boolean;
}

export function isPropertyType(type: string | undefined): type is PropertyType {
  return PROPERTY_TYPES.some((value) => value === type);
}
