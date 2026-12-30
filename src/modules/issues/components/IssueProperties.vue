<template>
  <section class="grid gap-2 px-4 py-2" :aria-label="t('issues.details.properties')">
    <IssueField v-if="visible('state')" :icon="CheckStatusIcon" :label="t('issues.columns.state')" class="items-center!">
      <IssueStatusSelect
        v-model:open="stateOpen" :state="issue.state_detail" :items="states"
        :label="t('issues.columns.state')" :empty-label="t('issues.notSelected')"
        :disabled="!canEdit('state') || blocked('state')" :saving="savingField === 'state'"
        :loading="loadingStates" :error="statesError" @select="updateState"
      />
    </IssueField>
    <IssueField v-if="visible('author')" :icon="UserIcon" :label="t('issues.columns.author')" class="items-center!">
      <div v-if="issue.author_detail" class="flex items-center gap-2 py-1">
        <UserAvatarMenu :user="issue.author_detail" navigate-to-activity class="shrink-0" />
        <span class="min-w-0 wrap-anywhere">{{ authorName }}</span>
      </div>
      <span v-else>{{ t('issues.notSelected') }}</span>
    </IssueField>
    <IssueField v-if="visible('assignees')" :icon="UsersIcon" :label="t('issues.details.assignees')" class="items-center!">
      <IssueProjectMemberSelect
        :model-value="assigneeDraft ?? issue.assignee_details ?? []" assignees
        :workspace-slug="target.workspaceSlug" :project-id="target.projectId" :label="t('issues.columns.assignees')"
        :disabled="!canEdit('assignees') || blocked('members')" :saving="savingField === 'members'"
        @update:model-value="updateMembers('assignees', $event)"
      />
    </IssueField>
    <IssueField v-if="visible('watchers')" :icon="ObserveIcon" :label="t('issues.columns.watchers')" class="items-center!">
      <IssueProjectMemberSelect
        :model-value="watcherDraft ?? issue.watcher_details ?? []"
        :workspace-slug="target.workspaceSlug" :project-id="target.projectId" :label="t('issues.groups.watcher')"
        :disabled="!canEdit('watchers') || blocked('members')" :saving="savingField === 'members'"
        @update:model-value="updateMembers('watchers', $event)"
      />
    </IssueField>
    <IssueField v-if="visible('priority')" :icon="PriorityIcon" :label="t('issues.columns.priority')" class="items-center!">
      <IssuePrioritySelect
        v-model:open="priorityOpen" :priority="issue.priority" :label="t('issues.columns.priority')"
        :disabled="!canEdit('priority') || blocked('priority')" :saving="savingField === 'priority'"
        @select="updatePriority" @clear="updatePriority(null)"
      />
    </IssueField>

    <v-divider v-if="hasMainFields && hasDateFields" class="my-1 border-border!" />

    <IssueField v-if="visible('created_at')" :icon="CreateDateIcon" :label="t('issues.columns.created_at')" class="items-center!">
      <p class="text-center">{{ dateText(issue.created_at) }}</p>
    </IssueField>
    <IssueField v-if="visible('target_date')" :icon="ExecuteDateIcon" :label="t('issues.columns.target_date')" class="items-center!">
      <template v-if="exceedsParentDeadline" #label-suffix>
        <span class="inline-flex shrink-0 text-[#ecb168]" tabindex="0" :aria-label="t('issues.details.parentDeadline')">
          <v-icon icon="mdi-alert-outline" size="19" aria-hidden="true" />
          <v-tooltip activator="parent" location="bottom" :text="t('issues.details.parentDeadline')" />
        </span>
      </template>
      <IssueTargetDateSelect
        v-model:open="dateOpen" :date="issue.target_date" :label="dueDateLabel" menu-location="bottom end"
        :disabled="!canEdit('target_date') || blocked('target_date')" :saving="savingField === 'target_date'"
        class="grid justify-items-center text-icon" @select="updateTargetDate"
      />
    </IssueField>
    <IssueField v-if="visible('start_date')" :icon="StartDateIcon" :label="t('issues.details.startDate')" class="items-center!">
      <p class="text-center">{{ dateText(issue.start_date) }}</p>
    </IssueField>
    <IssueField v-if="visible('completed_at')" :icon="EndDateIcon" :label="t('issues.details.completionDate')" class="items-center!">
      <div class="py-1 text-center">
        <div>{{ dateText(issue.completed_at) }}</div>
        <div v-if="deadlineDifference !== undefined" :class="deadlineDifference < 0 ? 'text-error' : 'text-success'">
          ({{ deadlineComparison }})
        </div>
      </div>
    </IssueField>

    <IssueField
      v-for="field in visibleRelations" :key="field.key" :icon="field.icon" :icon-color="field.color"
      :label="t(field.label)" class="items-center!"
    >
      <div v-if="field.key === 'parent'" class="flex items-center">
        <v-btn
          variant="text" color="icon" class="min-w-0 flex-1 px-1 normal-case"
          :disabled="!canEdit('parent') || !!savingField" :loading="savingField === 'parent'"
          :title="selectedRelations.parent[0]?.name" @click="openRelation('parent')"
        >
          <span class="truncate">
            {{ selectedRelations.parent[0] ? relationLabel(selectedRelations.parent[0]) : t(field.label) }}
          </span>
        </v-btn>
        <v-btn
          v-if="selectedRelations.parent[0] && canEdit('parent')" icon variant="text" color="icon" size="24"
          :disabled="!!savingField" :aria-label="t('issues.selection.removeParent')" @click="saveRelation('parent', [])"
        ><CloseIcon /></v-btn>
      </div>
      <template v-else>
        <v-btn
          variant="text" color="icon" block class="px-1 normal-case"
          :disabled="!canEdit(field.key) || !!savingField" :loading="savingField === field.key"
          @click="openRelation(field.key)"
        >{{ t('issues.selection.multiple') }}</v-btn>
        <div v-if="selectedRelations[field.key].length" class="mt-1 flex max-h-15 flex-col items-center gap-1 overflow-y-auto">
          <div
            v-for="related in selectedRelations[field.key]" :key="related.id"
            class="issue-relation-chip flex h-7 w-30 max-w-full shrink-0 items-center rounded-full border border-border"
          >
            <RouterLink
              :to="issueRoute(target.workspaceSlug, project.identifier || target.projectId, related.sequence_id ?? related.id)"
              :target="userStore.user?.theme?.open_in_new ? '_blank' : undefined"
              :title="related.name || relationLabel(related)"
              class="flex h-full min-w-0 flex-1 items-center rounded-full ps-3 text-sm text-icon"
            ><span class="truncate">{{ relationLabel(related) }}</span></RouterLink>
            <v-btn
              v-if="canEdit(field.key)" icon="mdi-close-circle" variant="text" color="icon" size="24"
              class="shrink-0 opacity-70" :disabled="!!savingField"
              :aria-label="t('issues.selection.remove', { issue: relationLabel(related) })"
              @click="saveRelation(field.key, selectedRelations[field.key].filter(({ id }) => id !== related.id))"
            />
          </div>
        </div>
      </template>
    </IssueField>

    <IssueField v-if="visible('sprint')" :icon="SprintIcon" :label="t('issues.columns.sprint')" class="items-center!">
      <SprintColumn
        :sprints="issue.sprints" :editable="canEditSprint" :placeholder="t('issues.columns.sprint')" clearable
        :disabled="!!savingField" :loading="savingField === 'sprint'"
        @edit="openSprintEditor" @clear="clearSprints"
      />
    </IssueField>

    <v-divider v-if="visible('link_count')" class="my-1 border-border!" />
    <IssueLinks
      v-if="visible('link_count')" :model-value="issue.issue_link ?? []" compact
      :can-add="canAddLink" :can-edit="canEditLinks" :disabled="!!savingField" :operations="linkOperations"
    />
    <IssueCustomProperties ref="customProperties" :target="target" :editable="canEditCustomProperties"
      @changed="emit('changed')" />

    <IssueBoardSprintDialog
      v-if="sprintIssue" v-model="sprintIssue" :workspace-slug="target.workspaceSlug" silent-success
      @save-started="trackWrite('sprint', () => $event)" @change="(_, updated) => updateSprints(updated.sprints)"
    />

    <IssueSelectionDialog
      v-if="relationEditor" :model-value="true" :initial="selectedRelations[relationEditor]"
      :multiple="relationEditor !== 'parent'" :project-identifier="projectIdentifier"
      :can-select="relationEditor === 'parent' ? canSelectParent : undefined" :load="loadRelationIssues"
      :saving="!!savingField" :save-failed="saveFailed"
      @update:model-value="relationEditor = undefined" @select="applyRelationSelection"
    />

    <p v-if="visible('sprint') && sprintClearFailed" role="alert" class="text-error">{{ t('issues.board.sprints.saveError') }}</p>
    <p v-if="saveFailed" role="alert" class="text-error">{{ t('issues.details.saveError') }}</p>
    <div v-if="refreshFailed" class="flex flex-wrap items-center justify-between gap-2">
      <p role="status" class="text-error">{{ t('issues.details.propertiesRefreshError') }}</p>
      <v-btn variant="text" color="primary" :disabled="!!savingField" :loading="refreshing" @click="refresh">
        {{ t('issues.create.retry') }}
      </v-btn>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useDebounceFn, useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { computed, onScopeDispose, ref, shallowRef, useTemplateRef, watch, type ComputedRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoIssue, DtoIssueLinkLight, DtoStateLight, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import CheckStatusIcon from '@/components/icons/CheckStatusIcon.vue';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import CreateDateIcon from '@/components/icons/CreateDateIcon.vue';
import EndDateIcon from '@/components/icons/EndDateIcon.vue';
import ExecuteDateIcon from '@/components/icons/ExecuteDateIcon.vue';
import ObserveIcon from '@/components/icons/ObserveIcon.vue';
import ParentIcon from '@/components/icons/ParentIcon.vue';
import PriorityIcon from '@/components/icons/PriorityIcon.vue';
import SprintIcon from '@/components/icons/SprintIcon.vue';
import StartDateIcon from '@/components/icons/StartDateIcon.vue';
import UserIcon from '@/components/icons/UserIcon.vue';
import UsersIcon from '@/components/icons/UsersIcon.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import AlertIcon from '@/modules/import-jira/icons/AlertIcon.vue';
import { projectMemberName } from '@/modules/project-settings/model/project-control-members';
import type { ProjectDetails } from '@/services/project.service';
import { useUserStore } from '@/stores/user-store';
import { useUtilsStore } from '@/stores/utils-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { formatDateTime } from '@/utils/time';
import { issueService, type IssueLinkValues, type IssuePatch, type IssueRelation, type IssueTarget } from '../api/issue-service';
import { issueSprintsService, sprintMembershipMap } from '../api/issue-sprints.service';
import { useIssuePermissions } from '../composables/useIssuePermissions';
import { issueRoute } from '../model/issue-route';
import { issueSelectionLabel, type IssueSelection } from '../model/issue-selection';
import IssueBoardSprintDialog from './board/IssueBoardSprintDialog.vue';
import IssueField from './create-issue/IssueCreationField.vue';
import IssuePrioritySelect from './fields/IssuePrioritySelect.vue';
import IssueProjectMemberSelect from './fields/IssueProjectMemberSelect.vue';
import IssueStatusSelect from './fields/IssueStatusSelect.vue';
import IssueTargetDateSelect from './fields/IssueTargetDateSelect.vue';
import IssueCustomProperties from './IssueCustomProperties.vue';
import IssueLinks from './IssueLinks.vue';
import IssueSelectionDialog from './IssueSelectionDialog.vue';
import SprintColumn from './issue-table/SprintColumn.vue';

const props = withDefaults(defineProps<{
  issue: DtoIssue;
  project: ProjectDetails;
  target: IssueTarget;
  workspaceRole: string;
  projectRole: string;
  active?: boolean;
}>(), { active: true });
const emit = defineEmits<{ updated: [patch: Partial<DtoIssue>]; changed: [] }>();
const { t, locale } = useI18n();
const can = useIssuePermissions(props);
const userStore = useUserStore();
const utilsStore = useUtilsStore();
const permissions = {
  state: 'change-issue-status',
  assignees: 'change-issue-basic',
  watchers: 'change-issue-basic',
  priority: 'change-issue-primary',
  target_date: 'change-issue-primary',
  parent: 'change-issue-relations',
  blocker_issues: 'change-issue-relations',
  blocked_issues: 'change-issue-relations',
} as const;
type EditableField = keyof typeof permissions;
type MemberField = 'assignees' | 'watchers';
type SaveKind = Exclude<EditableField, MemberField> | 'members' | 'sprint' | 'links';
const visible = (field: string) => !props.project.hide_fields?.includes(field === 'parent' ? 'sub_issues_count' : field);
const canEdit = (field: EditableField) => visible(field) && can(permissions[field]);
const canEditSprint = computed(() => visible('sprint') && checkPermissionByWs(props.workspaceRole, 'change-sprint'));
const canEditLinks = computed(() => visible('link_count') && can('change-issue-secondary'));
const canEditCustomProperties = computed(() => can('change-issue-secondary')
  || (props.project.member_properties_allowed === true && ['member', 'admin', 'lead'].includes(props.projectRole)));
const customProperties = useTemplateRef('customProperties');
const canAddLink = computed(() => visible('link_count') && (utilsStore.isDemo
  ? ['admin', 'lead'].includes(props.projectRole)
  : canEditLinks.value));
const hasMainFields = computed(() => ['state', 'author', 'assignees', 'watchers', 'priority'].some(visible));
const hasDateFields = computed(() => ['created_at', 'target_date', 'start_date', 'completed_at'].some(visible));
const authorName = computed(() => projectMemberName(props.issue.author_detail ?? undefined, t('common.states.blocked'))
  || t('projectSettings.control.noMember'));
const projectIdentifier = computed(() => props.issue.project_detail?.identifier ?? props.project.identifier);
const relationFields = [
  { key: 'parent', icon: ParentIcon, color: undefined, label: 'projectSettings.properties.fields.sub_issues_count' },
  { key: 'blocker_issues', icon: AlertIcon, color: 'rgb(236, 177, 104)', label: 'projectSettings.properties.fields.blocker_issues' },
  { key: 'blocked_issues', icon: AlertIcon, color: 'rgb(230, 111, 96)', label: 'projectSettings.properties.fields.blocked_issues' },
] as const;
const visibleRelations = computed(() => relationFields.filter(({ key }) => visible(key)));
const relationEditor = ref<IssueRelation>();
const sprintIssue = shallowRef<DtoIssue | null>(null);
const sprintClearFailed = ref(false);

const stateOpen = ref(false);
const priorityOpen = ref(false);
const dateOpen = ref(false);
const states = shallowRef<DtoStateLight[]>([]);
const loadingStates = ref(false);
const statesError = ref('');
const parentDeadline = shallowRef<string | null>();
const savingField = ref<SaveKind>();
const saveFailed = ref(false);
const refreshFailed = ref(false);
const refreshing = ref(false);
const assigneeDraft = shallowRef<DtoUserLight[]>();
const watcherDraft = shallowRef<DtoUserLight[]>();
const refreshIntervalMs = 5000;
const refreshTimeoutMs = 5000;
const lifetime = new AbortController();
const documentVisibility = useDocumentVisibility();
let activeWrite: Promise<boolean> | undefined;
let propertiesRequest: { controller: AbortController; reportFailure: boolean } | undefined;
let parentRequest: AbortController | undefined;

const blocked = (field: SaveKind) => !!savingField.value && savingField.value !== field;
const parentId = computed(() => {
  const { parent, parent_detail } = props.issue;
  return parent_detail?.id || (typeof parent === 'string' ? parent : parent?.valid ? parent.uuid : undefined);
});
const selectedRelations = computed<Record<IssueRelation, IssueSelection[]>>(() => ({
  parent: parentId.value ? [{ ...props.issue.parent_detail, id: parentId.value }] : [],
  blocker_issues: (props.issue.blocker_issues ?? []).flatMap(({ blocker_issue_detail, blocked_by }) => {
    const id = blocker_issue_detail?.id ?? blocked_by;
    return id ? [{ ...blocker_issue_detail, id }] : [];
  }),
  blocked_issues: (props.issue.blocked_issues ?? []).flatMap(({ blocked_issue_detail, block }) => {
    const id = blocked_issue_detail?.id ?? block;
    return id ? [{ ...blocked_issue_detail, id }] : [];
  }),
}));
const relationLabel = (issue: IssueSelection) => issueSelectionLabel(issue, projectIdentifier.value);
const canSelectParent = (issue: DtoIssue) => can('change-issue-relations', issue);
function loadRelationIssues(search: string, offset: number, limit: number, signal: AbortSignal) {
  const field = relationEditor.value;
  return field
    ? issueService.searchRelationCandidates(props.target, field, search, offset, limit, signal)
    : Promise.resolve({ items: [], total: 0 });
}
const deadlineParentId = computed(() => props.active && visible('target_date') && props.issue.target_date
  ? parentId.value
  : undefined);
const dueDateLabel = computed(() => props.issue.target_date ? dateText(props.issue.target_date) : t('issues.noDueDate'));
const exceedsParentDeadline = computed(() => !!props.issue.target_date && !!parentDeadline.value
  && Date.parse(props.issue.target_date) > Date.parse(parentDeadline.value));
const deadlineDifference = computed(() => {
  const { target_date, completed_at } = props.issue;
  if (!target_date || !completed_at) return;
  const difference = Date.parse(target_date) - Date.parse(completed_at);
  if (Number.isFinite(difference)) return difference;
});
const deadlineComparison = computed(() => {
  const difference = deadlineDifference.value;
  if (difference === undefined) return '';
  const minutes = Math.floor(Math.abs(difference) / 60_000);
  const units = [
    { unit: 'day', value: Math.floor(minutes / 1440) },
    { unit: 'hour', value: Math.floor(minutes / 60) % 24 },
    { unit: 'minute', value: minutes % 60 },
  ];
  const duration = units.filter(({ value }) => value > 0).map(({ unit, value }) =>
    new Intl.NumberFormat(locale.value, { style: 'unit', unit, unitDisplay: 'long' }).format(value),
  ).join(', ') || t('issues.details.underOneMinute');
  return t(difference < 0 ? 'issues.details.completedLate' : 'issues.details.completedOnTime', {
    difference: (difference > 0 ? '+' : '-') + duration,
  });
});

function dateText(date?: string | null) {
  return date && Number.isFinite(Date.parse(date)) ? formatDateTime(date) : t('issues.details.noDate');
}

watch(stateOpen, async (open, _, onCleanup) => {
  if (!open || !canEdit('state')) {
    loadingStates.value = false;
    return;
  }
  const controller = new AbortController();
  const { signal } = controller;
  onCleanup(() => controller.abort());
  const { workspaceSlug, projectId, issueId } = props.target;
  states.value = [];
  statesError.value = '';
  loadingStates.value = true;
  try {
    const options = await issueService.getAvailableStates(workspaceSlug, projectId, issueId, signal);
    if (!signal.aborted) states.value = options;
  } catch {
    if (!signal.aborted) statesError.value = t('issues.details.statesLoadError');
  } finally {
    if (!signal.aborted) loadingStates.value = false;
  }
});

watch(deadlineParentId, (id) => {
  parentRequest?.abort();
  parentDeadline.value = undefined;
  if (id) void refreshParentDeadline(id);
}, { immediate: true });

async function refreshParentDeadline(id = deadlineParentId.value) {
  if (!id || lifetime.signal.aborted) return;
  parentRequest?.abort();
  const controller = new AbortController();
  parentRequest = controller;
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(refreshTimeoutMs)]);
  try {
    const parent = await issueService.getPropertySnapshot({ ...props.target, issueId: id }, signal);
    if (!signal.aborted && id === deadlineParentId.value) parentDeadline.value = parent.target_date;
  } catch {
    // Keep the last known deadline for this parent until the next refresh.
  } finally {
    if (parentRequest === controller) parentRequest = undefined;
  }
}

