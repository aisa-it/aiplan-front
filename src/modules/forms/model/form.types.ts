import type {
  AiplanReqForm,
  DtoForm,
  TypesFormFieldDependency,
  TypesFormFields,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

export const FORM_QUESTION_TYPES = [
  'input',
  'textarea',
  'checkbox',
  'numeric',
  'color',
  'date',
  'select',
  'multiselect',
  'attachment',
] as const;

export type FormQuestionType = (typeof FORM_QUESTION_TYPES)[number];

export const FORM_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export type FormPriority = (typeof FORM_PRIORITIES)[number];

export type FormQuestionDependency = {
  field_index: number | null;
  option_index?: number | null;
  value?: boolean | null;
};

export type FormQuestion = {
  key: number;
  type: FormQuestionType;
  label: string;
  required: boolean;
  depend_on: FormQuestionDependency | null;
  property_template_id: string | null;
  issue_name_field: boolean;
  validate?: {
    validation_type?: string;
    value_type?: string;
    opt?: string[];
  };
};

export type FormDraft = {
  title: string;
  description: string;
  end_date: string;
  auth_require: boolean;
  target_project_id: string | null;
  default_issue_priority: FormPriority | null;
  notification_channels: {
    app: boolean;
    telegram: boolean;
    email: boolean;
  };
  fields: FormQuestion[];
};

// Legacy answers can refer to an option by value. The SDK describes the indexed format.
type FormApiQuestion = Omit<TypesFormFields, 'depend_on'> & {
  depend_on?: (Omit<TypesFormFieldDependency, 'value'> & {
    value?: boolean | number | string | null;
  }) | null;
  property_template_id?: string | null;
};

export type FormDetails = Omit<DtoForm, 'fields' | 'target_project_id'> & {
  fields?: FormApiQuestion[];
  target_project_id?: DtoForm['target_project_id'] | string;
  default_issue_priority?: string | null;
};

export type FormWritePayload = Omit<AiplanReqForm, 'fields'> & {
  fields: (Pick<FormQuestion, 'type' | 'label' | 'required' | 'property_template_id' | 'validate'> & {
    depend_on: TypesFormFieldDependency | null;
    issue_name_field?: boolean;
  })[];
  default_issue_priority: FormPriority | null;
};
