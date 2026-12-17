<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
    @show="name = initialName"
  >
    <q-card style="width: min(400px, 95vw); border-radius: 12px">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">{{ title }}</div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <q-form @submit="onSubmit">
          <q-input
            v-model="name"
            class="base-input"
            :label="label"
            dense
            autofocus
            :maxlength="NAME_MAX_LENGTH"
            :rules="[(val) => !!val?.trim() || 'Введите название']"
            lazy-rules
          />
          <div class="row justify-end q-mt-lg q-gutter-sm">
            <q-btn
              flat
              dense
              no-caps
              class="secondary-btn"
              style="width: 110px"
              label="Отмена"
              v-close-popup
            />
            <q-btn
              :label="submitLabel"
              :disable="!name.trim() || saving"
              :loading="saving"
              flat
              dense
              no-caps
              class="primary-btn"
              style="width: 110px"
              type="submit"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { NAME_MAX_LENGTH } from '../../constants/teams';

withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    label?: string;
    initialName?: string;
    submitLabel?: string;
    saving?: boolean;
  }>(),
  {
    label: 'Название',
    initialName: '',
    submitLabel: 'Сохранить',
    saving: false,
  },
);

const emits = defineEmits<{
  'update:modelValue': [value: boolean];
  submit: [name: string];
}>();

const name = ref('');

const onSubmit = () => emits('submit', name.value.trim());
</script>
