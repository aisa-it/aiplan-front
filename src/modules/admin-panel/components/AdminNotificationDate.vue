<template>
  <div>
    <v-menu v-model="open" :disabled="disabled" :close-on-content-click="false" location="bottom start">
      <template #activator="{ props: activator }">
        <v-btn
          v-bind="activator"
          :disabled="disabled"
          :color="invalid ? 'error' : 'text'"
          :aria-invalid="invalid || undefined"
          variant="outlined"
          height="40"
          class="w-full justify-start"
        >
          <CalendarIcon :width="24" :height="24" class="me-1.5" aria-hidden="true" />
          {{ model ? formatDateTime(model) : t('workspaceNotifications.dialog.sendAt') }}
        </v-btn>
      </template>

      <v-locale-provider :locale="locale" :messages="{ en, ru }">
        <v-card class="w-[336px] max-w-[calc(100vw-24px)] p-4">
          <div class="flex gap-3">
            <v-text-field
              :model-value="date ? dayjs(date).format('DD.MM.YYYY') : ''"
              :aria-label="t('common.fields.date')"
              density="compact"
              readonly
              hide-details
            />
            <v-text-field
              v-model="time"
              v-maska="'##:##'"
              :aria-label="t('common.fields.time')"
              :placeholder="t('adminPanel.createNotification.timeFormat')"
              :error="dateTimeIsPast"
              density="compact"
              inputmode="numeric"
              hide-details
              @blur="fixTime"
            />
          </div>
          <p v-if="dateTimeIsPast" role="alert" class="mt-1 text-xs text-error">
            {{ t('workspaceNotifications.dialog.pastDate') }}
          </p>
          <v-date-picker
            v-model="date"
            :min="dayjs(now).format('YYYY-MM-DD')"
            :max="dayjs(now).add(10, 'year').endOf('year').format('YYYY-MM-DD')"
            :first-day-of-week="1"
            width="100%"
            elevation="0"
            hide-header
          />
          <div class="flex gap-2">
            <v-btn variant="outlined" color="primary" class="flex-1" @click="open = false">
              {{ t('common.actions.cancel') }}
            </v-btn>
            <v-btn variant="flat" color="primary" class="flex-1" :disabled="!dateTimeValid" @click="save">
              {{ t('adminPanel.createNotification.setDate') }}
            </v-btn>
          </div>
        </v-card>
      </v-locale-provider>
    </v-menu>
    <p v-if="invalid" role="alert" class="mt-1 text-xs text-error">
      {{ t('workspaceNotifications.dialog.pastDate') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useNow } from '@vueuse/core';
import dayjs from 'dayjs';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { en, ru } from 'vuetify/locale';
import CalendarIcon from '@/components/icons/CalendarIcon.vue';
import { formatDateTime } from '@/utils/time';

defineProps<{ disabled: boolean; invalid: boolean }>();
const model = defineModel<string | null>({ required: true });
const { t, locale } = useI18n();
const open = ref(false);
const date = ref<Date | null>(null);
const time = ref<string | null>(null);
const now = useNow({ interval: 1000 });
const HOURS_PATTERN = /^([01]\d|2[0-3])$/;
const MINUTES_PATTERN = /^[0-5]\d$/;

const dateTime = computed(() => {
  if (!date.value || !time.value || time.value.length !== 5) return null;
  const [hours = '', minutes = ''] = time.value.split(':');
  if (!HOURS_PATTERN.test(hours) || !MINUTES_PATTERN.test(minutes)) return null;
  const value = dayjs(`${dayjs(date.value).format('YYYY-MM-DD')}T${time.value}`);
  return value.format('HH:mm') === time.value ? value : null;
});
const dateTimeIsPast = computed(() => dateTime.value?.isBefore(now.value, 'minute') ?? false);
const dateTimeValid = computed(() => Boolean(dateTime.value) && !dateTimeIsPast.value);

watch(open, (shown) => {
  if (!shown) return;
  const value = model.value ? dayjs(model.value) : dayjs();
  date.value = value.toDate();
  time.value = value.format('HH:mm');
});

function fixTime() {
  if (!time.value) return;
  const [hours = '', minutes = ''] = time.value.split(':');
  const fixedHours = HOURS_PATTERN.test(hours) ? hours : '00';
  const fixedMinutes = MINUTES_PATTERN.test(minutes) ? minutes : '00';
  time.value = `${fixedHours}:${fixedMinutes}`;
}

function save() {
  const value = dateTime.value;
  if (!value || value.isBefore(dayjs(), 'minute')) return;
  model.value = value.toISOString();
  open.value = false;
}
</script>