async function refreshProperties(reportFailure = false) {
  propertiesRequest?.controller.abort();
  const controller = new AbortController();
  const request = { controller, reportFailure };
  propertiesRequest = request;
  refreshing.value = reportFailure;
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(refreshTimeoutMs)]);
  try {
    const issue = await issueService.getPropertySnapshot(props.target, signal);
    signal.throwIfAborted();
    const {
      state, state_detail, author_detail, assignee_details, watcher_details,
      priority, target_date, start_date, completed_at, parent, parent_detail, blocker_issues, blocked_issues, sprints,
      issue_link, link_count,
    } = issue;
    emit('updated', {
      state, state_detail, author_detail, assignee_details, watcher_details,
      priority, target_date, start_date, completed_at, parent, parent_detail, blocker_issues, blocked_issues, sprints,
      issue_link, link_count,
    });
    refreshFailed.value = false;
  } catch {
    if (reportFailure && !controller.signal.aborted) refreshFailed.value = true;
  } finally {
    if (propertiesRequest === request) {
      propertiesRequest = undefined;
      refreshing.value = false;
    }
  }
}

async function persist(patch: IssuePatch, localUpdate: Partial<DtoIssue>) {
  saveFailed.value = false;
  try {
    const { workspaceSlug, projectId, issueId } = props.target;
    await issueService.update(workspaceSlug, projectId, issueId, patch);
  } catch {
    if (!lifetime.signal.aborted) saveFailed.value = true;
    return false;
  }
  if (!lifetime.signal.aborted) {
    emit('updated', localUpdate);
    emit('changed');
    refresh();
  }
  return true;
}

