<template>
  <q-form class="column q-gutter-y-sm" @submit="submit">
    <q-select
      v-if="isAdmin || worklog"
      v-model="worker"
      dense
      :disable="!!worklog"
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
          <q-item-section class="text-grey"> Никого не найдено </q-item-section>
        </q-item>
      </template>
    </q-select>

    <q-input
      ref="workDateRef"
      v-model="workDate"
      dense
      class="base-input"
      label="Дата работы"
      mask="##.##.####"
      :rules="[(val) => !!toIsoDate(val) || 'Укажите дату']"
      lazy-rules="ondemand"
    >
      <template #append>
        <q-icon name="event" class="cursor-pointer">
          <q-popup-proxy cover transition-show="scale" transition-hide="scale">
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
      ref="durationRef"
      v-model="duration"
      dense
      autofocus
      class="base-input"
      label="Затрачено"
      hint="Например: 1ч 30м, 45м, 2 (часы)"
      :rules="[durationRule]"
      lazy-rules="ondemand"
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
        :disable="saving"
        v-close-popup
      />
      <slot name="actions" />
      <q-btn
        flat
        dense
        no-caps
        class="primary-btn"
        style="width: 110px"
        type="submit"
        :label="worklog ? 'Сохранить' : 'Списать'"
        :loading="saving"
      />
    </div>
  </q-form>
</template>

<script setup lang="ts">
// Поля записи работ: общие для списания в карточке задачи, правки записи и
// списания при закрытии задачи. Живёт внутри q-dialog и создаётся при каждом
// его открытии, поэтому начальные значения берутся сразу.
import { ref, watch } from 'vue';
import { date, QInput } from 'quasar';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { useUserStore } from 'src/stores/user-store';
import { useProjectStore } from 'src/stores/project-store';
import { LOCALE_DATE } from 'src/constants/locale';

import { IWorklog, IWorklogCreate } from '../services/api';
import {
  formatMinutes,
  MAX_WORKLOG_MINUTES,
  parseDuration,
} from '../utils/duration';

const COMMENT_MAX_LENGTH = 2000;

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  // момент создания задачи: раньше этого дня работу не записать
  issueCreatedAt?: string;
  // администратор проекта может записывать за любого участника
  isAdmin: boolean;
  // запись, которую правят; без неё форма заполняет новую
  worklog?: IWorklog | null;
  saving: boolean;
}>();

const emits = defineEmits<{
  submit: [values: IWorklogCreate];
}>();

const userStore = useUserStore();
const projectStore = useProjectStore();

// «YYYY-MM-DD» → «DD.MM.YYYY»: день работы — дата без времени и пояса
const fromIsoDate = (day: string) =>
  day.slice(0, 10).split('-').reverse().join('.');

// работник в записи не меняется: при правке показан, но заблокирован
const worker = ref<DtoUserLight | null>(
  (props.worklog ? props.worklog.user_detail : userStore.user) ?? null,
);
const workDate = ref(
  props.worklog
    ? fromIsoDate(props.worklog.work_date)
    : date.formatDate(Date.now(), 'DD.MM.YYYY'),
);
const duration = ref(
  props.worklog ? formatMinutes(props.worklog.spent_minutes) : '',
);
const comment = ref(props.worklog?.comment ?? '');

// Поля проверяются только при отправке: при потере фокуса «Затрачено» краснело
// бы от «Без списания», пока окно закрывается. Ошибка уходит, как только
// значение начали исправлять.
const workDateRef = ref<QInput>();
const durationRef = ref<QInput>();
watch(workDate, () => workDateRef.value?.resetValidation());
watch(duration, () => durationRef.value?.resetValidation());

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
  const minutes = parseDuration(val ?? '', userStore.workTime);
  if (minutes === null) return 'Например: 1ч 30м';
  if (minutes < 1) return 'Не меньше минуты';
  if (minutes > MAX_WORKLOG_MINUTES)
    return `Не больше ${formatMinutes(MAX_WORKLOG_MINUTES)}`;
  return true;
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

const submit = () => {
  const minutes = parseDuration(duration.value, userStore.workTime);
  const workDay = toIsoDate(workDate.value);
  if (!minutes || !workDay) return;

  const isOther = worker.value?.id && worker.value.id !== userStore.user?.id;
  emits('submit', {
    user_id: isOther ? worker.value?.id : null,
    work_date: workDay,
    spent_minutes: minutes,
    comment: comment.value.trim(),
  });
};
</script>

<style scoped lang="scss">
// base-input задаёт полю фиксированную высоту, а комментарий растёт по тексту:
// без этого вторая строка вылезает за рамку поля
:deep(.q-textarea.base-input .q-field__control) {
  height: auto;
}
</style>
