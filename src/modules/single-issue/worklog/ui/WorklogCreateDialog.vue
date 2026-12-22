<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
    @show="onShow"
  >
    <q-card class="worklog-dialog">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">Списать время</div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <q-form ref="form" class="column q-gutter-y-sm" @submit="submit">
          <q-select
            v-if="isAdmin"
            v-model="worker"
            dense
            use-input
            input-debounce="400"
            class="base-selector"
            label="Кто работал"
            :options="memberOptions"
            :option-label="userLabel"
            option-value="id"
            :loading="membersLoading"
            @filter="onMembersFilter"
          >
            <template #no-option>
              <q-item>
                <q-item-section class="text-grey">
                  Никого не найдено
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <q-input
            v-model="workDate"
            dense
            class="base-input"
            label="Дата работы"
            mask="##.##.####"
            :rules="[(val) => !!toIsoDate(val) || 'Укажите дату']"
            lazy-rules
          >
            <template #append>
              <q-icon name="event" class="cursor-pointer">
                <q-popup-proxy
                  cover
                  transition-show="scale"
                  transition-hide="scale"
                >
                  <q-date
                    v-model="workDate"
                    mask="DD.MM.YYYY"
                    :locale="LOCALE_DATE"
                    :options="dateOptions"
                  >
                    <div class="row justify-end">
                      <q-btn
                        v-close-popup
                        flat
                        no-caps
                        class="primary-btn"
                        label="Готово"
                      />
                    </div>
                  </q-date>
                </q-popup-proxy>
              </q-icon>
            </template>
          </q-input>

          <q-input
            v-model="duration"
            dense
            autofocus
            class="base-input"
            label="Затрачено"
            hint="Например: 1ч 30м, 45м, 2 (часы)"
            :rules="[durationRule]"
            lazy-rules
          />

          <q-input
            v-model="comment"
            dense
            autogrow
            type="textarea"
            class="base-input"
            label="Что сделано"
            :maxlength="COMMENT_MAX_LENGTH"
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
              label="Списать"
              :loading="saving"
            />
          </div>
        </q-form>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { date } from 'quasar';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { useUserStore } from 'src/stores/user-store';
import { useProjectStore } from 'src/stores/project-store';
import { LOCALE_DATE } from 'src/constants/locale';

import { createIssueWorklog, IWorklog } from '../services/api';
import {
  formatMinutes,
  MAX_WORKLOG_MINUTES,
  parseDuration,
} from '../utils/duration';

const COMMENT_MAX_LENGTH = 2000;

const props = defineProps<{
  modelValue: boolean;
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  // момент создания задачи: раньше этого дня работу не записать
  issueCreatedAt?: string;
  // администратор проекта может записывать за любого участника
  isAdmin: boolean;
}>();

const emits = defineEmits<{
  'update:modelValue': [value: boolean];
  created: [worklog: IWorklog];
}>();

const userStore = useUserStore();
const projectStore = useProjectStore();

const worker = ref<DtoUserLight | null>(null);
const workDate = ref('');
const duration = ref('');
const comment = ref('');
const saving = ref(false);

const memberOptions = ref<DtoUserLight[]>([]);
const membersLoading = ref(false);

const userLabel = (u?: DtoUserLight | null) =>
  [u?.last_name, u?.first_name].filter(Boolean).join(' ') || u?.email || '';

// «DD.MM.YYYY» → «YYYY-MM-DD»; неполная или несуществующая дата — ''
const toIsoDate = (val: string): string => {
  const parsed = date.extractDate(val, 'DD.MM.YYYY');
  if (val.length !== 10 || date.formatDate(parsed, 'DD.MM.YYYY') !== val)
    return '';
  return date.formatDate(parsed, 'YYYY-MM-DD');
};

// q-date отдаёт день как «YYYY/MM/DD»
const minDate = () =>
  props.issueCreatedAt
    ? date.formatDate(props.issueCreatedAt, 'YYYY/MM/DD')
    : '';
const dateOptions = (day: string) => day >= minDate();

const durationRule = (val: string) => {
  const minutes = parseDuration(val ?? '');
  if (minutes === null) return 'Например: 1ч 30м';
  if (minutes < 1) return 'Не меньше минуты';
  if (minutes > MAX_WORKLOG_MINUTES)
    return `Не больше ${formatMinutes(MAX_WORKLOG_MINUTES)}`;
  return true;
};

const onShow = () => {
  worker.value = userStore.user ?? null;
  workDate.value = date.formatDate(Date.now(), 'DD.MM.YYYY');
  duration.value = '';
  comment.value = '';
};

const onMembersFilter = (query: string, update: (fn: () => void) => void) => {
  membersLoading.value = true;
  // запрос с параметрами не перезаписывает список участников в сторе
  projectStore
    .getProjectMembers(props.workspaceSlug, props.projectId, {
      offset: 0,
      limit: 20,
      search_query: query || undefined,
    })
    .then((res) => {
      const users = (res?.result ?? [])
        .map((m) => m.member)
        .filter((u): u is DtoUserLight => !!u?.id);
      update(() => (memberOptions.value = users));
    })
    .catch(() => update(() => (memberOptions.value = [])))
    .finally(() => (membersLoading.value = false));
};

const submit = async () => {
  const minutes = parseDuration(duration.value);
  const workDay = toIsoDate(workDate.value);
  if (!minutes || !workDay) return;

  const isOther = worker.value?.id && worker.value.id !== userStore.user?.id;
  saving.value = true;
  try {
    // ошибки (дата раньше задачи, нет прав) показывает перехватчик axios
    const worklog = await createIssueWorklog(
      props.workspaceSlug,
      props.projectId,
      props.issueId,
      {
        user_id: isOther ? worker.value?.id : null,
        work_date: workDay,
        spent_minutes: minutes,
        comment: comment.value.trim(),
      },
    );
    emits('created', worklog);
    emits('update:modelValue', false);
  } catch {
    // уведомление уже показано
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped lang="scss">
.worklog-dialog {
  width: min(440px, 95vw);
  border-radius: 12px;
}
</style>