function trackWrite(kind: SaveKind, write: () => Promise<boolean>) {
  propertiesRequest?.controller.abort();
  savingField.value = kind;
  activeWrite = write().finally(() => {
    savingField.value = undefined;
    activeWrite = undefined;
  });
  return activeWrite;
}

useIntervalFn(() => {
  if (!props.active || documentVisibility.value !== 'visible' || lifetime.signal.aborted) return;
  if (!parentRequest) void refreshParentDeadline();
  if (!activeWrite && !propertiesRequest && !assigneeDraft.value && !watcherDraft.value) {
    void refreshProperties();
  }
}, refreshIntervalMs);

watch(() => props.active, (active) => {
  if (!active && !propertiesRequest?.reportFailure) propertiesRequest?.controller.abort();
});

function refresh() {
  if (lifetime.signal.aborted) return;
  void refreshProperties(true);
  void refreshParentDeadline();
}

const memberIds = (users: readonly DtoUserLight[]) => [...new Set(users.flatMap(({ id }) => id ? [id] : []))];
const scheduleMembers = useDebounceFn(() => { void flushMembers(); }, 1000);

function updateMembers(field: MemberField, users: DtoUserLight[]) {
  if (!canEdit(field) || activeWrite) return;
  const isAssignee = field === 'assignees';
  const draft = isAssignee ? assigneeDraft : watcherDraft;
  const currentIds = memberIds((isAssignee ? props.issue.assignee_details : props.issue.watcher_details) ?? []);
  const ids = memberIds(users);
  draft.value = ids.length === currentIds.length && ids.every((id) => currentIds.includes(id)) ? undefined : users;
  void scheduleMembers();
}

