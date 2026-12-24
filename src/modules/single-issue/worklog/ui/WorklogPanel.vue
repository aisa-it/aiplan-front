<template>
  <div>
    <div class="row items-center no-wrap">
      <div
        class="row items-center no-wrap cursor-pointer"
        @click="expanded = !expanded"
      >
        <ClockIcon class="issue-icon" :width="19" :height="19" />
        <span class="q-ml-sm">Учёт времени</span>
        <span
          v-if="!expanded && summaryLabel"
          class="worklog-total q-ml-sm"
          :class="{ 'worklog-total--overrun': isOverrun }"
        >
          {{ summaryLabel }}
        </span>
      </div>
      <q-space />
      <q-btn
        v-if="canCreate"
        no-caps
        class="btn btn-only-icon-sm q-ml-xs"
        @click="openCreate"
      >
        <AddIcon />
        <HintTooltip>Списать время</HintTooltip>
      </q-btn>
      <q-btn
        v-if="canEstimate"
        no-caps
        class="btn btn-only-icon-sm q-ml-xs"
        @click="isEstimateOpen = true"
      >
        <HourglassIcon />
        <HintTooltip>Оценить время</HintTooltip>
      </q-btn>
      <ToggleExpansionButton v-model="expanded" class="q-ml-xs" />
    </div>

    <q-slide-transition>
      <div v-show="expanded">
        <div
          class="worklog-bar q-mt-sm"
          :class="{ 'worklog-bar--overrun': isOverrun }"
        >
          <div
            v-if="!isOverrun || estimate"
            class="worklog-bar__fill"
            :style="{ width: `${fillPercent}%` }"
          />
          <div v-if="isOverrun" class="worklog-bar__overrun" />
        </div>
        <div
          class="worklog-bar__caption"
          :class="{ 'worklog-bar__caption--overrun': isOverrun }"
        >
          <div v-if="isOverrun" class="worklog-bar__line">
            <span>Оценка</span>
            <b class="worklog-bar__plan">{{ estimateLabel }}</b>
          </div>
          <div class="worklog-bar__line">
            <template v-if="spent">
              <span>Затрачено</span>
              <b>{{ spentLabel }}</b>
            </template>
            <span v-else>Время не списано</span>
          </div>
          <div v-if="isOverrun" class="worklog-bar__line">
            <span>Перерасход</span>
            <b>{{ overrunLabel }}</b>
          </div>
          <div v-else-if="estimate !== null" class="worklog-bar__line">
            <span>Осталось</span>
            <span>
              <b>{{ remainingLabel }}</b> из {{ estimateLabel }}
            </span>
          </div>
        </div>

        <div v-if="worklogs.length" class="worklog-list">
          <div v-for="w in shownWorklogs" :key="w.id" class="worklog-row">
            <AvatarImage
              btnsize="10px"
              :text="initials(w.user_detail)"
              :image="w.user_detail?.avatar_id"
              :member="w.user_detail"
            />
            <div class="col column" style="min-width: 0">
              <div class="row items-center no-wrap">
                <span class="ellipsis">{{ userName(w.user_detail) }}</span>
                <q-space />
                <span class="worklog-row__spent q-ml-sm">
                  {{ formatMinutes(w.spent_minutes) }}
                </span>
              </div>
              <div class="row items-center no-wrap">
                <span class="worklog-row__date">{{
                  dayLabel(w.work_date)
                }}</span>
                <q-space />
                <template v-if="canEditWorklog(w)">
                  <q-btn
                    flat
                    dense
                    class="worklog-row__action"
                    @click="openEdit(w)"
                  >
                    <EditIcon :width="16" :height="16" />
                    <HintTooltip>Изменить</HintTooltip>
                  </q-btn>
                  <q-btn
                    flat
                    dense
                    class="worklog-row__action"
                    @click="openDelete(w)"
                  >
                    <BinIcon :width="16" :height="16" />
                    <HintTooltip>Удалить</HintTooltip>
                  </q-btn>
                </template>
              </div>
              <div v-if="w.comment" class="worklog-row__comment">
                {{ w.comment }}
              </div>
            </div>
          </div>

          <q-btn
            v-if="worklogs.length > COLLAPSED_COUNT"
            flat
            dense
            no-caps
            size="sm"
            class="q-mt-xs"
            :label="showAll ? 'Свернуть' : `Показать все (${worklogs.length})`"
            @click="showAll = !showAll"
          />
        </div>
      </div>
    </q-slide-transition>

    <WorklogCreateDialog
      v-if="issue"
      v-model="isCreateOpen"
      :workspace-slug="workspaceSlug"
      :project-id="projectId"
      :issue-id="issue.id ?? ''"
      :issue-created-at="issue.created_at"
      :is-admin="isAdmin"
      :worklog="editedWorklog"
      @created="onChanged"
      @updated="onChanged"
    />

    <WorklogDeleteDialog
      v-model="isDeleteOpen"
      :worklog="deletedWorklog"
      :deleting="deleting"
      @delete="confirmDelete"
    />

    <EstimateDialog
      v-if="canEstimate && issue"
      v-model="isEstimateOpen"
      :workspace-slug="workspaceSlug"
      :project-id="projectId"
      :issue-id="issue.id ?? ''"
      :estimate="estimate"
      @saved="emits('refresh')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { LocalStorage } from 'quasar';
