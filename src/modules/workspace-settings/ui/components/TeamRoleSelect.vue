<template>
  <q-select
    dense
    emit-value
    map-options
    class="base-selector"
    :model-value="modelValue ?? NO_ROLE"
    :label="label"
    :options="options"
    :disable="disable"
    @update:model-value="
      (val: string) => emits('update:modelValue', val === NO_ROLE ? null : val)
    "
  />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ITeamRole } from '../../services/teams-api';

// q-select не показывает подпись у опции со значением null,
// поэтому «без роли» внутри компонента — пустая строка.
const NO_ROLE = '';

const props = withDefaults(
  defineProps<{
    modelValue: string | null;
    roles: ITeamRole[];
    label?: string;
    disable?: boolean;
  }>(),
  { label: 'Роль', disable: false },
);

const emits = defineEmits<{ 'update:modelValue': [value: string | null] }>();

const options = computed(() => [
  { label: 'Без роли', value: NO_ROLE },
  ...props.roles.map((r) => ({ label: r.name, value: r.id })),
]);
</script>