async function flushMembers(): Promise<boolean> {
  while (activeWrite && !lifetime.signal.aborted) await activeWrite;
  if (lifetime.signal.aborted) return true;
  const assignees = canEdit('assignees') ? assigneeDraft.value : undefined;
  const watchers = canEdit('watchers') ? watcherDraft.value : undefined;
  if (!assignees && !watchers) return true;
  return trackWrite('members', async () => {
    const saved = await persist({
      ...(assignees ? { assignees_list: memberIds(assignees) } : {}),
      ...(watchers ? { watchers_list: memberIds(watchers) } : {}),
    }, {
      ...(assignees ? { assignee_details: assignees } : {}),
      ...(watchers ? { watcher_details: watchers } : {}),
    });
    assigneeDraft.value = undefined;
    watcherDraft.value = undefined;
    return saved;
  });
}

async function saveField(field: Exclude<EditableField, MemberField>, patch: IssuePatch, localUpdate: Partial<DtoIssue>) {
  if (!canEdit(field) || activeWrite || !(await flushMembers()) || lifetime.signal.aborted || activeWrite) return false;
  return trackWrite(field, () => persist(patch, localUpdate));
}

async function updateState(id: string) {
  if (id === (props.issue.state_detail?.id ?? props.issue.state)) {
    stateOpen.value = false;
    return;
  }
  const state = states.value.find((option) => option.id === id);
  if (state && await saveField('state', { state: id }, { state: id, state_detail: state })) stateOpen.value = false;
}