import { storeToRefs } from 'pinia';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { useRolesStore } from 'src/stores/roles-store';
import { useUserStore } from 'src/stores/user-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useSingleIssueStore } from 'src/stores/single-issue-store';

import AddIcon from 'src/components/icons/AddIcon.vue';
import BinIcon from 'src/components/icons/BinIcon.vue';
import EditIcon from 'src/components/icons/EditIcon.vue';
import AvatarImage from 'src/components/AvatarImage.vue';
import HintTooltip from 'src/components/HintTooltip.vue';
import ClockIcon from 'src/components/icons/ClockIcon.vue';
import HourglassIcon from 'src/components/icons/HourglassIcon.vue';
import ToggleExpansionButton from 'src/components/buttons/ToggleExpansionButton.vue';
import WorklogCreateDialog from './WorklogCreateDialog.vue';
import WorklogDeleteDialog from './WorklogDeleteDialog.vue';
import EstimateDialog from './EstimateDialog.vue';

import {
  deleteIssueWorklog,
  getAllIssueWorklogs,
  IIssueTime,
  IWorklog,
} from '../services/api';
import { formatDuration, formatMinutes } from '../utils/duration';

// задачу перечитывает карточка: числа времени приходят вместе с ней
const emits = defineEmits<{
  refresh: [];
}>();

const { getProjectRole, hasPermissionByIssue } = useRolesStore();
// workTime — сколько длится «1д» у смотрящего
const { user, workTime } = storeToRefs(useUserStore());
const { currentWorkspaceSlug } = storeToRefs(useWorkspaceStore());
const singleIssueStore = useSingleIssueStore();
const { issueData: issue } = storeToRefs(singleIssueStore);

const worklogs = ref<IWorklog[]>([]);
const loading = ref(false);
const isCreateOpen = ref(false);
const isEstimateOpen = ref(false);
// запись в окне списания: null — окно создаёт новую
const editedWorklog = ref<IWorklog | null>(null);
const isDeleteOpen = ref(false);
const deletedWorklog = ref<IWorklog | null>(null);
const deleting = ref(false);

// свёрнутость общая для всех задач: свернул раз — не раскрывается на каждой
const EXPANDED_KEY = 'issue-worklog-expanded';
const expanded = ref(LocalStorage.getItem<boolean>(EXPANDED_KEY) !== false);
watch(expanded, (val) => LocalStorage.set(EXPANDED_KEY, val));

