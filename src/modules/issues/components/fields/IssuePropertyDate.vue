<template>
  <v-menu v-model="open" :close-on-content-click="false" location="bottom end">
    <template #activator="{ props: activator }">
      <button v-bind="activator" type="button" :disabled="disabled"
        class="flex min-h-8 max-w-full items-center gap-1.5 rounded-lg enabled:cursor-pointer"
        :aria-label="label + ': ' + display">
        <CalendarIcon class="shrink-0" />
        <span class="truncate" :title="display">{{ display }}</span>
      </button>
    </template>
    <v-card class="flex! max-h-[85dvh] max-w-[calc(100vw-24px)] flex-col">
      <div class="flex min-h-0 flex-col items-center gap-3 overflow-y-auto p-2 min-[662px]:flex-row">
        <v-date-picker v-model="date" :first-day-of-week="1" width="300" class="max-w-full shrink-0" hide-header />
        <v-time-picker v-if="type === 'datetime'" v-model="time" format="24hr"
          width="300" class="max-w-full shrink-0" hide-title />
      </div>
      <v-card-actions class="shrink-0 justify-end gap-2">
        <v-btn variant="outlined" color="primary" :disabled="saving" @click="apply(null)">
          {{ t('issues.property.reset') }}
        </v-btn>
        <v-btn variant="flat" color="primary" :disabled="!nextValue" :loading="saving" @click="apply(nextValue)">
          {{ t('issues.targetDate.set') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import CalendarIcon from '@/components/icons/CalendarIcon.vue';
import { getTargetDateValue } from '../../composables/useIssueTargetDate';

const props = defineProps<{
  type: 'date' | 'datetime';
  value: string | null;
  label: string;
  disabled: boolean;
  saving: boolean;
  save: (value: string | null) => Promise<boolean>;
}>();
const { t } = useI18n();
const open = ref(false);
const date = ref<Date | null>(null);
const time = ref<string | null>(null);
const parsed = computed(() => {
  if (!props.value) return;
  const result = props.type === 'datetime' ? dayjs.unix(Number(props.value)) : dayjs(props.value);
  return result.isValid() ? result : undefined;
});
const display = computed(() => {
  const value = parsed.value;
  if (!value) return props.value || t('issues.property.empty');
  return props.type === 'datetime'
    ? `${value.format('DD.MM.YYYY HH:mm')} (UTC${value.format('Z')})`
    : value.format('DD.MM.YYYY');
});
const nextValue = computed(() => {
  if (!date.value) return null;
  if (props.type === 'date') return dayjs(date.value).format('YYYY-MM-DD');
  const value = getTargetDateValue(date.value, time.value);
  return value && value.unix() >= 0 ? String(value.unix()) : null;
});

watch(open, (isOpen) => {
  if (!isOpen) return;
  const initial = parsed.value ?? dayjs();
  date.value = initial.toDate();
  time.value = initial.format('HH:mm');
});

async function apply(value: string | null) {
  if (!props.disabled && await props.save(value)) open.value = false;
}
</script>
