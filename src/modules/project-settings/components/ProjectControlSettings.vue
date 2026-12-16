<template>
  <v-form class="grid gap-2 pt-4" @submit.prevent="save">
    <div class="grid gap-6">
      <SettingsRow :title="t('projectSettings.control.leader')" :hint="t('projectSettings.control.leaderHint')" class="md:min-h-[70px]">
        <div>
          <v-select
            v-model="form.leader"
            v-model:menu="leaderMenu"
            :items="leaders"
            :item-title="leaderTitle"
            :label="t('projectSettings.control.leader')"
            :placeholder="t('workspaceSettings.noLeader')"
            :loading="loadingLeaders"
            :readonly="!canChangeLeader || loadingLeaders"
            :disabled="saving"
            :no-data-text="t('projectSettings.control.noUsers')"
            item-value="id"
            density="compact"
            hide-details
            persistent-placeholder
          >
            <template #selection>
              <span class="truncate">{{ leaderTitle(selectedLeader) }}</span>
            </template>
            <template #item="{ item, props: option }">
              <v-list-item v-bind="option" density="compact">
                <template v-if="item.user" #prepend>
                  <span class="me-2 inline-flex" @click.stop>
                    <UserAvatarMenu :user="item.user" size="small" :is-show-popup-middle="false" />
                  </span>
                </template>
              </v-list-item>
            </template>
          </v-select>
          <v-tooltip
            v-if="!canChangeLeader"
            activator="parent"
            open-on-click
            :text="t('projectSettings.control.leaderReadOnly')"
          />
        </div>
        <div v-if="leadersLoadFailed && canChangeLeader" class="flex flex-wrap items-center gap-x-3">
          <span role="status">{{ t('projectSettings.control.loadFailed') }}</span>
          <v-btn variant="text" color="primary" :disabled="saving" @click="loadLeaders">
            {{ t('activities.ui.retry') }}
          </v-btn>
        </div>
      </SettingsRow>

      <SettingsRow :title="t('projectSettings.control.assignee')" :hint="t('projectSettings.control.assigneeHint')" class="md:min-h-[70px]">
        <ProjectDefaultMembersSelect
          v-model="form.assignees"
          :workspace-slug="workspaceSlug"
          :project-id="projectId"
          :label="t('projectSettings.control.assignee')"
          :defaults="project.default_assignees_details ?? []"
          :active="active"
          :disabled="saving"
          assignees
        />
      </SettingsRow>

      <SettingsRow :title="t('projectSettings.control.watcher')" :hint="t('projectSettings.control.watcherHint')" class="md:min-h-[70px]">
        <ProjectDefaultMembersSelect
          v-model="form.watchers"
          :workspace-slug="workspaceSlug"
          :project-id="projectId"
          :label="t('projectSettings.control.watcher')"
          :defaults="project.default_watchers_details ?? []"
          :active="active"
          :disabled="saving"
        />
      </SettingsRow>
    </div>

    <div class="flex justify-end px-2">
      <v-btn
        type="submit"
        color="primary"
        :variant="hasChanges ? 'flat' : 'outlined'"
        :disabled="!hasChanges || saving"
        :loading="saving"
        height="40"
      >
        {{ t('common.actions.save') }}
      </v-btn>
    </div>
  </v-form>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DtoProject, DtoProjectMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import { getProjectRoute } from '@/modules/projects/model/project-routes';
import { toast } from '@/modules/toast';
import { ProjectService } from '@/services/project.service';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByProject, defineRole } from '@/utils/permissions';
import {
  MEMBER_PAGE_SIZE,
  nextMemberOffset,
  projectMemberName,
  projectMemberOption,
  type ProjectMemberOption,
} from '../model/project-control-members';
import ProjectDefaultMembersSelect from './ProjectDefaultMembersSelect.vue';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
  project: DtoProject;
  active: boolean;
}>();
const { t } = useI18n();
const router = useRouter();
const projectStore = useProjectStore();
const userStore = useUserStore();
const workspaceStore = useWorkspaceStore();
const controller = new AbortController();
const { signal } = controller;
onScopeDispose(() => controller.abort());

function memberIds(ids?: string[], details?: DtoProjectMemberLight[]) {
  return [...new Set(ids ?? details?.flatMap(projectMemberOption).map(({ id }) => id) ?? [])];
}

function readForm(project: DtoProject) {
  return {
    leader: project.project_lead_detail?.id || project.project_lead || null,
    assignees: memberIds(project.default_assignees, project.default_assignees_details),
    watchers: memberIds(project.default_watchers, project.default_watchers_details),
  };
}

const persisted = computed(() => readForm(props.project));
const form = ref(readForm(props.project));
const saving = ref(false);
const leaders = shallowRef<ProjectMemberOption[]>([]);
const leaderMenu = ref(false);
const loadingLeaders = ref(false);
const leadersLoadFailed = ref(false);
let leadersRequest: AbortController | undefined;
onScopeDispose(() => leadersRequest?.abort());

