import dayjs from 'dayjs';

import {
  FORM_PRIORITIES,
  FORM_QUESTION_TYPES,
  type FormDetails,
  type FormDraft,
  type FormQuestion,
  type FormQuestionType,
  type FormWritePayload,
} from './form.types';

export function createFormQuestion(
  type: FormQuestionType,
  key: number,
): FormQuestion {
  return {
    key,
    type,
    label: '',
    required: type !== 'checkbox',
    depend_on: null,
    property_template_id: null,
    issue_name_field: false,
    validate:
      type === 'select' || type === 'multiselect' ? { opt: [] } : undefined,
  };
}

export function createFormDraft(form?: FormDetails): FormDraft {
  const projectId = form?.target_project_id;
  const priority = form?.default_issue_priority;
  const channels = form?.notification_channels;

  return {
    title: form?.title ?? '',
    description: form?.description ?? '',
    end_date: form
      ? (form.end_date?.slice(0, 10) ?? '')
      : dayjs().format('YYYY-MM-DD'),
    auth_require: form?.auth_require ?? false,
    target_project_id:
      typeof projectId === 'string'
        ? projectId || null
        : (form?.target_project_detail?.id ??
          (projectId?.valid === false ? null : (projectId?.uuid ?? null))),
    default_issue_priority:
      FORM_PRIORITIES.find((candidate) => candidate === priority) ?? null,
    notification_channels: {
      app: channels?.app ?? false,
      telegram: channels?.telegram ?? false,
      email: channels?.email ?? false,
    },
    fields: form?.fields?.map(normalizeQuestion) ?? [],
  };
}

type ApiQuestion = NonNullable<FormDetails['fields']>[number];

function normalizeQuestion(
  field: ApiQuestion,
  key: number,
  fields: ApiQuestion[],
): FormQuestion {
  const type = FORM_QUESTION_TYPES.find((candidate) => candidate === field.type);
  if (!type) throw new Error(`Unsupported form question type: ${field.type}`);

  const defaults = createFormQuestion(type, key);
  return {
    ...defaults,
    label: field.label ?? '',
    required: field.required ?? defaults.required,
    depend_on: normalizeDependency(field.depend_on, fields),
    property_template_id: field.property_template_id ?? null,
    issue_name_field: field.issue_name_field ?? false,
    validate: field.validate
      ? {
          ...field.validate,
          opt: field.validate.opt?.map(optionValue),
        }
      : defaults.validate,
  };
}

function normalizeDependency(
  dependency: ApiQuestion['depend_on'],
  fields: ApiQuestion[],
): FormQuestion['depend_on'] {
  if (!dependency) return null;

  const fieldIndex = dependency.field_index ?? null;
  const parent = fieldIndex === null ? undefined : fields[fieldIndex];
  const answer = dependency.value;
  const normalized = {
    field_index: fieldIndex,
    option_index: dependency.option_index,
    value: answer === true || answer === 'true' ? true
      : answer === false || answer === 'false' ? false : undefined,
  };

  if (
    (parent?.type === 'select' || parent?.type === 'multiselect') &&
    normalized.option_index == null &&
    answer != null
  ) {
    const index = parent.validate?.opt?.findIndex((option) =>
      optionValue(option) === String(answer),
    ) ?? -1;
    if (index >= 0) return { ...normalized, option_index: index, value: true };
  }

  return normalized;
}

function optionValue(option: unknown) {
  const value =
    option && typeof option === 'object' && 'value' in option ? option.value : option;
  return String(value ?? '');
}