async function updatePriority(value: string | null) {
  if (value === (props.issue.priority ?? null) || await saveField('priority', { priority: value }, { priority: value })) {
    priorityOpen.value = false;
  }
}

async function updateTargetDate(value: string | null) {
  if (value === (props.issue.target_date ?? null) || await saveField('target_date', { target_date: value }, { target_date: value })) {
    dateOpen.value = false;
  }
}

function openRelation(field: IssueRelation) {
  if (!canEdit(field) || savingField.value) return;
  saveFailed.value = false;
  relationEditor.value = field;
}

async function applyRelationSelection(issues: IssueSelection[]) {
  const field = relationEditor.value;
  if (field && await saveRelation(field, issues)) relationEditor.value = undefined;
}

async function saveRelation(field: IssueRelation, issues: IssueSelection[]) {
  if (!canEdit(field) || savingField.value) return false;
  const ids = issues.map(({ id }) => id);
  const current = selectedRelations.value[field];
  if (ids.length === current.length && current.every(({ id }) => ids.includes(id))) return true;
  if (field === 'parent') {
    const parent = issues[0] ?? null;
    return saveField(field, { parent: parent?.id ?? null }, { parent: undefined, parent_detail: parent });
  }
  if (field === 'blocker_issues') {
    const existing = props.issue.blocker_issues ?? [];
    const blocker_issues = issues.map((issue) =>
      existing.find((row) => (row.blocker_issue_detail?.id ?? row.blocked_by) === issue.id)
      ?? { blocked_by: issue.id, blocker_issue_detail: issue });
    return saveField(field, { blockers_list: ids }, { blocker_issues });
  }
  const existing = props.issue.blocked_issues ?? [];
  const blocked_issues = issues.map((issue) =>
    existing.find((row) => (row.blocked_issue_detail?.id ?? row.block) === issue.id)
    ?? { block: issue.id, blocked_issue_detail: issue });
  return saveField(field, { blocks_list: ids }, { blocked_issues });
}

