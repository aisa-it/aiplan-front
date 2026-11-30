<template>
  <section class="mb-4 w-full pb-3" :aria-label="questionTitle">
    <div class="flex min-h-8 flex-wrap items-center gap-x-4">
      <h3 class="text-sm font-normal">
        {{ questionTitle }} ({{ t('forms.question.types.' + question.type) }})
      </h3>
      <v-switch
        v-if="question.type !== 'checkbox'"
        :model-value="question.required"
        :label="t('forms.question.required')"
        color="#3f75ff"
        size="small"
        density="compact"
        hide-details
        class="question-switch"
        @update:model-value="setRequired($event === true)"
      />
      <v-switch
        v-if="parentOptions.length || question.depend_on"
        :model-value="question.depend_on !== null"
        :label="t('forms.question.dependent')"
        color="#3f75ff"
        size="small"
        density="compact"
        hide-details
        class="question-switch"
        @update:model-value="setDependent($event === true)"
      />
      <v-switch
        v-if="canBeIssueName"
        :model-value="question.issue_name_field"
        :label="t('forms.question.issueName')"
        color="#3f75ff"
        size="small"
        density="compact"
        hide-details
        class="question-switch"
        @update:model-value="setIssueName($event === true)"
      />
    </div>

    <div class="flex items-start gap-2">
      <v-text-field
        :model-value="question.label"
        :label="t('forms.question.label')"
        :rules="[(value) => !!value?.trim() || t('forms.question.labelRequired')]"
        variant="underlined"
        density="comfortable"
        hide-details="auto"
        class="min-w-0 grow"
        @update:model-value="patchQuestion({ label: $event ?? '' })"
      />
      <div v-if="fields.length > 1" class="question-order">
        <v-btn
          icon="mdi-chevron-up"
          variant="outlined"
          width="32"
          height="32"
          class="question-move"
          :aria-label="t('forms.question.moveUp')"
          :title="t('forms.question.moveUp')"
          :disabled="index === 0"
          @click="emit('move', -1)"
        />
        <v-btn
          icon="mdi-chevron-down"
          variant="outlined"
          width="32"
          height="32"
          class="question-move"
          :aria-label="t('forms.question.moveDown')"
          :title="t('forms.question.moveDown')"
          :disabled="index === fields.length - 1"
          @click="emit('move', 1)"
        />
      </div>
      <v-btn
        icon
        variant="flat"
        color="#ff5c5c"
        width="40"
        height="40"
        class="question-remove"
        :aria-label="t('forms.question.remove')"
        :title="t('forms.question.remove')"
        @click="emit('remove')"
      >
        <BinIcon color="#fff" aria-hidden="true" />
      </v-btn>
    </div>

    <div v-if="question.depend_on" class="mt-2">
      <p class="text-sm">{{ t('forms.question.condition') }}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <v-select
          :model-value="question.depend_on.field_index"
          :items="parentOptions"
          :label="t('forms.question.parent')"
          :rules="[validateParent]"
          hide-details="auto"
          @update:model-value="setDependencyParent"
        />
        <v-select
          v-if="selectedParent"
          :model-value="dependencyAnswer"
          :items="answerOptions"
          :label="t('forms.question.answer')"
          :rules="[validateAnswer]"
          hide-details="auto"
          @update:model-value="setDependencyAnswer"
        />
      </div>
    </div>

    <v-select
      v-if="propertyOptions.length"
      :model-value="question.property_template_id"
      :items="propertyOptions"
      :label="t('forms.question.property')"
      clearable
      hide-details="auto"
      @update:model-value="setProperty($event ?? null)"
    />

    <div v-if="isChoiceQuestion" class="mt-2 pl-4">
      <v-checkbox
        :model-value="question.type === 'multiselect'"
        :label="t('forms.question.multiple')"
        color="#3f75ff"
        density="compact"
        hide-details
        class="question-option-toggle"
        @update:model-value="setMultiple($event === true)"
      />
      <p v-if="boundProperty" class="text-sm text-medium-emphasis">
        {{ t('forms.question.propertyOptions') }}
      </p>
      <div
        v-for="(option, optionIndex) in options"
        :key="optionIndex"
        class="mb-2"
      >
        <p class="text-sm">{{ t('forms.question.option', { number: optionIndex + 1 }) }}</p>
        <div class="flex items-start gap-2">
          <v-text-field
            :model-value="option"
            :label="t('forms.question.optionRequired')"
            :aria-label="t('forms.question.option', { number: optionIndex + 1 })"
            :rules="[validateOption]"
            variant="underlined"
            density="comfortable"
            hide-details="auto"
            class="min-w-0 grow"
            @update:model-value="setOption(optionIndex, $event ?? '')"
          />
          <div v-if="options.length > 1" class="question-order">
            <v-btn
              icon="mdi-chevron-up"
              variant="outlined"
              width="32"
              height="32"
              class="question-move"
              :aria-label="t('forms.question.moveUp')"
              :title="t('forms.question.moveUp')"
              :disabled="optionIndex === 0"
              @click="emit('moveOption', optionIndex, -1)"
            />
            <v-btn
              icon="mdi-chevron-down"
              variant="outlined"
              width="32"
              height="32"
              class="question-move"
              :aria-label="t('forms.question.moveDown')"
              :title="t('forms.question.moveDown')"
              :disabled="optionIndex === options.length - 1"
              @click="emit('moveOption', optionIndex, 1)"
            />
          </div>
          <v-btn
            icon
            variant="flat"
            color="#ff5c5c"
            width="40"
            height="40"
            class="question-remove"
            :aria-label="t('forms.question.removeOption')"
            :title="t('forms.question.removeOption')"
            @click="emit('removeOption', optionIndex)"
          >
            <BinIcon color="#fff" aria-hidden="true" />
          </v-btn>
        </div>
      </div>
      <v-btn
        variant="text"
        color="primary"
        prepend-icon="mdi-plus"
        class="mt-1"
        @click="setOptions([...options, ''])"
      >
        {{ t('forms.question.addOption') }}
      </v-btn>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoProjectPropertyTemplate } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import type { FormQuestion, FormQuestionType } from '../model/form.types';