const canChangeLeader = computed(() => checkPermissionByProject(userStore.projectRoleName, 'change-lead-project'));
const isCurrent = () =>
  !signal.aborted &&
  workspaceStore.currentWorkspaceSlug === props.workspaceSlug &&
  projectStore.project?.id === props.projectId &&
  projectStore.loadedProjectRoute?.workspaceSlug === props.workspaceSlug &&
  projectStore.loadedProjectRoute.projectKey === props.projectKey;
const selectedLeader = computed(() => leaders.value.find(({ id }) => id === form.value.leader) ??
  (form.value.leader === persisted.value.leader ? { user: props.project.project_lead_detail ?? undefined } : undefined),
);

function leaderTitle(option?: { user?: ProjectMemberOption['user'] } | string) {
  if (typeof option === 'string') return option;
  return projectMemberName(option?.user, t('common.states.blocked')) || t('workspaceSettings.noLeader');
}

function sameMembers(left: string[], right: string[]) {
  return left.length === right.length && left.every((id) => right.includes(id));
}

const leaderChanged = computed(() => canChangeLeader.value && !!form.value.leader && form.value.leader !== persisted.value.leader);
const hasChanges = computed(() => leaderChanged.value ||
  !sameMembers(form.value.assignees, persisted.value.assignees) ||
  !sameMembers(form.value.watchers, persisted.value.watchers),
);

watch(persisted, (next, previous) => {
  if (
    next.leader !== previous.leader ||
    !sameMembers(next.assignees, previous.assignees) ||
    !sameMembers(next.watchers, previous.watchers)
  ) {
    form.value = readForm(props.project);
  }
});

async function loadLeaders() {
  if (loadingLeaders.value || !canChangeLeader.value) return;
  const request = new AbortController();
  leadersRequest = request;
  loadingLeaders.value = true;
  leadersLoadFailed.value = false;
  const options = new Map<string, ProjectMemberOption>();
  let offset: number | undefined = 0;
  try {
    while (offset !== undefined) {
      const { result, count } = await ProjectService.getProjectMembers(
        props.workspaceSlug, props.projectId,
        { offset, limit: MEMBER_PAGE_SIZE, order_by: 'role', desc: true }, request.signal,
      );
      if (request.signal.aborted) return;
      const admins = result.filter((member) => member.role === 15);
      for (const option of admins.filter((member) => member.member && !member.member.is_integration).flatMap(projectMemberOption)) {
        options.set(option.id, option);
      }
      offset = admins.length === result.length ? nextMemberOffset(offset, result.length, count) : undefined;
    }
    leaders.value = [...options.values()];
  } catch {
    if (!request.signal.aborted) leadersLoadFailed.value = true;
  } finally {
    if (leadersRequest === request) {
      leadersRequest = undefined;
      loadingLeaders.value = false;
    }
  }
}

watch([() => props.active, canChangeLeader], ([active, canEdit]) => {
  if (active && canEdit) {
    void loadLeaders();
  } else {
    leaderMenu.value = false;
    leadersRequest?.abort();
    leadersRequest = undefined;
    loadingLeaders.value = false;
  }
}, { immediate: true });

async function save() {
  if (saving.value || !hasChanges.value || !isCurrent() ||
    !checkPermissionByProject(userStore.projectRoleName, 'project-settings')) return;

  const nextLeader = leaderChanged.value ? form.value.leader : null;
  const { workspaceSlug, projectKey, projectId } = props;
  const requestKey = projectKey === props.project.identifier ? projectKey : projectId;
  const isCurrentRequest = () => isCurrent() && props.projectKey === projectKey;
  saving.value = true;
  try {
    // Use the same URL for PATCH and GET so the browser invalidates its cached GET.
    const updated = await ProjectService.updateProject(workspaceSlug, requestKey, {
      default_assignees: form.value.assignees,
      default_watchers: form.value.watchers,
      ...(nextLeader ? { project_lead: nextLeader } : {}),
    }, signal);
    if (!isCurrentRequest()) return;

    try {
      const info = await projectStore.getProjectInfo(workspaceSlug, requestKey, signal);
      if (!isCurrentRequest()) return;
      projectStore.applyProjectInfo(workspaceSlug, projectKey, info);
    } catch {
      if (!isCurrentRequest()) return;
      // The write succeeded. Retain its response if reloading the project fails.
      projectStore.project = updated;
      const membership = projectStore.meInProject;
      const leader = readForm(updated).leader;
      if (nextLeader && leader && membership) {
        const isLead = leader === (membership.member_id ?? userStore.user?.id);
        projectStore.meInProject = { ...membership, is_project_lead: isLead };
      }
    }

    const project = projectStore.project ?? updated;
    form.value = readForm(project);
    toast.success();
    const membership = projectStore.meInProject;
    if (membership) {
      userStore.projectRoleName = membership.is_project_lead ? 'lead' : defineRole(membership.role ?? 0);
    }
    if (!checkPermissionByProject(userStore.projectRoleName, 'project-settings')) {
      const target = getProjectRoute(workspaceSlug, project);
      if (target) await router.replace(target);
    } else if (props.active && canChangeLeader.value) {
      void loadLeaders();
    }
  } catch {
    // The response interceptor surfaces API errors.
  } finally {
    saving.value = false;
  }
}
</script>
