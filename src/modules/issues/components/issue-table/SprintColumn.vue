<template>
  <div
    v-if="editable || placeholder"
    class="sprint-select relative min-w-0"
    :class="{ 'sprint-select--editable': editable && !disabled && !loading }"
  >
    <button
      type="button"
      class="flex min-h-8 w-full min-w-0 items-center justify-between gap-1 text-start enabled:cursor-pointer"
      :disabled="!editable || disabled || loading" :title="sprintText"
      :aria-label="placeholder && sprints?.length ? `${placeholder}: ${sprintText}` : undefined" aria-haspopup="dialog"
      @click.stop="emit('edit')"
    >
      <span class="truncate" :class="{ 'me-6': showClear, 'text-icon opacity-65': placeholder && !sprints?.length }">
        {{ sprintText }}
      </span>
      <v-progress-circular v-if="loading" indeterminate color="primary" size="16" width="2" class="shrink-0" />
      <v-icon v-else icon="mdi-menu-down" size="16" class="shrink-0" :class="{ 'text-icon opacity-65': placeholder }" />
    </button>
    <v-btn
      v-if="showClear" icon="mdi-close-circle" variant="text" color="icon" size="24"
      class="absolute! end-4 top-1 opacity-70" :disabled="disabled || loading"
      :aria-label="t('issues.board.sprints.clear')" @click.stop="emit('clear')"
    />
  </div>
  <span v-else class="ml-1 block truncate" :title="sprintText">{{ sprintText }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoSprintLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const props = defineProps<{
  sprints?: DtoSprintLight[];
  editable?: boolean;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  loading?: boolean;
}>();
const emit = defineEmits<{ edit: []; clear: [] }>();
const { t } = useI18n();

const showClear = computed(() => props.clearable && props.editable && props.sprints?.some(({ id }) => !!id));
const sprintText = computed(() =>
  props.sprints?.length
    ? props.sprints.map((sprint) => sprint.name).join(', ')
    : props.placeholder ?? t('issues.notSelected'),
);
</script>

<style scoped>
.sprint-select {
  border-block-end: 1px solid rgb(var(--v-theme-border));
}

.sprint-select--editable:is(:hover, :focus-within) {
  border-block-end-color: rgb(var(--v-theme-primary));
}
</style>
