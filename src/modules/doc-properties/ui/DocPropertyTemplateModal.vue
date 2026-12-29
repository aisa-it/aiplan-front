<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
  >
    <q-card style="width: min(400px, 95vw); border-radius: 12px">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">
          {{ editItem ? 'Редактировать поле' : 'Создать поле' }}
        </div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <q-form @submit="onSubmit" class="q-gutter-md">
          <q-input
            v-model="name"
            class="base-input"
            label="Название поля"
            dense
            autofocus
            :rules="[
              (val) => !!val?.trim() || 'Необходимо ввести название',
              (val) =>
                val.trim().length <= NAME_MAX_LENGTH ||
                `Максимальный размер - ${NAME_MAX_LENGTH} символов`,
            ]"
          />
          <q-select
            v-model="type"
            :options="DOC_PROPERTY_TYPE_OPTIONS"
            class="base-selector"
            label="Тип"
            dense
            emit-value
            map-options
            :disable="!!editItem"
            :hint="editItem ? 'Тип поля после создания не меняется' : ''"
          />
          <div class="row justify-end q-gutter-sm">
            <q-btn
              flat
              no-caps
              label="Отмена"
              class="secondary-btn"
              v-close-popup
            />
            <q-btn
              no-caps
              type="submit"
              class="primary-btn"
              :label="editItem ? 'Сохранить' : 'Создать'"
              :loading="loading"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { DocPropertyTemplate, DocPropertyType } from '../services/api';
import { DOC_PROPERTY_TYPE_OPTIONS } from '../constants';

const NAME_MAX_LENGTH = 100;

const props = defineProps<{
  modelValue: boolean;
  editItem: DocPropertyTemplate | null;
  loading?: boolean;
}>();

const emits = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'submit', data: { name: string; type: DocPropertyType }): void;
}>();

const name = ref('');
const type = ref<DocPropertyType>('string');

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    name.value = props.editItem?.name ?? '';
    type.value = props.editItem?.type ?? 'string';
  },
);

const onSubmit = () => {
  emits('submit', { name: name.value.trim(), type: type.value });
};
</script>
