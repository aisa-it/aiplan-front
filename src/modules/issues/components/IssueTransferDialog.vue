<template>
  <v-dialog v-model="open" persistent max-width="560" aria-labelledby="issue-transfer-title">
    <v-card class="issue-transfer-card rounded-xl!">
      <v-card-title id="issue-transfer-title" class="text-lg! font-semibold!">
        {{ t('issues.transfer.title') }}
      </v-card-title>
      <v-card-text class="flex flex-col gap-4">
        <v-autocomplete
          :model-value="selectedProjectId" :items="destinations" item-title="name" item-value="id"
          :label="t('issues.create.project')" :loading="loadingProjects || membershipsLoading"
          :no-data-text="t('issues.transfer.noProjects')" :disabled="submitting"
          density="compact" variant="underlined" hide-details autocomplete="off"
          @update:model-value="selectProject"
        />
        <div v-if="projectLoadFailed" class="flex flex-wrap items-center justify-between gap-2">
          <p role="alert" class="text-error">{{ t('issues.create.projectLoadError') }}</p>
          <v-btn variant="text" color="primary" @click="loadProjects">{{ t('issues.create.retry') }}</v-btn>
        </div>

        <div v-if="crossProject" class="flex flex-col gap-4" role="radiogroup" :aria-label="t('issues.actions.transfer')">
          <div v-for="mode in modes" :key="mode" class="flex flex-col gap-2">
            <v-selection-control
              :model-value="action" :name="actionGroupName" :value="mode" :disabled="submitting"
              :label="t(`issues.transfer.${mode}.issue`)" density="compact" type="radio"
              true-icon="$radioOn" false-icon="$radioOff" color="issue-dialog-action"
              @update:model-value="selectAction"
            />
            <div class="ms-5 flex flex-col gap-2">
              <v-checkbox
                :model-value="action === mode && includeTree" :disabled="submitting"
                class="issue-transfer-checkbox" color="issue-dialog-action" hide-details density="compact"
                @update:model-value="(value) => setTree(mode, value === true)"
              >
                <template #label>
                  <span class="py-1.5">
                    <span class="block">{{ t(`issues.transfer.${mode}.tree`) }}</span>
                    <span class="block text-xs/4 text-icon">{{ t(`issues.transfer.${mode}.treeDescription`) }}</span>
                  </span>
                </template>
              </v-checkbox>
              <v-checkbox
                v-if="labels.length" :model-value="action === mode && byLabel" :disabled="submitting"
                class="issue-transfer-checkbox" color="issue-dialog-action" hide-details density="compact"
                @update:model-value="(value) => setByLabel(mode, value === true)"
              >
                <template #label>
                  <span class="py-1.5">
                    <span class="block">{{ t(`issues.transfer.${mode}.label`) }}</span>
                    <i18n-t v-if="labels.length === 1" :keypath="`issues.transfer.${mode}.singleLabel`"
                      tag="span" scope="global" class="block text-xs/4 text-icon">
                      <template #label><strong>{{ labels[0]?.name }}</strong></template>
                    </i18n-t>
                    <span v-else class="block text-xs/4 text-icon">{{ t(`issues.transfer.${mode}.chooseLabel`) }}</span>
                  </span>
                </template>
              </v-checkbox>
              <v-select
                v-if="action === mode && byLabel && labels.length > 1"
                :model-value="selectedLabelId" :items="labels" item-title="name" item-value="id"
                :label="t('issues.create.tags')" :disabled="submitting"
                variant="underlined" density="compact" hide-details item-color="icon"
                :menu-props="{ contentClass: 'rounded-xl overflow-hidden', maxHeight: 280 }"
                @update:model-value="selectLabel"
              >
                <template #item="{ item, props: option }">
                  <v-list-item v-bind="option" class="min-h-12!" density="compact" role="option">
                    <template #title>
                      <span class="block wrap-anywhere whitespace-normal">{{ item.name }}</span>
                    </template>
                    <template #prepend>
                      <span class="me-2 size-3 shrink-0 rounded-full bg-icon"
                        :style="{ backgroundColor: getThemeColor(item.color) }" aria-hidden="true" />
                    </template>
                  </v-list-item>
                </template>
                <template #selection="{ item }">
                  <span class="flex min-w-0 items-center gap-2">
                    <span class="size-3 shrink-0 rounded-full bg-icon"
                      :style="{ backgroundColor: getThemeColor(item.color) }" aria-hidden="true" />
                    <span class="truncate" :title="item.name">{{ item.name }}</span>
                  </span>
                </template>
              </v-select>
            </div>
          </div>
        </div>
        <v-radio-group v-else model-value="copy" color="issue-dialog-action" disabled hide-details density="compact">
          <v-radio value="copy" :label="t('issues.transfer.copy.issue')" />
        </v-radio-group>

        <v-checkbox
          v-if="crossProject" v-model="createEntities" :disabled="submitting"
          :label="t('issues.transfer.createEntities')" class="issue-transfer-checkbox"
          color="issue-dialog-action" density="compact" hide-details
          @update:model-value="clearErrors"
        />
        <v-btn
          class="self-start" :disabled="!selectedProjectId || multipleIssues || submitting"
          variant="text" color="primary" @click="parametersOpen = true"
        >{{ t('issues.transfer.parameters') }}</v-btn>
        <IssueTransferParameters
          v-if="parametersOpen && selectedProjectId"
          :issue="issue" :target="target" :destination-id="selectedProjectId" :parameters="parameters"
          :can-edit-status="canEditStatus" :can-edit-members="canEditMembers"
          @initialized="parameters = $event" @save="saveParameters" @close="parametersOpen = false"
        />

        <p v-if="submitError" class="text-error" role="alert">{{ submitError }}</p>
        <div v-if="errors.length" role="alert">
          <h3 class="mb-2 text-base font-semibold text-error">{{ t('issues.transfer.errors.title') }}</h3>
          <section v-for="group in errorGroups" :key="group.title" class="mb-3">
            <h4 class="mb-1 font-semibold">{{ group.title }}</h4>
            <ul class="flex flex-col gap-1">
              <li v-for="(log, index) in group.logs" :key="index" class="wrap-anywhere">
                <router-link
                  v-if="log.issue_sequence_id && (log.type || group.linked)"
                  :to="issueRoute(target.workspaceSlug, sourceProject, log.issue_sequence_id)"
                  target="_blank" rel="noopener" class="font-semibold text-primary"
                >{{ sourceProject }}-{{ log.issue_sequence_id }}</router-link>
                {{ formatError(log) }}
              </li>
            </ul>
          </section>
        </div>
      </v-card-text>
      <v-card-actions class="justify-end px-4 pb-4">
        <v-btn min-width="110" color="primary" variant="outlined" :disabled="submitting" @click="open = false">
          {{ t('issues.actions.cancel') }}
        </v-btn>
        <v-btn min-width="110" color="primary" variant="flat" :disabled="!canSubmit" :loading="submitting"
          @click="submit">{{ t('issues.transfer.execute') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { isAxiosError } from 'axios';
import { computed, onMounted, onScopeDispose, ref, shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type {
  AiplanNewIssueParam, DtoIssue, DtoProject, DtoProjectLight, DtoUserLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useProjectPalette } from '@/modules/project-settings/composables/useProjectPalette';
import { useProjectMemberships } from '@/modules/projects/composables/useProjectMemberships';
import { hasProjectPermission } from '@/modules/projects/model/project-permissions';
import { toast } from '@/modules/toast';
import type { ToastMessage } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { ProjectService } from '@/services/project.service';
import { getUserName } from '@/utils/helpers';
import { checkPermissionByProject, defineRole } from '@/utils/permissions';
import { issueService, type IssueTarget } from '../api/issue-service';
import { loadIssueProjectMembers } from '../api/create-issue-project-options.source';
import { issueRoute } from '../model/issue-route';
import IssueTransferParameters from './IssueTransferParameters.vue';

type Action = 'copy' | 'move';
const modes = ['copy', 'move'] as const;
interface TransferLog {
  error: string;
  type?: string;
  issue_sequence_id?: number | string;
  entities?: string[];
}

const props = defineProps<{
  issue: DtoIssue;
  project: DtoProject;
  target: IssueTarget;
  projectRole: string;
  canEditStatus: boolean;
  canEditMembers: boolean;
  prepareTransfer: (moving: boolean) => Promise<boolean>;
}>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ transferred: [result: { source: IssueTarget; moved: boolean }] }>();
const { t } = useI18n();
const { getThemeColor } = useProjectPalette();
const router = useRouter();
const actionGroupName = useId();
const projects = shallowRef<DtoProjectLight[]>([]);
const loadingProjects = ref(true);
const projectLoadFailed = ref(false);
const workspace = computed(() => props.target.workspaceSlug);
const { memberships, membershipsLoading } = useProjectMemberships(workspace, projects);
const selectedProjectId = ref<string | null>(null);
const action = ref<Action | null>(null);
const includeTree = ref(false);
const byLabel = ref(false);
const selectedLabelId = ref<string | null>(null);
const createEntities = ref(false);
const parametersOpen = ref(false);
const parameters = shallowRef<AiplanNewIssueParam>();
const submitting = ref(false);
const submitError = ref('');
const errors = shallowRef<TransferLog[]>([]);
const sourceNames = shallowRef(new Map<string, string>());
const controller = new AbortController();

const destinations = computed(() => projects.value.filter((project) => {
  const { id } = project;
  if (!id || project.archived) return false;
  if (id === props.target.projectId) return checkPermissionByProject(props.projectRole, 'transfer-issue');
  const membership = memberships.value[id];
  return membership
    ? hasProjectPermission(membership, 'transfer-issue')
    : checkPermissionByProject(defineRole(project.current_user_membership?.role ?? 0), 'transfer-issue');
}));
const destination = computed(() => destinations.value.find(({ id }) => id === selectedProjectId.value));
const sourceProject = computed(() => props.issue.project_detail?.identifier || props.project.identifier || props.target.projectId);
const crossProject = computed(() => !!destination.value && destination.value.id !== props.target.projectId);
const labels = computed(() => (props.issue.label_details ?? []).filter(({ id }) => id));
const transferByLabel = computed(() => crossProject.value && byLabel.value);
const transferTree = computed(() => crossProject.value && includeTree.value);
const transferLabelId = computed(() =>
  transferByLabel.value ? labels.value.find(({ id }) => id === selectedLabelId.value)?.id : undefined,
);
const multipleIssues = computed(() => transferTree.value || transferByLabel.value);
const canSubmit = computed(() => Boolean(destination.value && action.value && (!transferByLabel.value || transferLabelId.value)));
const errorGroups = computed(() => {
  const sequence = String(props.issue.sequence_id);
  const isCurrent = (log: TransferLog) => !log.type || String(log.issue_sequence_id) === sequence;
  const current = errors.value.filter(isCurrent);
  const linked = errors.value.filter((log) => !isCurrent(log));
  return [
    { title: t('issues.transfer.errors.current'), logs: current, linked: false },
    { title: t('issues.transfer.errors.tree'), logs: linked, linked: true },
  ].filter(({ logs }) => logs.length);
});

async function loadProjects() {
  loadingProjects.value = true;
  projectLoadFailed.value = false;
  try {
    const result = await ProjectService.getProjects(workspace.value, undefined, controller.signal);
    if (!controller.signal.aborted) projects.value = result ?? [];
  } catch {
    if (!controller.signal.aborted) projectLoadFailed.value = true;
  } finally {
    if (!controller.signal.aborted) loadingProjects.value = false;
  }
}

function clearErrors() {
  errors.value = [];
  submitError.value = '';
}

function resetActionOptions() {
  includeTree.value = false;
  byLabel.value = false;
  selectedLabelId.value = null;
}

function selectAction(value: unknown) {
  const next = value === 'copy' || value === 'move' ? value : null;
  if (next === action.value) return;
  action.value = next;
  resetActionOptions();
  clearErrors();
}

function selectProject(id: string | null) {
  if (id === selectedProjectId.value) return;
  selectedProjectId.value = id;
  action.value = id === props.target.projectId ? 'copy' : null;
  resetActionOptions();
  createEntities.value = false;
  parameters.value = undefined;
  clearErrors();
}

function setTree(mode: Action, checked: boolean) {
  selectAction(mode);
  includeTree.value = checked;
  clearErrors();
}

function setByLabel(mode: Action, checked: boolean) {
  selectAction(mode);
  byLabel.value = checked;
  selectedLabelId.value = checked && labels.value.length === 1 ? labels.value[0]?.id ?? null : null;
  clearErrors();
}

function selectLabel(id: string | null) {
  selectedLabelId.value = id;
  clearErrors();
}

function saveParameters(value: AiplanNewIssueParam) {
  parameters.value = value;
  parametersOpen.value = false;
  clearErrors();
}

function transferMemberName(user: DtoUserLight) {
  return getUserName(user, false, 'last-name-first') || user.email?.trim();
}

const currentEntityNames = computed(() => {
  const names = new Map<string, string>();
  const state = props.issue.state_detail;
  if (state?.id && state.name) names.set(state.id, state.name);
  for (const { id, name } of labels.value) {
    if (id && name) names.set(id, name);
  }
  const users = [props.issue.author_detail, ...(props.issue.assignee_details ?? []), ...(props.issue.watcher_details ?? [])];
  for (const user of users) {
    if (!user?.id) continue;
    const name = transferMemberName(user);
    if (name) names.set(user.id, name);
  }
  return names;
});

async function loadUnknownEntityNames(logs: TransferLog[], source: IssueTarget) {
  const types = new Set(logs.filter(({ entities }) => entities?.some((id) =>
    !sourceNames.value.has(id) && !currentEntityNames.value.has(id),
  )).map(({ type }) => type));
  if (!types.size) return;

  const { workspaceSlug, projectId } = source;
  const { signal } = controller;
  const items = await Promise.allSettled([
    types.has('state')
      ? projectsApi.getStateList(workspaceSlug, projectId, undefined, { signal })
        .then(({ data }) => Object.values(data ?? {}).flat())
      : [],
    types.has('label')
      ? projectsApi.getIssueLabelList(workspaceSlug, projectId, undefined, { signal }).then(({ data }) => data)
      : [],
    types.has('user')
      ? loadIssueProjectMembers(source, signal).then((members) => members.map(({ member, member_id }) => ({
          id: member?.id || member_id, name: member && transferMemberName(member),
        })))
      : [],
  ]);
  if (signal.aborted) return;
  const names = new Map(sourceNames.value);
  for (const result of items) {
    if (result.status !== 'fulfilled') continue;
    for (const { id, name } of result.value ?? []) {
      if (id && name) names.set(id, name);
    }
  }
  sourceNames.value = names;
}

function formatError(log: TransferLog) {
  const names = (log.entities ?? []).map((id) => currentEntityNames.value.get(id) || sourceNames.value.get(id) || id);
  const params = {
    project: destination.value?.name ?? '',
    issue: `${sourceProject.value}-${log.issue_sequence_id ?? props.issue.sequence_id ?? ''}`,
    names: names.join(', '),
  };
  const prefix = 'issues.transfer.errors';
  switch (log.error) {
    case 'target project not found': return t(`${prefix}.projectMissing`, params);
    case 'issue not found': return t(`${prefix}.issueMissing`, params);
    case 'issues with conflicted names': return t(`${prefix}.nameConflict`, params);
    case 'label not found': return t(`${prefix}.labelMissing`, params);
    case 'you are not a target project member': return t(`${prefix}.notMember`);
    case 'source author not a target project member': return t(`${prefix}.authorNotMember`, params);
    case 'source assignees that not a members of target project': return t(`${prefix}.assigneeNotMember`, params);
    case 'source watchers that not a members of target project': return t(`${prefix}.watcherNotMember`, params);
    case 'source state that does not exist in target project': return t(`${prefix}.stateUnavailable`, params);
    case 'source labels that does not exist in target project':
      return t(`${prefix}.${names.length > 1 ? 'labelsUnavailable' : 'labelUnavailable'}`, params);
    case 'issue assignment is not allowed for assignee with current role of target project':
      return t(`${prefix}.assigneeRole`, params);
    case 'issue watching is not allowed for watcher with current role of target project':
      return t(`${prefix}.watcherRole`, params);
    default: return log.error;
  }
}

async function showSuccess(
  source: IssueTarget, project: string, projectId: string, moved: boolean, byTag: boolean, copiedId?: string,
) {
  const { workspaceSlug } = source;
  const sequence = copiedId
    ? await issueService.getTransferSequence({ workspaceSlug, projectId, issueId: copiedId })
      .catch(() => undefined)
    : undefined;
  const href = copiedId
    ? router.resolve(issueRoute(workspaceSlug, project, sequence ?? copiedId)).href
    : router.resolve({ name: 'project', params: { workspace: workspaceSlug, project } }).href;
  const issue = `${sourceProject.value}-${props.issue.sequence_id ?? ''}`;
  const link = { href, target: '_blank' as const };
  let message: ToastMessage;
  if (byTag) {
    message = [{ ...link, text: t('issues.transfer.issues') }, t(moved ? 'issues.transfer.issuesMoved' : 'issues.transfer.issuesCopied')];
  } else if (moved) {
    message = [{ ...link, text: t('issues.transfer.movedIssue', { issue }) }, t('issues.transfer.issueMoved')];
  } else {
    message = [t('issues.transfer.issueCopied', { issue }), {
      ...link,
      text: sequence != null
        ? `${project}-${sequence}`
        : t(copiedId ? 'issues.transfer.openCopy' : 'issues.transfer.openProject'),
    }];
  }
  toast.success(message);
}

async function submit() {
  const project = destination.value;
  if (submitting.value || !project?.id || !canSubmit.value) return;
  const source = props.target;
  const moved = crossProject.value && action.value === 'move';
  const transferOptions = {
    projectId: project.id,
    move: moved,
    includeTree: transferTree.value,
    createEntities: crossProject.value && createEntities.value,
    labelId: transferLabelId.value,
    parameters: multipleIssues.value ? undefined : parameters.value,
  };
  submitting.value = true;
  clearErrors();
  try {
    if (!(await props.prepareTransfer(moved)) || controller.signal.aborted) {
      submitError.value = t('issues.transfer.saveBeforeTransfer');
      return;
    }
    const copiedId = await issueService.transfer(source, transferOptions);
    void showSuccess(source, project.identifier || project.id, project.id, moved, !!transferOptions.labelId, copiedId);
    if (!controller.signal.aborted) {
      emit('transferred', { source, moved });
      open.value = false;
    }
  } catch (error) {
    const result = isAxiosError<{ errors?: TransferLog[] }>(error) ? error.response?.data?.errors : undefined;
    errors.value = Array.isArray(result) ? result.filter((log) => typeof log?.error === 'string') : [];
    if (!errors.value.length) submitError.value = t('issues.transfer.failed');
    else if (!controller.signal.aborted) void loadUnknownEntityNames(errors.value, source);
  } finally {
    submitting.value = false;
  }
}

onMounted(loadProjects);
onScopeDispose(() => controller.abort());
</script>

<style scoped>
.issue-transfer-card :deep(.v-selection-control--dirty .v-selection-control__input > .v-icon) {
  color: rgb(var(--v-theme-issue-dialog-action));
}

.issue-transfer-checkbox :deep(.v-selection-control) {
  column-gap: 8px;
}

.issue-transfer-checkbox :deep(.v-selection-control--dirty .v-selection-control__input > .v-icon) {
  --check-color: rgb(var(--v-theme-on-issue-dialog-action));
  background: linear-gradient(var(--check-color), var(--check-color)) center / 60% 60% no-repeat;
}
</style>