async function openSprintEditor() {
  if (!canEditSprint.value || activeWrite || !(await flushMembers()) || lifetime.signal.aborted || activeWrite) return;
  sprintClearFailed.value = false;
  sprintIssue.value = props.issue;
}

function updateSprints(sprints: DtoIssue['sprints']) {
  if (lifetime.signal.aborted) return;
  emit('updated', { sprints });
  emit('changed');
  refresh();
}

async function clearSprints() {
  if (!canEditSprint.value || activeWrite || !(await flushMembers()) || lifetime.signal.aborted || activeWrite) return;
  const current = sprintMembershipMap(props.issue.sprints);
  if (!current.size) return;
  const changes = [...current.keys()].map((id) => ({ id, sprint: null }));
  const { workspaceSlug, issueId } = props.target;
  sprintClearFailed.value = false;
  await trackWrite('sprint', async () => {
    try {
      const result = await issueSprintsService.updateMemberships(workspaceSlug, issueId, current, changes);
      if (result.changed) updateSprints([...result.sprints.values()]);
      sprintClearFailed.value = !result.complete;
      return result.complete;
    } catch {
      sprintClearFailed.value = true;
      return false;
    }
  });
}

const linkOperations = {
  save(values: IssueLinkValues, id?: string) {
    return updateIssueLinks(id ? canEditLinks : canAddLink, async (links) => {
      const saved = await issueService.saveLink(props.target, values, id);
      if (id) return links.map((link) => link.id === id ? { ...link, ...values, ...saved } : link);
      return saved?.id ? [...links.filter((link) => link.id !== saved.id), { ...values, ...saved }] : links;
    });
  },
  remove(id: string) {
    return updateIssueLinks(canEditLinks, async (links) => {
      await issueService.removeLink(props.target, id);
      return links.filter((link) => link.id !== id);
    });
  },
};

