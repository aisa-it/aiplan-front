<template>
  <div class="col q-pb-sm q-px-sm">
    <SingleIssueButtons
      :preview="preview"
      @refresh="(v) => emits('refresh', v)"
    />
    <q-separator class="issue-panel__separator" />

    <template v-if="issueData">
      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('state')"
      >
        <div class="col q-mb-sm">
          <div class="row items-center">
            <CheckStatusIcon class="issue-icon" /><span class="q-ml-sm">
              Статус
            </span>
          </div>
        </div>
        <div class="col flex rounded-borders">
          <SelectStatus
            class="issue-selector full-w"
            :issue="issueData"
            :status="issueData.state_detail"
            :items="items"
            :loading="isLoading"
            :error="statesError"
            :isDisabled="
              !hasPermissionByIssue(issueData, 'change-issue-status')
            "
            @popup-show="loadItems(issueData.project, issueData.id)"
            @update:status="onUpdateStatus"
          />
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('author')"
      >
        <div class="col">
          <div class="row items-center">
            <UserIcon class="issue-icon" /><span class="q-ml-sm"> Автор </span>
          </div>
        </div>
        <div
          class="col flex rounded-borders issue-panel__autor-label items-center no-wrap"
        >
          <AvatarImage
            :rounded="true"
            btnsize="10px"
            class="issue-panel-avatar"
            :tooltip="aiplan.UserName(issueData.author_detail).join(' ')"
            :text="
              [
                aiplan
                  .UserName(issueData.author_detail)[0]
                  ?.at(0)
                  .toUpperCase(),
                aiplan
                  .UserName(issueData.author_detail)[1]
                  ?.at(0)
                  .toUpperCase(),
              ].join(' ')
            "
            :image="issueData.author_detail.avatar_id"
            :member="issueData.author_detail"
            @click="navigateToActivityPage(issueData.author_detail.id)"
          />
          <div class="q-ml-sm wrapped-string">
            {{ aiplan.UserName(issueData.author_detail).join(' ') }}
          </div>
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('assignees')"
      >
        <div class="col">
          <div class="row items-center">
            <UsersIcon class="issue-icon" />
            <span class="q-ml-sm"> Исполнители </span>
          </div>
        </div>
        <div
          class="col flex rounded-borders issue-panel__assignees issue-panel__q-select-wrapper"
        >
          <SelectAssignee
            class="issue-selector"
            :projectid="issueData.project"
            :issueid="issueData.id"
            :assigness="assignees"
            :isDisabled="!hasPermissionByIssue(issueData, 'change-issue-basic')"
            :current-member="user"
            debounced
            off-success-notification
            @refresh="handleRefresh"
          ></SelectAssignee>
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('watchers')"
      >
        <div class="col">
          <div class="row items-center">
            <ObserveIcon class="issue-icon" />
            <span class="q-ml-sm"> Наблюдатели </span>
          </div>
        </div>
        <div class="col flex rounded-borders issue-panel__q-select-wrapper">
          <SelectWatchers
            class="issue-selector"
            :projectid="issueData.project"
            :issueid="issueData.id"
            :watchers="watchers"
            :current-member="user"
            :isDisabled="!hasPermissionByIssue(issueData, 'change-issue-basic')"
            debounced
            off-success-notification
            @refresh="handleRefresh"
          ></SelectWatchers>
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('priority')"
      >
        <div class="col">
          <div class="row items-center">
            <PriorityIcon class="issue-icon" />
            <span class="q-ml-sm"> Приоритет </span>
          </div>
        </div>
        <div class="col flex rounded-borders">
          <SelectPriority
            label="Приоритет"
            class="issue-selector"
            :workspace-slug="issueData.workspace_detail.slug"
            :projectid="issueData.project"
            editIssue
            off-success-notification
            :issueid="issueData.id"
            :priority="issueData.priority"
            :issue="issueData"
            :is-disabled="
              !hasPermissionByIssue(issueData, 'change-issue-primary')
            "
            @update:priority="(val) => (issueData.priority = val)"
            @refresh="handleRefresh"
          >
          </SelectPriority>
        </div>
      </div>

      <q-separator class="q-mt-md issue-panel__separator" />

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('created_at')"
      >
        <div class="col">
          <div class="row items-center">
            <CreateDateIcon :height="19" class="issue-icon" />
            <span class="q-ml-sm">Дата создания </span>
          </div>
        </div>
        <div class="col pseudo-btn">
          {{ formatDateTime(issueData.created_at) }}
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('target_date')"
      >
        <div class="col">
          <div class="row items-center">
            <ExecuteDateIcon :height="19" class="issue-icon" />
            <span class="q-mx-sm">Срок исполнения </span>
            <div v-if="isSubIssueTargetOverTime" class="row items-center">
              <AlertIcon
                width="19"
                height="19"
                :color="'rgb(236, 177, 104)'"
                class="issue-icon"
              />

              <HintTooltip>
                Срок исполнения родительской задачи меньше текущего срока
              </HintTooltip>
            </div>
          </div>
        </div>
        <div class="col flex rounded-borders">
          <SelectDate
            class="full-w"
            off-success-notification
            :workspace-id="issueData.workspace_detail.slug"
            :project-id="issueData.project"
            :issue-id="issueData.id"
            :date="issueData.target_date"
            :issue="issueData"
            :is-disabled="
              !hasPermissionByIssue(issueData, 'change-issue-primary')
            "
            @refresh="handleRefresh"
          />
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('start_date')"
      >
        <div class="col">
          <div class="row items-center">
            <StartDateIcon :height="19" class="issue-icon" />
            <span class="q-ml-sm">Дата начала </span>
          </div>
        </div>
        <div class="col pseudo-btn">
          {{ getDate(issueData.start_date) }}
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('completed_at')"
      >
        <div class="col">
          <div class="row items-center">
            <EndDateIcon :height="19" class="issue-icon" />
            <span class="q-ml-sm">Дата завершения</span>
          </div>
        </div>
        <div class="col pseudo-btn column">
          {{ getDate(issueData.completed_at) }}
          <div
            v-if="issueData.target_date && issueData.completed_at"
            :class="[
              'text-center',
              getCompareDate < 0 ? 'text-negative' : 'text-positive',
            ]"
          >
            ({{ getCompareText() }})
          </div>
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('sub_issues_count')"
      >
        <div class="col">
          <div class="row items-center">
            <ParentIcon class="issue-icon" />
            <span class="q-ml-sm"> Родитель </span>
          </div>
        </div>
        <div class="col flex rounded-borders no-wrap">
          <SelectParentIssue
            class="full-w"
            off-success-notification
            :projectid="issueData.project"
            :issueid="issueData.id"
            :issue="issueData.parent_detail"
            :project="issueData.project_detail ?? project"
            :isDisabled="
              hasPermissionByIssue(issueData, 'change-issue-relations')
            "
            @refresh="handleRefresh"
          ></SelectParentIssue>
          <q-btn
            v-if="
              issueData.parent_detail &&
              hasPermissionByIssue(issueData, 'change-issue-relations')
            "
            class="btn-only-icon-sm q-ml-xs"
            style="padding: 0 3px"
            @click="handleRemoveParentIssue"
            ><CloseIcon
          /></q-btn>
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('blocker_issues')"
      >
        <div class="col">
          <div class="row items-center">
            <AlertIcon :color="'rgb(236, 177, 104)'" class="issue-icon" />
            <span class="q-ml-sm"> Блокирует </span>
          </div>
        </div>
        <div class="col flex rounded-borders column">
          <SelectBlockIssues
            off-success-notification
            :workspace-id="issueData.workspace"
            :projectid="issueData.project"
            :issueid="issueData.id"
            :issues="issueData.blocker_issues"
            :target="user.theme?.open_in_new ? '_blank' : '_self'"
            :isDisabled="
              hasPermissionByIssue(issueData, 'change-issue-relations')
            "
            @refresh="handleRefresh"
          />
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('blocked_issues')"
      >
        <div class="col">
          <div class="row items-center">
            <AlertIcon :color="'rgb(230, 111, 96)'" class="issue-icon" />
            <span class="q-ml-sm"> Заблокирована </span>
          </div>
        </div>
        <div class="col flex rounded-borders column">
          <SelectBlockedIssues
            off-success-notification
            :workspace-id="issueData.workspace"
            :projectid="issueData.project"
            :issueid="issueData.id"
            :issues="issueData.blocked_issues"
            :target="user.theme?.open_in_new ? '_blank' : '_self'"
            :isDisabled="
              hasPermissionByIssue(issueData, 'change-issue-relations')
            "
            @refresh="handleRefresh"
          />
        </div>
      </div>

      <div
        class="row q-pt-md centered-horisontally"
        v-if="!hideSettings.includes('sprint')"
      >
        <div class="col">
          <div class="row items-center">
            <SprintIcon :is-dark="$q.dark.isActive" />
            <span class="q-ml-sm"> Спринт </span>
          </div>
        </div>
        <div class="col flex rounded-borders column">
          <SelectSprints
            off-success-notification
            :projectid="issueData.project"
            class="issue-selector"
            :issue="issueData"
            :label="'Спринт'"
            :currentSprints="issueData.sprints"
            :isDisabled="
              !hasPermissionByWorkspace(workspaceInfo, 'change-sprint')
            "
            @refresh="handleRefresh"
          />
        </div>
      </div>

      <template v-if="isTimeTrackingEnabled">
        <q-separator class="q-mt-md issue-panel__separator" />

        <WorklogPanel class="q-pt-md" @refresh="handleRefresh" />
      </template>

      <q-separator class="q-mt-md issue-panel__separator" />

      <SelectLinks
        v-if="!hideSettings.includes('link_count')"
        class="q-pt-md"
        :projectid="issueData.project"
        :issueid="issueData.id"
        :links="issueData.issue_link"
        :project="issueData.project_detail"
        :isDisabled="!hasPermissionByIssue(issueData, 'change-issue-secondary')"
        @add="handleLinkAdd"
        @delete="handleLinkDelete"
        @edit="handleLinkEdit"
      >
      </SelectLinks>

      <IssueCustomProperties
        off-success-notification
        class="q-pt-md"
        :project-id="issueData.project"
        :issue-id="issueData.id"
        :disabled="!canEditProperties"
        @updated="handleRefresh"
      />
    </template>
    <template v-else>
      <div class="q-pt-md">
        <q-skeleton type="rect" height="32px" class="q-mb-md" />
        <div
          v-for="n in 6"
          :key="n"
          class="row q-pt-sm centered-horisontally items-center"
        >
          <div class="col">
            <q-skeleton type="text" width="70%" />
          </div>
          <div class="col">
            <q-skeleton type="rect" height="32px" />
          </div>
        </div>
        <q-separator class="q-mt-md issue-panel__separator" />
        <div
          v-for="n in 4"
          :key="'bottom-' + n"
          class="row q-pt-sm centered-horisontally items-center"
        >
          <div class="col">
            <q-skeleton type="text" width="70%" />
          </div>
          <div class="col">
            <q-skeleton type="rect" height="32px" />
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
<script setup lang="ts">
// core
import { onMounted, onBeforeUnmount, ref, computed } from 'vue';
import { storeToRefs } from 'pinia';