export function toFormWritePayload(draft: FormDraft): FormWritePayload {
  const projectId = draft.target_project_id;
  return {
    title: draft.title.trim(),
    description: draft.description,
    end_date: draft.end_date || null,
    auth_require: draft.auth_require,
    target_project_id: projectId,
    default_issue_priority: projectId ? draft.default_issue_priority : null,
    notification_channels: { ...draft.notification_channels },
    fields: draft.fields.map((field) => {
      const dependency = field.depend_on;
      const validation = field.type === 'date' ? undefined : field.validate;
      return {
        type: field.type,
        label: field.label.trim(),
        required: field.required,
        depend_on:
          dependency?.field_index != null
            ? {
                field_index: dependency.field_index,
                option_index: dependency.option_index,
                value: dependency.value ?? undefined,
              }
            : null,
        property_template_id: projectId ? field.property_template_id : null,
        issue_name_field:
          field.type === 'input'
            ? Boolean(projectId && field.issue_name_field && field.required && !dependency)
            : undefined,
        validate: validation && {
          ...validation,
          opt: validation.opt?.map((option) => option.trim()),
        },
      };
    }),
  };
}

export function moveFormQuestion(
  questions: FormQuestion[],
  index: number,
  direction: -1 | 1,
): FormQuestion[] {
  const target = index + direction;
  if (
    index < 0 ||
    index >= questions.length ||
    target < 0 ||
    target >= questions.length
  ) {
    return questions;
  }

  const reordered = swapItems(questions, index, target);
  return reordered.map((question, position) => {
    const dependency = question.depend_on;
    if (dependency?.field_index == null) return question;

    const parentIndex = swappedIndex(dependency.field_index, index, target);
    if (parentIndex >= position) return { ...question, depend_on: null };
    if (parentIndex === dependency.field_index) return question;
    return {
      ...question,
      depend_on: { ...dependency, field_index: parentIndex },
    };
  });
}

export function removeFormQuestion(
  questions: FormQuestion[],
  index: number,
): FormQuestion[] {
  if (index < 0 || index >= questions.length) return questions;

  const remaining = questions.filter((_, position) => position !== index);
  return remaining.map((question) => {
    const dependency = question.depend_on;
    if (dependency?.field_index == null || dependency.field_index < index) {
      return question;
    }
    if (dependency.field_index === index) return { ...question, depend_on: null };
    return {
      ...question,
      depend_on: { ...dependency, field_index: dependency.field_index - 1 },
    };
  });
}

export function moveFormOption(
  questions: FormQuestion[],
  questionIndex: number,
  optionIndex: number,
  direction: -1 | 1,
): FormQuestion[] {
  const options = questions[questionIndex]?.validate?.opt;
  const target = optionIndex + direction;
  if (
    !options ||
    optionIndex < 0 ||
    optionIndex >= options.length ||
    target < 0 ||
    target >= options.length
  ) {
    return questions;
  }

  return updateFormOptions(
    questions,
    questionIndex,
    swapItems(options, optionIndex, target),
    (index) => swappedIndex(index, optionIndex, target),
  );
}

export function removeFormOption(
  questions: FormQuestion[],
  questionIndex: number,
  optionIndex: number,
): FormQuestion[] {
  const options = questions[questionIndex]?.validate?.opt;
  if (!options || optionIndex < 0 || optionIndex >= options.length) return questions;

  return updateFormOptions(
    questions,
    questionIndex,
    options.filter((_, index) => index !== optionIndex),
    (index) => {
      if (index === optionIndex) return null;
      return index > optionIndex ? index - 1 : index;
    },
  );
}

function updateFormOptions(
  questions: FormQuestion[],
  questionIndex: number,
  options: string[],
  remap: (index: number) => number | null,
): FormQuestion[] {
  return questions.map((question, position) => {
    if (position === questionIndex) {
      return { ...question, validate: { ...question.validate, opt: options } };
    }

    const dependency = question.depend_on;
    if (
      dependency?.field_index !== questionIndex ||
      dependency.option_index == null
    ) {
      return question;
    }

    const optionIndex = remap(dependency.option_index);
    return {
      ...question,
      depend_on: {
        ...dependency,
        option_index: optionIndex,
        value: optionIndex === null ? null : dependency.value,
      },
    };
  });
}

function swapItems<Item>(items: Item[], index: number, target: number): Item[] {
  const updated = [...items];
  const item = updated[index]!;
  updated[index] = updated[target]!;
  updated[target] = item;
  return updated;
}

function swappedIndex(index: number, first: number, second: number): number {
  if (index === first) return second;
  if (index === second) return first;
  return index;
}
