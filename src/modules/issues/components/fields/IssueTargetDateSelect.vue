<template>
  <div @click.stop>
    <v-menu v-model="open" :close-on-content-click="false" :location="menuLocation">
      <template #activator="{ props: activatorProps }">
        <button
          v-bind="activatorProps" type="button" :disabled="disabled || saving"
          class="flex min-h-8 max-w-full items-center gap-1.5 rounded-lg whitespace-nowrap enabled:cursor-pointer enabled:hover:text-primary"
        >
          <CalendarIcon class="shrink-0" />
          <span class="truncate" :title="label">{{ label }}</span>
          <v-progress-circular v-if="saving" indeterminate size="16" width="2" />
        </button>
      </template>
      <TargetDatePicker v-if="open" :initial-date="date" :is-saving="!!saving" @save="emit('select', $event)" />
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import CalendarIcon from '@/components/icons/CalendarIcon.vue';

defineProps<{
  date?: string | null;
  label: string;
  saving?: boolean;
  disabled?: boolean;
  menuLocation?: 'bottom end';
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ select: [date: string | null] }>();
const TargetDatePicker = defineAsyncComponent(() => import('../issue-table/TargetDatePicker.vue'));
</script>