// stores
import { useUserStore } from 'src/stores/user-store';
import { useRolesStore } from 'src/stores/roles-store';
import { useProjectStore } from 'src/stores/project-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useSingleIssueStore } from 'src/stores/single-issue-store';

// utils
import aiplan from 'src/utils/aiplan';
import { formatDateTime, msToRussianTime } from 'src/utils/time';

// composables
import { useUserActivityNavigation } from 'src/composables/useUserActivityNavigation';
import { useStatusSelect } from 'src/composables/useStatusSelect';

// components - core
import AvatarImage from 'src/components/AvatarImage.vue';
import SingleIssueButtons from 'src/components/issue-panels/SingleIssueButtons.vue';
import IssueCustomProperties from 'src/modules/single-issue/custom-properties/ui/IssueCustomProperties.vue';
import WorklogPanel from 'src/modules/single-issue/worklog/ui/WorklogPanel.vue';

// components - selectors
import SelectDate from 'src/components/SelectDate.vue';
import SelectLinks from 'src/components/SelectLinks.vue';
import SelectStatus from 'src/components/SelectStatus.vue';
import SelectAssignee from 'components/selects/SelectAssignee.vue';
import SelectWatchers from 'components/selects/SelectWatchers.vue';
import SelectPriority from 'src/components/SelectPriority.vue';
import SelectParentIssue from 'src/components/SelectParentIssue.vue';
import SelectBlockIssues from 'src/components/SelectBlockIssues.vue';
import SelectBlockedIssues from '../SelectBlockedIssues.vue';
import SelectSprints from 'src/components/SelectSprints.vue';