const propertyTypeByQuestion: Partial<Record<FormQuestionType, string>> = {
  input: 'string',
  textarea: 'string',
  numeric: 'string',
  color: 'string',
  checkbox: 'boolean',
  select: 'select',
  multiselect: 'multiselect',
};

const props = defineProps<{
  index: number;
  fields: readonly FormQuestion[];
  autoCreateIssue: boolean;
  propertyTemplates: readonly DtoProjectPropertyTemplate[] | null;
}>();

const question = defineModel<FormQuestion>({ required: true });
const emit = defineEmits<{
  remove: [];
  move: [direction: -1 | 1];
  selectIssueName: [];
  moveOption: [index: number, direction: -1 | 1];
  removeOption: [index: number];
}>();

const { t } = useI18n();
const questionTitle = computed(() =>
  t('forms.question.title', { number: props.index + 1 }),
);
const canBeIssueName = computed(() =>
  props.autoCreateIssue &&
  question.value.type === 'input' &&
  question.value.required &&
  !question.value.depend_on,
);
const isChoiceQuestion = computed(() => isChoice(question.value.type));
const options = computed(() => question.value.validate?.opt ?? []);

const parentOptions = computed(() =>
  props.fields.slice(0, props.index).flatMap((field, index) => {
    if (field.type !== 'checkbox' && !isChoice(field.type)) return [];
    return [
      {
        title: field.label.trim() || t('forms.question.untitled'),
        value: index,
        field,
      },
    ];
  }),
);
const selectedParent = computed(() =>
  parentOptions.value.find(
    ({ value }) => value === question.value.depend_on?.field_index,
  )?.field,
);
const answerOptions = computed(() => {
  const parent = selectedParent.value;
  if (parent?.type === 'checkbox') {
    return [
      { title: t('forms.question.checked'), value: true },
      { title: t('forms.question.unchecked'), value: false },
    ];
  }
  return (parent?.validate?.opt ?? []).map((title, index) => ({
    title: title.trim() || t('forms.question.option', { number: index + 1 }),
    value: index,
  }));
});
const dependencyAnswer = computed(() => {
  const dependency = question.value.depend_on;
  return selectedParent.value?.type === 'checkbox'
    ? dependency?.value
    : dependency?.option_index;
});

