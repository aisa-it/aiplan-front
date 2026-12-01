<template>
  <v-text-field
    v-model="text"
    :label="label"
    density="compact"
    variant="underlined"
    hide-details
    clearable
    :clear-icon="quasarIcons.cancel"
    class="mb-2"
  >
    <template #append-inner>
      <v-menu v-model="open" :close-on-content-click="false">
        <template #activator="{ props: activator }">
          <v-btn v-bind="activator" :icon="quasarIcons.event" variant="text" color="icon" density="compact" :aria-label="label" />
        </template>
        <v-locale-provider :locale="locale" :messages="{ en, ru }">
          <v-card>
            <v-date-picker
              :model-value="days"
              multiple="range"
              :first-day-of-week="1"
              :prev-icon="quasarIcons.chevronLeft"
              :next-icon="quasarIcons.chevronRight"
              :mode-icon="quasarIcons.arrowDropDown"
              hide-header
              @update:model-value="selectDays"
            />
            <v-card-actions class="justify-between">
              <v-btn :icon="quasarIcons.today" variant="text" color="icon" :aria-label="t('searchIssues.today')" @click="selectDays([new Date()])" />
              <v-btn variant="text" color="primary" @click="open = false">{{ t('searchIssues.close') }}</v-btn>
            </v-card-actions>
          </v-card>
        </v-locale-provider>
      </v-menu>
    </template>
  </v-text-field>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { en, ru } from 'vuetify/locale';
import dayjs from 'dayjs';
import { quasarIcons } from '../icons/quasar-icons';
import type { DateRange } from '../model/search-filter-form';

defineProps<{ label: string }>();
const range = defineModel<DateRange>({ required: true });
const { t, locale } = useI18n();
const open = ref(false);
const text = ref<string | null>(null);
let editing = false;

watch(range, ({ from, to }) => {
  if (!editing) text.value = from || to ? from + '-' + to : '';
}, { immediate: true, flush: 'sync' });
watch(text, (value) => {
  const [from = '', to = ''] = (value ?? '').split('-').map((part) => part.trim());
  if (range.value.from === from && range.value.to === to) return;
  editing = true;
  range.value = { from, to };
  editing = false;
}, { flush: 'sync' });

const days = computed(() => {
  const from = dayjs(range.value.from, 'DD.MM.YYYY', true);
  const to = dayjs(range.value.to, 'DD.MM.YYYY', true);
  const result: Date[] = [];
  if (from.isValid() && to.isValid() && !to.isBefore(from)) {
    const count = Math.min(to.diff(from, 'day'), 3660);
    for (let index = 0; index <= count; index += 1) result.push(from.add(index, 'day').toDate());
  } else if (from.isValid()) result.push(from.toDate());
  return result;
});

const selectDays = (value: unknown) => {
  if (!Array.isArray(value)) return;
  const format = (date: Date | string | undefined) => date ? dayjs(date).format('DD.MM.YYYY') : '';
  const from = format(value[0]);
  range.value = { from, to: format(value.at(-1)) || from };
};
</script>