async function updateIssueLinks(
  canWrite: ComputedRef<boolean>,
  write: (links: DtoIssueLinkLight[]) => Promise<DtoIssueLinkLight[]>,
) {
  if (!canWrite.value || activeWrite || !(await flushMembers()) || lifetime.signal.aborted || activeWrite || !canWrite.value) {
    return false;
  }
  return trackWrite('links', async () => {
    const links = await write(props.issue.issue_link ?? []).catch(() => undefined);
    if (!links) return false;
    if (!lifetime.signal.aborted) {
      emit('updated', { issue_link: links, link_count: links.length });
      emit('changed');
      refresh();
    }
    return true;
  });
}

async function beforeLeave() {
  if (lifetime.signal.aborted) return true;
  if (activeWrite && !(await activeWrite)) return false;
  if (!await flushMembers()) return false;
  return (await customProperties.value?.beforeLeave()) ?? true;
}

function discardPending() {
  customProperties.value?.discardPending();
  propertiesRequest?.controller.abort();
  parentRequest?.abort();
  lifetime.abort();
}

onScopeDispose(discardPending);
defineExpose({ beforeLeave, discardPending });
</script>

<style scoped>
.issue-relation-chip:is(:hover, :has(:focus-visible)) {
  background-color: rgba(var(--v-theme-on-surface), 0.16);
}
</style>