// в узкой панели свойств видно последние записи, остальные — по кнопке
const COLLAPSED_COUNT = 3;
const showAll = ref(false);
const shownWorklogs = computed(() =>
  showAll.value ? worklogs.value : worklogs.value.slice(0, COLLAPSED_COUNT),
);

const workspaceSlug = computed(() => currentWorkspaceSlug.value ?? '');
const projectId = computed(() => issue.value?.project ?? '');

// Как на сервере: администратор проекта пишет за любого, исполнитель
// (участник проекта, не гость) — только за себя.
const isAdmin = computed(() => getProjectRole(projectId.value) === 15);
const canCreate = computed(() => {
  if (isAdmin.value) return true;
  const me = user.value?.id;
  const isAssignee =
    !!me &&
    (issue.value?.assignee_details?.some((a) => a.id === me) ||
      issue.value?.assignees?.includes(me));
  return getProjectRole(projectId.value) >= 10 && !!isAssignee;
});

// Как на сервере: запись правит и удаляет тот, за кого она записана (участник
// проекта, не гость; исполнителем быть не нужно), и администратор проекта.
const canEditWorklog = (w: IWorklog) =>
  isAdmin.value ||
  (!!user.value?.id &&
    w.user_id === user.value.id &&
    getProjectRole(projectId.value) >= 10);

const openCreate = () => {
  editedWorklog.value = null;
  isCreateOpen.value = true;
};
const openEdit = (w: IWorklog) => {
  editedWorklog.value = w;
  isCreateOpen.value = true;
};
const openDelete = (w: IWorklog) => {
  deletedWorklog.value = w;
  isDeleteOpen.value = true;
};

// Как на сервере: оценку ставят автор задачи, её исполнитель и администратор
// проекта. Отдельного действия у оценки нет, поэтому право берётся по ролям.
const canEstimate = computed(
  () =>
    !!issue.value &&
    hasPermissionByIssue(issue.value, 'change-issue-secondary'),
);

// Числа времени считает сервер и отдаёт вместе с задачей, минуты.
const issueTime = computed(() => (issue.value ?? {}) as IIssueTime);
const estimate = computed(() => issueTime.value.estimate_time ?? null);
const spent = computed(() => issueTime.value.worklog_sum ?? 0);
const remaining = computed(() => issueTime.value.remaining_time ?? null);
// отрицательный остаток — перерасход
const isOverrun = computed(
  () => remaining.value !== null && remaining.value < 0,
);

const spentLabel = computed(() => formatDuration(spent.value, workTime.value));
const estimateLabel = computed(() =>
  formatDuration(estimate.value ?? 0, workTime.value),
);
const remainingLabel = computed(() =>
  formatDuration(remaining.value ?? 0, workTime.value),
);
const overrunLabel = computed(() =>
  formatDuration(-(remaining.value ?? 0), workTime.value),
);

// в свёрнутой панели: «затрачено / оценка», без оценки — только затрачено
const summaryLabel = computed(() => {
  if (estimate.value !== null)
    return `${spentLabel.value} / ${estimateLabel.value}`;
  return spent.value ? spentLabel.value : '';
});

// Ширина синей части. Без оценки сравнивать не с чем: полоска полная, если
// время списано. При перерасходе вся полоска — затраченное время: синяя часть —
// доля оценки в нём, остаток справа занимает оранжевая часть.
const fillPercent = computed(() => {
  if (estimate.value === null) return spent.value ? 100 : 0;
  if (isOverrun.value)
    return spent.value ? (estimate.value / spent.value) * 100 : 0;
  return estimate.value ? (spent.value / estimate.value) * 100 : 0;
});

const userName = (u?: DtoUserLight | null) =>
  [u?.last_name, u?.first_name].filter(Boolean).join(' ') || u?.email || '';
const initials = (u?: DtoUserLight | null) =>
  [u?.last_name?.[0], u?.first_name?.[0]].filter(Boolean).join(' ');

// день работы — дата без времени: через Date он сдвинулся бы часовым поясом
const dayLabel = (day: string) =>
  day.slice(0, 10).split('-').reverse().join('.');

