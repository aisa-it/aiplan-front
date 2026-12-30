<template>
  <div class="grid gap-1">
    <div v-for="(value, index) in values" :key="index" class="flex items-center gap-1">
      <v-select
        :model-value="value" :items="optionsFor(index)" :aria-label="label"
        variant="underlined" density="compact" hide-details :disabled="disabled"
        @update:model-value="change(index, $event)"
      />
      <v-btn v-if="editable" icon="mdi-close" variant="text" color="icon" size="24" :disabled="disabled"
        :aria-label="t('issues.property.removeValue')" @click="change(index, null)">
        <v-tooltip activator="parent">{{ t('issues.property.removeValue') }}</v-tooltip>
      </v-btn>
    </div>
    <div v-if="adding" class="flex items-center gap-1">
      <v-select :items="optionsFor(values.length)" :aria-label="t('issues.property.chooseValue')"
        variant="underlined" density="compact" hide-details :disabled="disabled"
        @update:model-value="add" />
      <v-btn icon="mdi-close" variant="text" color="icon" size="24" :disabled="disabled"
        :aria-label="t('issues.property.removeValue')" @click="adding = false" />
    </div>
    <div v-if="editable">
      <v-btn prepend-icon="mdi-plus" variant="text" color="primary" size="small"
        :disabled="disabled || adding || !canAdd" @click="adding = true">
        {{ t(values.length ? 'issues.property.addValue' : 'issues.property.chooseValue') }}
      </v-btn>
      <v-tooltip v-if="unique && !canAdd && !disabled" activator="parent">{{ t('issues.property.allSelected') }}</v-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
  values: string[];
  options: string[];
  unique: boolean;
  editable: boolean;
  disabled: boolean;
  label?: string;
  revision: number;
  save: (values: string[]) => Promise<boolean>;
}>();
const { t } = useI18n();
const adding = ref(false);
const canAdd = computed(() => props.options.some((option) => !props.unique || !props.values.includes(option)));
watch(() => props.revision, () => { adding.value = false; });

function optionsFor(index: number) {
  const current = props.values[index];
  const options = props.unique
    ? props.options.filter((option) => option === current || !props.values.includes(option))
    : props.options;
  return current && !options.includes(current) ? [current, ...options] : options;
}

function change(index: number, value: string | null) {
  if (value === props.values[index]) return;
  const values = [...props.values];
  values.splice(index, 1, ...(value === null ? [] : [value]));
  void props.save(values);
}

async function add(value: string | null) {
  if (value !== null && await props.save([...props.values, value])) adding.value = false;
}
</script>
