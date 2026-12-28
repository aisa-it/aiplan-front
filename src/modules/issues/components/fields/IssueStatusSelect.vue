<template>
  <div @click.stop>
    <v-menu v-model="open" :close-on-content-click="false">
      <template #activator="{ props: activatorProps }">
        <button
          v-bind="activatorProps" type="button" :aria-label="label"
          :disabled="disabled || saving"
          class="flex min-h-8 w-full items-center gap-2 border-b border-border text-left enabled:cursor-pointer enabled:hover:border-primary disabled:border-transparent"
        >
          <span v-if="state?.color" class="size-3 shrink-0 rounded-full"
            :style="{ backgroundColor: state.color }" />
          <span class="min-w-0 flex-1 truncate" :title="state?.name">{{ state?.name || emptyLabel }}</span>
          <v-progress-circular v-if="saving" indeterminate size="16" width="2" />
          <v-icon v-else-if="!disabled" :icon="open ? 'mdi-menu-up' : 'mdi-menu-down'" size="18" />
        </button>
      </template>
      <v-list :min-width="menuMinWidth" max-width="360" max-height="320" density="compact">
        <div v-if="loading" class="flex justify-center p-3">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="error" class="p-4 text-center">{{ error }}</div>
        <v-list-item v-for="option in items" :key="option.id" :disabled="saving || !option.id"
          @click="option.id && emit('select', option.id)">
          <div class="flex items-center gap-2">
            <span class="size-3 shrink-0 rounded-full" :style="{ backgroundColor: option.color }" />
            <span class="wrap-break-word">{{ option.name }}</span>
          </div>
          <template #append>
            <v-icon v-if="option.id === state?.id" icon="mdi-check" size="18" />
          </template>
        </v-list-item>
      </v-list>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import type { DtoStateLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

defineProps<{
  state?: DtoStateLight | null;
  items: DtoStateLight[];
  disabled?: boolean;
  saving?: boolean;
  loading?: boolean;
  error?: string;
  label?: string;
  emptyLabel?: string;
  menuMinWidth?: number;
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ select: [id: string] }>();
</script>
