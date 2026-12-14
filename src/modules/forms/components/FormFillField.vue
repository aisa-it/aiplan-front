<template>
  <section class="form-field min-w-0 wrap-anywhere" :aria-labelledby="labelId">
    <v-checkbox
      v-if="field.type === 'checkbox'"
      v-model="value"
      color="primary"
      density="compact"
      hide-details
      :disabled="disabled"
      class="mt-3"
    >
      <template #label><span :id="labelId">{{ field.label }}</span></template>
    </v-checkbox>

    <template v-else-if="field.type === 'select' || field.type === 'multiselect'">
      <button
        type="button"
        class="mt-2 flex w-full items-center gap-1 rounded-lg text-left font-bold hover:bg-white/10"
        :aria-expanded="expanded"
        :disabled="disabled"
        @click="expanded = !expanded"
      >
        <v-icon :icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="25" />
        <span :id="labelId">
          {{ field.label }} <span v-if="field.required" class="text-error">*</span>
        </span>
      </button>
      <div v-if="expanded" class="pl-[30px]">
        <v-checkbox
          v-for="(option, index) in options"
          :key="index"
          :model-value="Array.isArray(value) ? value.includes(option) : value === option"
          :label="option"
          :disabled="disabled"
          density="compact"
          hide-details
          color="primary"
          @update:model-value="toggleOption(option)"
        />
        <span v-if="!options.length" class="text-medium-emphasis">{{ t('forms.fill.noOptions') }}</span>
      </div>
      <p v-if="errorMessage" class="text-xs text-error" role="alert">{{ errorMessage }}</p>
    </template>

    <template v-else>
      <div :id="labelId" class="mb-2 font-bold">
        {{ field.label }} <span v-if="field.required" class="text-error">*</span>
      </div>

      <FormAttachmentInput
        v-if="field.type === 'attachment'"
        :model-value="file"
        :authenticated="authenticated"
        :disabled="disabled"
        :error="errorMessage"
        @update:model-value="value = $event"
      />
      <v-textarea
        v-else-if="field.type === 'textarea'"
        v-model="text"
        v-bind="inputProps"
        :maxlength="1000"
        counter
        rows="6"
      />
      <v-text-field
        v-else-if="field.type === 'date'"
        v-model="text"
        v-maska="'##.##.####'"
        v-bind="inputProps"
        inputmode="numeric"
        @keydown.enter.prevent
      >
        <template #append-inner>
          <v-btn
            icon="mdi-calendar-month"
            :aria-label="t('forms.fill.pickDate')"
            variant="text"
            density="compact"
            @click="pickerOpen = true"
          />
          <v-dialog v-model="pickerOpen" width="fit-content">
            <v-card>
              <v-date-picker
                :model-value="selectedDate"
                :first-day-of-week="1"
                min="1000-01-01"
                max="9999-12-31"
                color="primary"
                @update:model-value="setDate"
              />
              <v-card-actions class="justify-between">
                <v-btn variant="outlined" color="primary" @click="value = null">
                  {{ t('common.actions.reset') }}
                </v-btn>
                <v-btn variant="flat" color="primary" @click="pickerOpen = false">
                  {{ t('forms.fill.choose') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-dialog>
        </template>
      </v-text-field>
      <v-text-field
        v-else
        v-model="text"
        v-bind="inputProps"
        :counter="field.type === 'input'"
        :maxlength="field.type === 'input' ? 300 : undefined"
        :inputmode="field.type === 'numeric' ? 'numeric' : 'text'"
        @keydown.enter.prevent
      >
        <template v-if="field.type === 'numeric'" #append-inner>
          <v-btn
            v-for="delta in [1, -1]"
            :key="delta"
            :icon="delta > 0 ? 'mdi-plus' : 'mdi-minus'"
            :aria-label="t(delta > 0 ? 'forms.fill.increment' : 'forms.fill.decrement')"
            variant="text"
            density="compact"
            @click="adjustNumber(delta)"
          />
        </template>
        <template v-if="field.type === 'color'" #prepend-inner>
          <span class="size-3 rounded-full" :style="{ backgroundColor: color }" />
        </template>
        <template v-if="field.type === 'color'" #append-inner>
          <v-btn
            icon="mdi-eyedropper"
            :aria-label="t('forms.fill.pickColor')"
            variant="text"
            density="compact"
            @click="pickerOpen = true"
          />
          <v-dialog v-model="pickerOpen" width="fit-content">
            <v-color-picker
              :model-value="color"
              mode="hex"
              :modes="['hex']"
              @update:model-value="value = $event"
            />
          </v-dialog>
        </template>
      </v-text-field>
    </template>
  </section>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import {
  getFieldError,
  getFieldOptions,
  type FillField,
  type FillFieldError,
  type FillValue,
} from '../model/form-fill';
import FormAttachmentInput from './FormAttachmentInput.vue';

const props = defineProps<{
  field: FillField;
  authenticated: boolean;
  disabled: boolean;
  error?: FillFieldError;
}>();
const value = defineModel<FillValue>({ required: true });
const { t } = useI18n();
const labelId = useId();
const expanded = ref(true);
const pickerOpen = ref(false);
const options = computed(() => getFieldOptions(props.field));
const file = computed(() => value.value instanceof File ? value.value : null);
const errorMessage = computed(() => props.error && t('forms.fill.errors.' + props.error));
const inputProps = computed(() => ({
  label: t('forms.fill.hints.' + props.field.type),
  'aria-labelledby': labelId,
  'aria-required': !!props.field.required,
  density: 'compact' as const,
  disabled: props.disabled,
  errorMessages: errorMessage.value,
}));
const text = computed({
  get: () => String(value.value ?? ''),
  set(input: string) {
    value.value = props.field.type === 'color' && input && !input.startsWith('#')
      ? '#' + input
      : input;
  },
});
const color = computed(() => /^#[0-9a-f]{6}$/i.test(text.value) ? text.value : '#3f75ff');
const selectedDate = computed(() => {
  if (!text.value || getFieldError(props.field, text.value)) return null;
  const [day, month, year] = text.value.split('.').map(Number);
  return new Date(year, month - 1, day);
});

function setDate(date: Date | null) {
  value.value = date ? dayjs(date).format('DD.MM.YYYY') : null;
}

function adjustNumber(delta: number) {
  const next = (Number(value.value) || 0) + delta;
  if (!getFieldError(props.field, next)) value.value = next;
}

function toggleOption(option: string) {
  if (props.field.type === 'select') {
    value.value = value.value === option ? null : option;
    return;
  }
  const selected = Array.isArray(value.value) ? value.value : [];
  value.value = selected.includes(option)
    ? selected.filter((item) => item !== option)
    : [...selected, option];
}
</script>

<style scoped>
.form-field :deep(.v-label) {
  font-size: 14px;
  font-weight: 400;
}

.form-field :deep(.v-checkbox .v-label) {
  opacity: 1;
  white-space: normal;
}

.form-field :deep(.v-field) {
  font-weight: 400;
}

.form-field :deep(.v-field__append-inner) {
  align-items: center;
  padding-top: 0;
}
</style>