// components - icons
import UserIcon from 'src/components/icons/UserIcon.vue';
import AlertIcon from 'src/components/icons/AlertIcon.vue';
import UsersIcon from 'src/components/icons/UsersIcon.vue';
import CloseIcon from 'src/components/icons/CloseIcon.vue';
import ParentIcon from 'src/components/icons/ParentIcon.vue';
import ObserveIcon from 'src/components/icons/ObserveIcon.vue';
import PriorityIcon from 'src/components/icons/PriorityIcon.vue';
import CheckStatusIcon from 'src/components/icons/CheckStatusIcon.vue';
import CreateDateIcon from 'src/components/icons/CreateDateIcon.vue';
import ExecuteDateIcon from 'src/components/icons/ExecuteDateIcon.vue';
import StartDateIcon from 'src/components/icons/StartDateIcon.vue';
import EndDateIcon from 'src/components/icons/EndDateIcon.vue';
import SprintIcon from '../icons/SprintIcon.vue';

import { setIntervalFunction } from 'src/utils/helpers';
import {
  DtoIssue,
  DtoIssueLinkLight,
  DtoStateLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

// stores
const userStore = useUserStore();
const projectStore = useProjectStore();
const { hasPermissionByIssue, hasPermissionByWorkspace, getProjectRole } =
  useRolesStore();
const workspaceStore = useWorkspaceStore();
const singleIssueStore = useSingleIssueStore();
const {
  items,
  isLoading,
  error: statesError,
  loadItems,
  updateStatus,
} = useStatusSelect(true);

// store to refs
const { user } = storeToRefs(userStore);
const { currentProjectID, project } = storeToRefs(projectStore);
const { currentIssueID, issueData } = storeToRefs(singleIssueStore);
const { currentWorkspaceSlug, workspaceInfo } = storeToRefs(workspaceStore);

// Учёт времени — настройка проекта самой задачи, а не открытого в интерфейсе
const isTimeTrackingEnabled = computed(
  () =>
    (issueData.value?.project_detail ?? project.value)
      ?.time_tracking_enabled === true,
);

// Дополнительные параметры: админ, автор, исполнитель, либо участник (не гость) при
// включённой настройке проекта member_properties_allowed — зеркало бэка (hasIssuePermissions)
const canEditProperties = computed(
  () =>
    hasPermissionByIssue(issueData.value, 'change-issue-secondary') ||
    (issueData.value?.project_detail?.member_properties_allowed === true &&
      getProjectRole(issueData.value?.project ?? '') >= 10),
);

const props = defineProps<{
  preview?: boolean;
}>();

const emits = defineEmits<{
  refresh: [isFullRefresh?: boolean];
}>();

const parentIssueData = ref<DtoIssue>();

const { navigateToActivityPage } = useUserActivityNavigation();

const hideSettings = computed(() => {
  return project.value?.hide_fields ?? [];
});

const isSubIssueTargetOverTime = computed(
  () =>
    parentIssueData.value?.target_date &&
    issueData.value.target_date > parentIssueData.value?.target_date,
);

//refs
const refreshCycle = ref();

// functions
const onUpdateStatus = async (state: DtoStateLight) => {
  if (state.id === issueData.value.state_detail?.id) return;

  if (!(await updateStatus(issueData.value, state))) return;
  issueData.value.state_detail = state;
  handleRefresh();
  // при закрытии задачи вместе со статусом могли списать время
  if (isTimeTrackingEnabled.value)
    singleIssueStore.reloadIssueWorklogJournal(issueData.value.project);
};

const handleRefresh = async () => {
  await refresh();
  await updateParentIssueData();
  emits('refresh');
};

const refresh = async () => {
  if (!currentIssueID.value) return;
  await singleIssueStore
    .getIssueDataById(
      currentWorkspaceSlug.value,
      issueData.value.project ?? currentProjectID.value,
      currentIssueID.value,
    )
    .then((res) => {
      issueData.value.draft = res.data.draft;
      issueData.value.state_detail = res.data.state_detail;
      issueData.value.assignee_details = res.data.assignee_details;
      issueData.value.watcher_details = res.data.watcher_details;
      issueData.value.priority = res.data.priority;
      issueData.value.target_date = res.data.target_date;
      issueData.value.parent_detail = res.data.parent_detail;
      issueData.value.blocker_issues = res.data.blocker_issues;
      issueData.value.blocked_issues = res.data.blocked_issues;
      issueData.value.issue_link = res.data.issue_link;
      issueData.value.start_date = res.data.start_date;
      issueData.value.completed_at = res.data.completed_at;
      issueData.value.sprints = res.data.sprints;
      // числа времени: в типах клиента aiplan-api-ts их ещё нет
      Object.assign(issueData.value, {
        estimate_time: res.data.estimate_time,
        worklog_sum: res.data.worklog_sum,
        remaining_time: res.data.remaining_time,
      });
    });
};

const handleRemoveParentIssue = async () => {
  await singleIssueStore
    .updateIssueData(
      currentWorkspaceSlug.value,
      issueData.value.project ?? currentProjectID.value,
      currentIssueID.value,
      { parent: null },
    )
    .then(async () => {
      issueData.value.parent_detail = null;
      handleRefresh();
    });
};

const getDate = (dateVal: string | null) => {
  return dateVal
    ? new Date(dateVal).toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Нет даты';
};

const getCompareDate = computed(() => {
  const completedDate = new Date(issueData.value.completed_at).getTime();
  const targetdDate = new Date(issueData.value.target_date).getTime();
  return targetdDate - completedDate;
});

const assignees = computed(() =>
  issueData.value?.assignee_details.map((assignee) => ({
    member: assignee,
  })),
);

const watchers = computed(() =>
  issueData.value?.watcher_details.map((watcher) => ({
    member: watcher,
  })),
);

const getCompareText = () => {
  const dateToDays = getCompareDate.value / 86400000;
  let captureTime = 'в срок';
  if (dateToDays < 0) captureTime = 'не в срок';

  return `${captureTime}, ${dateToDays > 0 ? '+' : '-'}${msToRussianTime(
    Math.abs(getCompareDate.value),
  )}`;
};

const handleLinkAdd = async (link: DtoIssueLinkLight) => {
  if (!currentWorkspaceSlug.value) return;
  await singleIssueStore.issueLinkCreate(
    currentWorkspaceSlug.value,
    issueData.value.project ?? currentProjectID.value,
    currentIssueID.value,
    link.url,
    link.title,
  );

  await handleRefresh();
};

const handleLinkDelete = async (linkID: string) => {
  if (!currentWorkspaceSlug.value) return;
  await singleIssueStore.issueLinkDelete(
    currentWorkspaceSlug.value,
    issueData.value.project ?? currentProjectID.value,
    currentIssueID.value,
    linkID,
  );

  await handleRefresh();
};

const handleLinkEdit = async (link: DtoIssueLinkLight) => {
  if (!currentWorkspaceSlug.value || !link.id) return;
  await singleIssueStore.issueLinkEdit(
    currentWorkspaceSlug.value,
    issueData.value.project ?? currentProjectID.value,
    currentIssueID.value,
    link.url,
    link.title,
    link.id,
  );

  await handleRefresh();
};

const updateParentIssueData = async () => {
  if (issueData.value.parent) {
    parentIssueData.value = (
      await singleIssueStore.getIssueDataById(
        currentWorkspaceSlug.value,
        issueData.value.project ?? currentProjectID.value,
        issueData.value.parent,
      )
    ).data;
  }
};

onMounted(async () => {
  refreshCycle.value = setIntervalFunction(refresh);
  await updateParentIssueData();
});

onBeforeUnmount(() => {
  clearInterval(refreshCycle.value);
});
</script>

<style scoped lang="scss">
.issue-selector {
  max-width: 100%;
  min-width: 100%;
}

.wrapped-string {
  word-wrap: break-word;
  width: 80%;
  @media screen and (max-width: 420px) {
    width: 60%;
  }
}
</style>
