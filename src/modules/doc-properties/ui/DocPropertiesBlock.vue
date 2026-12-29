<template>
  <div class="doc-properties">
    <div
      v-for="prop in properties"
      :key="prop.template_id"
      class="doc-properties__row"
    >
      <div class="doc-properties__name word-wrap">{{ prop.name }}</div>

      <div v-if="!canEdit" class="doc-properties__value word-wrap">
        {{ displayValue(prop) }}
      </div>
      <q-toggle
        v-else-if="prop.type === 'boolean'"
        :model-value="prop.value === true"
        :disable="saving[prop.template_id]"
        dense
        @update:model-value="(v: boolean) => save(prop.template_id, v)"
      />
      <q-input
        v-else
        v-model="drafts[prop.template_id]"
        class="base-input"
        :type="prop.type === 'number' ? 'number' : 'text'"
        :maxlength="prop.type === 'string' ? STRING_MAX_LENGTH : undefined"
        :loading="saving[prop.template_id]"
        placeholder="—"
        dense
        hide-bottom-space
        @blur="commit(prop)"
        @keyup.enter="commit(prop)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { DocProperty, DocPropertyValue } from '../services/api';

const STRING_MAX_LENGTH = 1000;

const props = defineProps<{
  properties: DocProperty[];
  saving: Record<string, boolean>;
  canEdit: boolean;
  save: (templateId: string, value: DocPropertyValue) => Promise<boolean>;
}>();

// Текст в полях ввода: сохраняется по blur/Enter, а не на каждый символ
const drafts = ref<Record<string, string | number>>({});

const toDraft = (prop: DocProperty) =>
  prop.value === null || prop.value === undefined ? '' : String(prop.value);

const displayValue = (prop: DocProperty) => {
  if (prop.type === 'boolean') return prop.value ? 'Да' : 'Нет';
  return toDraft(prop) || '—';
};

// Пришедшее с сервера значение переписывает черновик только своего поля:
// сохранение одного поля не должно стирать недописанный текст в соседнем
watch(
  () => props.properties,
  (list, oldList) => {
    const old = new Map(oldList?.map((p) => [p.template_id, p.value]));
    for (const p of list) {
      if (!old.has(p.template_id) || old.get(p.template_id) !== p.value) {
        drafts.value[p.template_id] = toDraft(p);
      }
    }
  },
  { immediate: true },
);

const commit = async (prop: DocProperty) => {
  // q-input с type=number может вернуть в v-model число
  const draft = String(drafts.value[prop.template_id] ?? '').trim();
  if (draft === toDraft(prop) || props.saving[prop.template_id]) return;
  // Пустая строка - сброс поля, число сервер принимает и строкой
  const ok = await props.save(prop.template_id, draft === '' ? null : draft);
  if (!ok) drafts.value[prop.template_id] = toDraft(prop);
};
</script>

<style scoped lang="scss">
.doc-properties__row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 16px;
}

.doc-properties__name {
  font-size: 14px;
  font-weight: 600;
}

// Значение — обычным начертанием, чтобы не сливалось с названием
.doc-properties__value,
.doc-properties__row :deep(.q-field__native) {
  font-weight: 400;
}
</style>
