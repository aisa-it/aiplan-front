<template>
  <div @click.stop>
    <v-menu v-model="open" :close-on-content-click="false">
      <template #activator="{ props: activatorProps }">
        <div class="relative">
          <button
            v-bind="activatorProps" type="button" :aria-label="label"
            :disabled="disabled || saving"
            class="flex min-h-8 w-full items-center gap-1 border-b border-border text-left enabled:cursor-pointer enabled:hover:border-primary disabled:border-transparent"
            :class="{ 'pr-10': priority && !disabled, 'pr-5': !priority && !disabled }"
          >
            <span class="min-w-0 flex-1">
              <span v-if="label" class="block text-[10px]/3 text-icon">{{ label }}</span>
              <span class="flex items-center gap-1">
                <PrioritySingleIcon v-if="priority" :type="priority" class="shrink-0" />
                <span class="truncate">{{ priorityTitle }}</span>
              </span>
            </span>
            <v-progress-circular v-if="saving" indeterminate size="16" width="2" class="absolute right-0" />
            <v-icon v-else-if="!disabled" :icon="open ? 'mdi-menu-up' : 'mdi-menu-down'" size="18" class="absolute right-0" />
          </button>
          <button
            v-if="priority && !disabled && !saving"
            type="button" :aria-label="t('issues.clearPriority')"
            class="absolute top-1/2 right-5 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center opacity-60 transition-opacity hover:opacity-100 focus:opacity-100"
            @pointerdown.stop
            @click.stop.prevent="emit('clear')"
          >
            <v-icon icon="mdi-close-circle" size="16" />
          </button>
        </div>
      </template>
      <v-list v-if="open" :min-width="menuMinWidth" density="compact">
        <v-list-item v-for="option in options" :key="option.value" :disabled="saving"
          @click="emit('select', option.value)">
          <template #prepend>
            <div class="mr-2 flex size-5 shrink-0 items-center justify-center">
              <PrioritySingleIcon :type="option.value" />
            </div>
          </template>
          <v-list-item-title>{{ option.title }}</v-list-item-title>
          <template #append>
            <v-icon v-if="option.value === priority" icon="mdi-check" size="18" />
          </template>
        </v-list-item>
      </v-list>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PrioritySingleIcon from '@/components/icons/PrioritySingleIcon.vue';

const priorities = ['low', 'medium', 'high', 'urgent'] as const;
const props = defineProps<{
  priority?: string | null;
  disabled?: boolean;
  saving?: boolean;
  label?: string;
  menuMinWidth?: number;
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ select: [priority: (typeof priorities)[number]]; clear: [] }>();
const { t } = useI18n();
const options = computed(() => priorities.map((value) => ({ value, title: t(`issues.groups.priorities.${value}`) })));
const priorityTitle = computed(() =>
  options.value.find((option) => option.value === props.priority)?.title ?? t('issues.notSelected'),
);
</script>