const propertyOptions = computed(() => {
  const propertyType = propertyTypeByQuestion[question.value.type];
  if (!props.autoCreateIssue || !propertyType) return [];

  const templates = props.propertyTemplates ?? [];

  const usedIds = new Set(
    props.fields
      .filter((_, index) => index !== props.index)
      .map((field) => field.property_template_id),
  );
  const items = templates.flatMap(({ id, name, type }) =>
    id && type === propertyType && !usedIds.has(id)
      ? [{ title: name || t('forms.question.unavailableProperty'), value: id }]
      : [],
  );
  const current = question.value.property_template_id;
  if (current && !items.some(({ value }) => value === current)) {
    const currentName = templates.find(({ id }) => id === current)?.name;
    items.push({
      title: currentName || t('forms.question.unavailableProperty'),
      value: current,
    });
  }
  return items;
});
const boundProperty = computed(() => {
  if (!props.autoCreateIssue || !isChoiceQuestion.value) return;
  return props.propertyTemplates?.find(
    ({ id }) => id === question.value.property_template_id,
  );
});

function isChoice(type: FormQuestionType) {
  return type === 'select' || type === 'multiselect';
}

function patchQuestion(patch: Partial<FormQuestion>) {
  question.value = { ...question.value, ...patch };
}

function setRequired(required: boolean) {
  patchQuestion({
    required,
    issue_name_field: required && question.value.issue_name_field,
  });
}

function setDependent(dependent: boolean) {
  patchQuestion({
    depend_on: dependent ? { field_index: null, value: null } : null,
    issue_name_field: !dependent && question.value.issue_name_field,
  });
}

function setDependencyParent(index: number | null) {
  patchQuestion({ depend_on: { field_index: index, value: null } });
}

function setDependencyAnswer(value: number | boolean | null) {
  const dependency = question.value.depend_on;
  if (!dependency) return;

  patchQuestion({
    depend_on:
      selectedParent.value?.type === 'checkbox'
        ? {
            field_index: dependency.field_index,
            value: typeof value === 'boolean' ? value : null,
          }
        : {
            field_index: dependency.field_index,
            option_index: typeof value === 'number' ? value : null,
            value: true,
          },
  });
}

function setIssueName(selected: boolean) {
  patchQuestion({ issue_name_field: selected });
  if (selected) emit('selectIssueName');
}

function setProperty(id: string | null) {
  const template = props.propertyTemplates?.find((item) => item.id === id);
  const suggestedOptions =
    isChoiceQuestion.value && !options.value.length ? template?.options : undefined;

  patchQuestion({
    property_template_id: id,
    ...(suggestedOptions?.length && {
      validate: { ...question.value.validate, opt: [...suggestedOptions] },
    }),
  });
}

function setMultiple(multiple: boolean) {
  const type = multiple ? 'multiselect' : 'select';
  if (question.value.type === type) return;
  patchQuestion({ type, property_template_id: null });
}

function setOptions(nextOptions: string[]) {
  patchQuestion({ validate: { ...question.value.validate, opt: nextOptions } });
}

function setOption(index: number, title: string) {
  setOptions(
    options.value.map((option, optionIndex) =>
      optionIndex === index ? title : option,
    ),
  );
}

function validateParent(value: number | null) {
  return (
    parentOptions.value.some((option) => option.value === value) ||
    t('forms.question.parentRequired')
  );
}

function validateAnswer(value: number | boolean | null | undefined) {
  return (
    answerOptions.value.some((option) => option.value === value) ||
    t('forms.question.answerRequired')
  );
}

function validateOption(value: string | null) {
  const label = value?.trim();
  if (!label) return t('forms.question.optionRequired');
  return (
    !boundProperty.value?.options ||
    boundProperty.value.options.includes(label) ||
    t('forms.question.propertyOptions')
  );
}
</script>

<style scoped>
.question-switch {
  --v-input-control-height: 32px;
}

.question-switch :deep(.v-label),
.question-option-toggle :deep(.v-label) {
  font-size: 0.875rem;
}

.question-switch :deep(.v-label) {
  padding-inline-start: 4px;
}

.question-order {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 40px;
}

.question-move,
.question-remove {
  flex: none;
  border-radius: 8px;
}

.question-move {
  border-color: rgb(var(--v-theme-border));
}

@media (max-width: 400px) {
  .question-order {
    flex-direction: column;
  }
}
</style>
