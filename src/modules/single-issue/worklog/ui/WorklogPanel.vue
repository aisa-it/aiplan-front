<template>
  <div>
    <div class="row items-center no-wrap">
      <div
        class="row items-center no-wrap cursor-pointer"
        @click="expanded = !expanded"
      >
        <ClockIcon class="issue-icon" :width="19" :height="19" />
        <span class="q-ml-sm">Учёт времени</span>
        <span v-if="!expanded && totalMinutes" class="worklog-total q-ml-sm">
          {{ totalLabel }}
        </span>
      </div>
      <q-space />
      <q-btn
        v-if="canCreate"
        no-caps
        class="btn btn-only-icon-sm q-ml-xs"
        @click="isCreateOpen = true"
      >
        <AddIcon />
        <HintTooltip>Списать время</HintTooltip>
      </q-btn>
      <ToggleExpansionButton v-model="expanded" class="q-ml-xs" />
    </div>

    <q-slide-transition>
      <div v-show="expanded">
        <div class="worklog-bar q-mt-sm">
          <div
            v-if="totalMinutes"
            class="worklog-bar__fill"
            style="width: 100%"
          />
        </div>
        <div class="worklog-bar__caption">
          <template v-if="totalMinutes">
            Затрачено <b>{{ totalLabel }}</b>
          </template>
          <template v-else-if="!loading">Время не списано</template>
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
              <span class="worklog-row__date">{{ dayLabel(w.work_date) }}</span>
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
      v-if="canCreate && issue"
      v-model="isCreateOpen"
      :workspace-slug="workspaceSlug"
      :project-id="projectId"
      :issue-id="issue.id ?? ''"
      :issue-created-at="issue.created_at"
      :is-admin="isAdmin"
      @created="onCreated"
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
import AvatarImage from 'src/components/AvatarImage.vue';
import HintTooltip from 'src/components/HintTooltip.vue';
import ClockIcon from 'src/components/icons/ClockIcon.vue';
import ToggleExpansionButton from 'src/components/buttons/ToggleExpansionButton.vue';
import WorklogCreateDialog from './WorklogCreateDialog.vue';

import { getAllIssueWorklogs, IWorklog } from '../services/api';
import { formatMinutes } from '../utils/duration';

const { getProjectRole } = useRolesStore();
const { user } = storeToRefs(useUserStore());
const { currentWorkspaceSlug } = storeToRefs(useWorkspaceStore());
const { issueData: issue } = storeToRefs(useSingleIssueStore());

const worklogs = ref<IWorklog[]>([]);
const loading = ref(false);
const isCreateOpen = ref(false);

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

const totalMinutes = computed(() =>
  worklogs.value.reduce((sum, w) => sum + w.spent_minutes, 0),
);
const totalLabel = computed(() => formatMinutes(totalMinutes.value));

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

const onCreated = () => load();

watch(
  () => issue.value?.id,
  () => {
    worklogs.value = [];
    showAll.value = false;
    load();
  },
  { immediate: true },
);
</script>

<style scoped lang="scss">
.worklog-total {
  font-weight: 600;
  color: $color_accent;
}

.worklog-bar {
  height: 6px;
  border-radius: 3px;
  background: $color_accent_light;
  overflow: hidden;

  &__fill {
    height: 100%;
    border-radius: 3px;
    background: $color_accent;
  }

  &__caption {
    margin-top: 4px;
    font-size: 12px;
    color: $grey-6;

    b {
      color: $color_accent;
    }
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

  &__comment {
    font-size: 12px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}
</style>
