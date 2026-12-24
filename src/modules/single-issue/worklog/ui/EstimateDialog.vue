<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
    @show="onShow"
  >
    <q-card class="estimate-dialog">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">Оценка времени</div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <q-form ref="form" class="column q-gutter-y-sm" @submit="submit">
          <q-input
            v-model="duration"
            dense
            autofocus
            clearable
            class="base-input"
            label="Оценка"
            :hint="hint"
            :rules="[durationRule]"
          />

          <div class="row justify-end q-gutter-sm q-mt-md">
            <q-btn
              flat
              dense
              no-caps
              class="secondary-btn"
              style="width: 110px"
              label="Отмена"
              v-close-popup
            />
            <q-btn
              flat
              dense
              no-caps
              class="primary-btn"
              style="width: 110px"
              type="submit"
              label="Сохранить"
              :loading="saving"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';

import { useUserStore } from 'src/stores/user-store';
import { useSingleIssueStore } from 'src/stores/single-issue-store';
import { useNotificationStore } from 'src/stores/notification-store';

import { IIssueTime } from '../services/api';
import {
  formatDuration,
  formatMinutes,
  MAX_ESTIMATE_MINUTES,
  parseDuration,
} from '../utils/duration';

const EXAMPLE = 'Например: 1д 2ч 30м, 4ч, 2 (часы)';

const props = defineProps<{
  modelValue: boolean;
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  // текущая оценка в минутах, null — оценки нет
  estimate: number | null;
}>();

const emits = defineEmits<{
  'update:modelValue': [value: boolean];
  saved: [];
}>();

const singleIssueStore = useSingleIssueStore();
const { setNotificationView } = useNotificationStore();
// сколько длятся «1д» и «1н» — из настроек пользователя
const { workTime } = storeToRefs(useUserStore());

const duration = ref('');
const saving = ref(false);

// пустое поле — оценки нет; нераспознанное — undefined
const parsed = computed<number | null | undefined>(() => {
  const text = (duration.value ?? '').trim();
  if (!text) return null;
  return parseDuration(text, workTime.value) ?? undefined;
});

// под полем — введённое в часах: иначе не видно, сколько длится день
const hint = computed(() =>
  typeof parsed.value === 'number'
    ? `= ${formatMinutes(parsed.value)} (день — ${formatMinutes(workTime.value.day)})`
    : EXAMPLE,
);

const durationRule = () => {
  if (parsed.value === undefined) return EXAMPLE;
  if (parsed.value !== null && parsed.value > MAX_ESTIMATE_MINUTES)
    return `Не больше ${formatMinutes(MAX_ESTIMATE_MINUTES)}`;
  return true;
};

const onShow = () => {
  duration.value =
    props.estimate === null
      ? ''
      : formatDuration(props.estimate, workTime.value);
};

const submit = async () => {
  const minutes = parsed.value;
  if (minutes === undefined) return;

  saving.value = true;
  try {
    // ошибки показывает перехватчик axios
    const res = await singleIssueStore.updateIssueData(
      props.workspaceSlug,
      props.projectId,
      props.issueId,
      { estimate_time: minutes },
    );
    // сервер молча не применяет оценку тому, кому она не положена
    const saved = (res?.data as IIssueTime | undefined)?.estimate_time ?? null;
    if (saved !== minutes) {
      setNotificationView({
        open: true,
        type: 'error',
        customMessage:
          'Оценка не сохранена: её меняют автор задачи, исполнитель и администратор проекта',
      });
      return;
    }
    emits('saved');
    emits('update:modelValue', false);
  } catch {
    // уведомление уже показано
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped lang="scss">
.estimate-dialog {
  width: min(440px, 95vw);
  border-radius: 12px;
}
</style>
