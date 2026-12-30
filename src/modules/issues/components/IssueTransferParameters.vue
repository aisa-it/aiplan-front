<template>
  <v-dialog
    :model-value="true" max-width="400" aria-labelledby="issue-transfer-params-title"
    @update:model-value="(open) => !open && emit('close')"
  >
    <v-card class="rounded-xl!">
      <v-card-title id="issue-transfer-params-title" class="text-lg! font-semibold!">
        {{ t('issues.transfer.parameters') }}
      </v-card-title>
      <v-progress-linear v-if="loadingStates || loadingMembers" indeterminate color="primary" />
      <v-card-text class="flex flex-col gap-3">
        <IssueCreationField :icon="CheckStatusIcon" :label="t('issues.columns.state')">
          <IssueStatusSelect
            v-model:open="stateOpen" :state="activeState" :items="startStates"
            :disabled="!canEditStatus || loadingStates || !startStates.length"
            :label="t('issues.columns.state')" :empty-label="t('issues.notSelected')" @select="setState"
          />
        </IssueCreationField>
        <div v-if="statesLoadFailed" class="flex flex-wrap items-center justify-between gap-2">
          <p role="alert" class="text-error">{{ t('issues.details.statesLoadError') }}</p>
          <v-btn variant="text" color="primary" @click="loadStates">{{ t('issues.create.retry') }}</v-btn>
        </div>
        <IssueCreationField :icon="UserIcon" :label="t('issues.details.assignees')">
          <UserMultiSelect
            v-model="assignees" :load-options="loadAssignees" :current-user="currentAssignee"
            :label="t('issues.columns.assignees')" :disabled="!canEditMembers || loadingMembers || membersLoadFailed"
            :name-for-user="userName"
            :menu-props="{ maxWidth: 250 }" wrap-option-labels
          />
        </IssueCreationField>
        <IssueCreationField :icon="ObserveIcon" :label="t('issues.columns.watchers')">
          <UserMultiSelect
            v-model="watchers" :load-options="loadWatchers" :current-user="currentWatcher"
            :label="t('issues.groups.watcher')" :disabled="!canEditMembers || loadingMembers || membersLoadFailed"
            :name-for-user="userName"
            :menu-props="{ maxWidth: 250 }" wrap-option-labels
          />
        </IssueCreationField>
        <div v-if="membersLoadFailed" class="flex flex-wrap items-center justify-between gap-2">
          <p role="alert" class="text-error">{{ t('issues.transfer.membersLoadError') }}</p>
          <v-btn variant="text" color="primary" @click="loadMembers">{{ t('issues.create.retry') }}</v-btn>
        </div>
        <IssueCreationField :icon="PriorityIcon" :label="t('issues.columns.priority')">
          <IssuePrioritySelect
            v-model:open="priorityOpen" :priority="priority" :label="t('issues.columns.priority')"
            @select="setPriority" @clear="setPriority(null)"
          />
        </IssueCreationField>
        <v-divider />
        <IssueCreationField :icon="CalendarIcon" :label="t('issues.columns.target_date')">
          <IssueTargetDateSelect
            v-model:open="dateOpen" :date="date" :label="dateLabel" menu-location="bottom end"
            class="my-1 text-icon" @select="setDate"
          />
        </IssueCreationField>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn min-width="110" variant="outlined" color="primary" @click="emit('close')">
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn min-width="110" variant="flat" color="primary" :disabled="initializingDestination" @click="save">
          {{ t('common.actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type {
  AiplanNewIssueParam, DtoIssue, DtoProjectMemberLight, DtoStateLight, DtoUserLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import CalendarIcon from '@/components/icons/CalendarIcon.vue';
import CheckStatusIcon from '@/components/icons/CheckStatusIcon.vue';
import ObserveIcon from '@/components/icons/ObserveIcon.vue';
import PriorityIcon from '@/components/icons/PriorityIcon.vue';
import UserIcon from '@/components/icons/UserIcon.vue';
import UserMultiSelect from '@/components/selects/UserMultiSelect.vue';
import { projectsApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { getUserName } from '@/utils/helpers';
import { formatDateTime } from '@/utils/time';
import { loadIssueProjectMembers, loadIssueStartStates } from '../api/create-issue-project-options.source';
import type { IssueTarget } from '../api/issue-service';
import IssueCreationField from './create-issue/IssueCreationField.vue';
import IssuePrioritySelect from './fields/IssuePrioritySelect.vue';
import IssueStatusSelect from './fields/IssueStatusSelect.vue';
import IssueTargetDateSelect from './fields/IssueTargetDateSelect.vue';

const props = defineProps<{
  issue: DtoIssue;
  target: IssueTarget;
  destinationId: string;
  parameters?: AiplanNewIssueParam;
  canEditStatus: boolean;
  canEditMembers: boolean;
}>();
const emit = defineEmits<{
  close: [];
  initialized: [parameters: AiplanNewIssueParam];
  save: [parameters: AiplanNewIssueParam];
}>();
const { t } = useI18n();
const userStore = useUserStore();
const controller = new AbortController();
const destination = { workspaceSlug: props.target.workspaceSlug, projectId: props.destinationId };
const crossProject = props.destinationId !== props.target.projectId;
const saved = props.parameters;
const automaticParameters: AiplanNewIssueParam = {};
const sourceState = props.issue.state_detail;
const sourceStateId = sourceState?.id ?? props.issue.state ?? null;
const loadingStates = ref(false);
const loadingMembers = ref(false);
const statesLoadFailed = ref(false);
const membersLoadFailed = ref(false);
const projectStates = shallowRef<DtoStateLight[]>([]);
const startStates = shallowRef<DtoStateLight[]>([]);
const members = shallowRef<DtoProjectMemberLight[]>([]);
const stateId = ref<string | null>(saved?.state_id ?? (crossProject ? null : sourceStateId));
const stateOpen = ref(false);
let stateEdited = false;
type Priority = NonNullable<AiplanNewIssueParam['priority']>;
const priorities = ['low', 'medium', 'high', 'urgent'] as const;
const sourcePriority = priorities.find((value) => value === props.issue.priority) ?? null;
const sourceDate = props.issue.target_date ?? null;
const priority = ref<Priority | null>(saved?.priority === undefined ? sourcePriority : saved.priority);
const priorityOpen = ref(false);
const date = ref<string | null>(saved?.target_date === undefined ? sourceDate : saved.target_date);
const dateOpen = ref(false);

const initializingDestination = computed(() => crossProject && !saved && (loadingStates.value || loadingMembers.value));
const activeState = computed(() =>
  startStates.value.find(({ id }) => id === stateId.value && !!id)
  ?? projectStates.value.find(({ id }) => id === stateId.value && !!id)
  ?? (stateId.value === sourceStateId ? sourceState : undefined),
);
const dateLabel = computed(() => date.value
  ? formatDateTime(date.value, userStore.user?.user_timezone)
  : t('issues.noDueDate'),
);

const userName = (user: DtoUserLight) => getUserName(user, false, 'last-name-first');
const watcherOptions = computed(() => memberOptions(members.value));
const assigneeOptions = computed(() => memberOptions(members.value.filter(({ role }) => (role ?? 0) > 5)));
const currentAssignee = computed(() => assigneeOptions.value.find(({ id }) => id === userStore.user?.id));
const currentWatcher = computed(() => watcherOptions.value.find(({ id }) => id === userStore.user?.id));
const loadAssignees = async (query: string) => filterUsers(assigneeOptions.value, query);
const loadWatchers = async (query: string) => filterUsers(watcherOptions.value, query);
const getIds = (users?: DtoUserLight[] | null) => (users ?? []).flatMap(({ id }) => id ? [id] : []);
const sameIds = (left: string[], right: string[]) =>
  left.length === right.length && left.every((id) => right.includes(id));
const destinationMembers = computed(() => new Map(members.value.flatMap(({ member, member_id }) => {
  const id = member?.id || member_id;
  return id ? [[id, { ...member, id }] as const] : [];
})));
const assignees = shallowRef(selectedUsers(props.issue.assignee_details, saved?.assigner_ids));
const watchers = shallowRef(selectedUsers(props.issue.watcher_details, saved?.watcher_ids));

function memberOptions(people: DtoProjectMemberLight[]) {
  return people.flatMap(({ member, member_id }) => {
    const id = member?.id || member_id;
    return member && id && member.is_active !== false ? [{ ...member, id }] : [];
  });
}

function filterUsers(users: DtoUserLight[], query: string) {
  if (!query) return { items: users };
  const terms = query.toLowerCase().split(/\s+/);
  return {
    items: users.filter((user) => {
      const text = [userName(user), user.first_name, user.last_name, user.username, user.email].join(' ').toLowerCase();
      return terms.every((part) => text.includes(part));
    }),
  };
}

function selectedUsers(
  existing: DtoUserLight[] | null | undefined, savedIds: string[] | null | undefined, filterForDestination = false,
) {
  const previous = new Map((existing ?? []).map((user) => [user.id, user]));
  const initialIds = getIds(existing).filter((id) => !filterForDestination || destinationMembers.value.has(id));
  return (savedIds ?? initialIds).map((id) => ({
    ...previous.get(id), ...destinationMembers.value.get(id), id,
  }));
}

function getMemberParameters(): AiplanNewIssueParam {
  const parameters: AiplanNewIssueParam = {};
  const assignerIds = getIds(assignees.value);
  const watcherIds = getIds(watchers.value);
  if (!sameIds(assignerIds, getIds(props.issue.assignee_details))) parameters.assigner_ids = assignerIds;
  if (!sameIds(watcherIds, getIds(props.issue.watcher_details))) parameters.watcher_ids = watcherIds;
  return parameters;
}

function initializeDestination(parameters: AiplanNewIssueParam) {
  if (!crossProject || saved) return;
  Object.assign(automaticParameters, parameters);
  emit('initialized', { ...automaticParameters });
}

async function loadStates() {
  const { signal } = controller;
  loadingStates.value = true;
  statesLoadFailed.value = false;
  const loadProjectStates = crossProject || !sourceState?.name || !!saved?.state_id;
  const [available, all] = await Promise.allSettled([
    props.canEditStatus ? loadIssueStartStates(destination, signal) : [],
    loadProjectStates
      ? projectsApi.getStateList(destination.workspaceSlug, destination.projectId, undefined, { signal })
        .then(({ data }) => Object.values(data ?? {}).flat().filter((state) => state.id && state.name))
      : [],
  ]);
  if (signal.aborted) return;
  if (available.status === 'fulfilled') startStates.value = available.value;
  if (all.status === 'fulfilled') {
    const options = all.value;
    projectStates.value = options;
    const hasSavedState = saved?.state_id && [...options, ...startStates.value].some(({ id }) => id === saved.state_id);
    if (crossProject && !stateEdited && !hasSavedState) {
      const matched = options.find(({ name, group }) => name === sourceState?.name && group === sourceState?.group)
        ?? options.find((state) => state.default)
        ?? options[0];
      stateId.value = matched?.id ?? null;
      initializeDestination({ state_id: stateId.value !== sourceStateId ? matched?.id : undefined });
    }
  }
  statesLoadFailed.value = available.status === 'rejected' || all.status === 'rejected';
  loadingStates.value = false;
}

async function loadMembers() {
  const { signal } = controller;
  loadingMembers.value = true;
  membersLoadFailed.value = false;
  try {
    const people = await loadIssueProjectMembers(destination, signal);
    if (signal.aborted) return;
    members.value = people;
    assignees.value = selectedUsers(props.issue.assignee_details, saved?.assigner_ids, crossProject);
    watchers.value = selectedUsers(props.issue.watcher_details, saved?.watcher_ids, crossProject);
    initializeDestination(getMemberParameters());
  } catch {
    if (!signal.aborted) membersLoadFailed.value = true;
  } finally {
    if (!signal.aborted) loadingMembers.value = false;
  }
}

function setState(id: string) {
  stateEdited = true;
  stateId.value = id;
  stateOpen.value = false;
}

function setPriority(value: Priority | null) {
  priority.value = value;
  priorityOpen.value = false;
}

function setDate(value: string | null) {
  date.value = value;
  dateOpen.value = false;
}

function save() {
  const parameters = getMemberParameters();
  if (stateId.value && stateId.value !== sourceStateId) parameters.state_id = stateId.value;
  if (priority.value !== sourcePriority) parameters.priority = priority.value;
  if (date.value !== sourceDate) parameters.target_date = date.value;
  emit('save', parameters);
}

onMounted(() => {
  void loadStates();
  if (crossProject || props.canEditMembers) void loadMembers();
});
onScopeDispose(() => controller.abort());
</script>