const load = async () => {
  const issueId = issue.value?.id;
  if (!workspaceSlug.value || !projectId.value || !issueId) return;
  loading.value = true;
  try {
    const list = await getAllIssueWorklogs(
      workspaceSlug.value,
      projectId.value,
      issueId,
    );
    // ответ мог прийти уже для другой задачи
    if (issue.value?.id === issueId) worklogs.value = list;
  } catch {
    worklogs.value = [];
  } finally {
    loading.value = false;
  }
};

// запись создана, изменена или удалена: список — заново, числа — с задачей,
// событие — во вкладке «Журнал работ»
const onChanged = () => {
  load();
  emits('refresh');
  singleIssueStore.reloadIssueWorklogJournal(projectId.value);
};

const confirmDelete = async () => {
  const w = deletedWorklog.value;
  const issueId = issue.value?.id;
  if (!w || !issueId) return;
  deleting.value = true;
  try {
    // ошибки показывает перехватчик axios
    await deleteIssueWorklog(
      workspaceSlug.value,
      projectId.value,
      issueId,
      w.id,
    );
    isDeleteOpen.value = false;
    onChanged();
  } catch {
    // уведомление уже показано
  } finally {
    deleting.value = false;
  }
};

watch(
  () => issue.value?.id,
  () => {
    worklogs.value = [];
    showAll.value = false;
    load();
  },
  { immediate: true },
);

// Сумма задачи разошлась с загруженным списком — время списал кто-то ещё.
// Стоит после слежения за задачей: при её смене список уже грузится.
watch(spent, (val) => {
  const loaded = worklogs.value.reduce((sum, w) => sum + w.spent_minutes, 0);
  if (!loading.value && val !== loaded) load();
});
</script>

<style scoped lang="scss">
// меньше этого часть полоски не сжимается
$worklog-bar-min-part: 4px;

.worklog-total {
  font-weight: 600;
  color: $color_accent;

  &--overrun {
    color: $orange;
  }
}

.worklog-bar {
  display: flex;
  height: 6px;
  border-radius: 3px;
  background: $color_accent_light;
  overflow: hidden;

  &__fill {
    height: 100%;
    border-radius: 3px;
    background: $color_accent;
  }

  // подписи друг под другом: название слева, значение справа — как время в
  // строках записей ниже
  &__line {
    display: flex;
    justify-content: space-between;
    column-gap: 8px;
    line-height: 1.5;
  }

  // перерасход — не ошибка, поэтому оранжевый, а не красный
  &__overrun {
    flex: 1 0 $worklog-bar-min-part;
    height: 100%;
    background: $orange;
  }

  &__caption {
    margin-top: 6px;
    font-size: 13px;
    color: $grey-6;

    b {
      color: $color_accent;
    }

    &--overrun b {
      color: $orange;
    }

    // оценка подписана цветом своей части полоски
    &--overrun b.worklog-bar__plan {
      color: $color_accent;
    }
  }

  // При перерасходе синяя часть — оценка, оранжевая справа — перерасход.
  // Малая часть не пропадает: точные числа стоят в подписях.
  &--overrun &__fill {
    flex: 0 1 auto;
    min-width: $worklog-bar-min-part;
    border-radius: 0;
  }
}

.worklog-list {
  margin-top: 8px;
}

.worklog-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 4px 0;

  &__date {
    font-size: 11px;
    color: $grey-6;
  }

  &__spent {
    font-weight: 600;
    white-space: nowrap;
  }

  // Кнопка крупнее значка, чтобы попадать пальцем; отрицательные поля не дают
  // строке вырасти, а значку — уйти от правого края панели.
  &__action {
    min-width: 28px;
    min-height: 28px;
    margin: -4px 0 -4px 4px;
    padding: 0;
    opacity: 0.6;

    &:last-child {
      margin-right: -6px;
    }

    &:hover {
      opacity: 1;
    }
  }

  &__comment {
    font-size: 12px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}
</style>
