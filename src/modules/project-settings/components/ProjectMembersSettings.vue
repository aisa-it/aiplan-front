<template>
  <section class="min-w-0 pt-3">
    <SettingsMembersTable
      v-model:search="search"
      v-model:page="page"
      v-model:page-size="pageSize"
      :title="t('projectSettings.tabs.members')"
      :count-label="totalCount === undefined ? undefined : t('projectSettings.members.count', { count: totalCount })"
      :workspace-slug="workspaceSlug"
      :current-user-id="userStore.user?.id"
      :rows="loadFailed ? [] : rows"
      :filtered-count="filteredCount"
      :sort-by="sortBy"
      :loading="loading"
      :load-failed="loadFailed"
      :actions-disabled="pending"
      :can-change-member="canChangeMember"
      :can-remove-member="canRemoveMember"
      :member-badges="memberBadges"
      :role-title="roleTitle"
      spacious
      @sort="changeSort"
      @retry="reload"
      @edit="editMember"
      @remove="dialog = { type: 'delete', member: $event }"
    >
      <template #toolbar>
        <v-btn
          v-if="canLeave"
          color="error"
          height="40"
          min-width="95"
          :disabled="pending"
          @click="dialog = { type: 'leave' }"
        >
          {{ t('workspaceSettings.members.leave') }}
        </v-btn>
        <v-btn
          v-if="canEdit"
          color="primary"
          variant="outlined"
          height="40"
          min-width="94"
          data-id="project-add-members-settings"
          :disabled="pending"
          @click="inviteOpen = true"
        >
          {{ t('common.actions.add') }}
        </v-btn>
      </template>
    </SettingsMembersTable>

    <ProjectMemberInviteDialog
      v-if="inviteOpen"
      v-model="inviteOpen"
      :workspace-slug="workspaceSlug"
      :project-id="projectId"
      :roles="roles"
      :current-superuser-id="userStore.user?.is_superuser ? userStore.user.id : undefined"
      :pending="pending"
      @invite="invite"
    />

    <v-dialog
      :model-value="Boolean(dialog)"
      :aria-label="dialogTitle"
      :persistent="pending || dialog?.type === 'leave'"
      :data-id="dialog?.type === 'edit' ? 'edit-member-dialog-button' : 'delete-member-dialog-button'"
      max-width="520"
      @update:model-value="(open) => { if (!open) dialog = undefined; }"
    >
      <v-card v-if="dialog" rounded="xl">
        <v-card-title>{{ dialogTitle }}</v-card-title>
        <v-card-text>
          <v-select
            v-if="dialog.type === 'edit'"
            v-model="role"
            :items="roles"
            :aria-label="t('workspaceSettings.members.role')"
            :disabled="pending"
            density="compact"
            hide-details
          />
          <i18n-t
            v-else-if="dialog.type === 'delete'"
            keypath="projectSettings.members.deleteQuestion"
            scope="global"
            tag="p"
          >
            <template #name><b>{{ dialog.member.member?.email || memberName(dialog.member.member) }}</b></template>
          </i18n-t>
          <template v-else>
            <i18n-t keypath="projectSettings.members.leaveQuestion" scope="global" tag="p">
              <template #name><b>{{ project.name }}</b></template>
            </i18n-t>
            <p v-if="totalCount === 1" class="mt-4">
              <b>{{ t('workspaceSettings.members.warning') }}</b>
              {{ t('projectSettings.members.leaveLast') }}
            </p>
          </template>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn
            color="primary"
            variant="outlined"
            height="40"
            min-width="100"
            :disabled="pending"
            @click="dialog = undefined"
          >
            {{ t(dialog.type === 'leave' ? 'workspaceSettings.members.leaveCancel' : 'common.actions.cancel') }}
          </v-btn>
          <v-btn
            :color="dialog.type === 'edit' ? 'primary' : 'error'"
            variant="flat"
            height="40"
            min-width="100"
            :disabled="pending || (dialog.type === 'edit' && role === undefined)"
            :loading="pending"
            @click="submitDialog"
          >
            {{ confirmLabel }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DtoProject, DtoProjectMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import SettingsMembersTable from '@/components/settings/SettingsMembersTable.vue';
import { memberName, memberUserId, useMemberRoles, type SettingsMemberBadge } from '@/components/settings/settings-members';
import { useSettingsMembersTable } from '@/components/settings/useSettingsMembersTable';
import { toast } from '@/modules/toast';
import { projectsApi } from '@/services/clients';
import { ProjectService } from '@/services/project.service';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByProject } from '@/utils/permissions';
import ProjectMemberInviteDialog from './ProjectMemberInviteDialog.vue';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  projectKey: string;
  project: DtoProject;
  active: boolean;
}>();
type MemberDialog = { type: 'edit' | 'delete'; member: DtoProjectMemberLight } | { type: 'leave' };
const { t } = useI18n();
const router = useRouter();
const userStore = useUserStore();
const projectStore = useProjectStore();
const workspaceStore = useWorkspaceStore();
const actionController = new AbortController();
const { signal } = actionController;
onScopeDispose(() => actionController.abort());

const isCurrentProject = () =>
  workspaceStore.currentWorkspaceSlug === props.workspaceSlug &&
  projectStore.project?.id === props.projectId &&
  projectStore.loadedProjectRoute?.workspaceSlug === props.workspaceSlug &&
  projectStore.loadedProjectRoute.projectKey === props.projectKey;

const canEdit = computed(() =>
  isCurrentProject() && checkPermissionByProject(userStore.projectRoleName, 'project-settings'),
);
const ownMembershipId = computed(() => projectStore.meInProject?.id);
const canLeave = computed(() =>
  canEdit.value && !!userStore.user?.is_superuser && !!ownMembershipId.value,
);

const {
  search, sortBy, changeSort, page, pageSize, rows,
  filteredCount, totalCount, loading, loadFailed, reload,
} = useSettingsMembersTable(
  () => props.active,
  (query, requestSignal) =>
    ProjectService.getProjectMembers(props.workspaceSlug, props.projectId, query, requestSignal),
);
const roles = useMemberRoles();
const roleTitle = (role?: number) =>
  roles.value.find(({ value }) => value === role)?.title ?? t('workspaceSettings.members.guest');

const isOwnMember = (member: DtoProjectMemberLight) => {
  const id = memberUserId(member);
  return !!id && id === userStore.user?.id;
};
const isProjectLead = (member: DtoProjectMemberLight) => {
  const id = memberUserId(member);
  return !!id && id === props.project.project_lead;
};
const canChangeMember = (member: DtoProjectMemberLight) =>
  canEdit.value && !!member.id && !!memberUserId(member) &&
  !isOwnMember(member) && !isProjectLead(member) && !member.workspace_admin;
const canRemoveMember = (member: DtoProjectMemberLight) =>
  canChangeMember(member) && !member.member?.is_superuser;

const memberBadges = (member: DtoProjectMemberLight): SettingsMemberBadge[] =>
  [
    isOwnMember(member) && { key: 'workspaceSettings.members.currentUser', color: 'primary' },
    isProjectLead(member) && { key: 'projectSettings.members.leader', color: 'primary' },
    member.workspace_admin && { key: 'projectSettings.members.workspaceAdmin', color: 'primary' },
    member.member?.is_active === false && { key: 'workspaceSettings.members.blocked', color: 'warning' },
    member.member?.is_superuser && { key: 'workspaceSettings.members.superuser', color: 'primary' },
  ].filter((badge): badge is SettingsMemberBadge => typeof badge === 'object');

const inviteOpen = ref(false);
const dialog = ref<MemberDialog>();
const role = ref<number>();
const pending = ref(false);
const dialogTitle = computed(() => {
  if (dialog.value?.type === 'leave') return t('projectSettings.members.leaveTitle');
  return t(dialog.value?.type === 'edit' ? 'workspaceSettings.members.editTitle' : 'workspaceSettings.members.deleteTitle');
});
const confirmLabel = computed(() => {
  if (dialog.value?.type === 'leave') return t('workspaceSettings.members.leave');
  return t(dialog.value?.type === 'edit' ? 'common.actions.change' : 'common.actions.delete');
});

function editMember(member: DtoProjectMemberLight) {
  role.value = roles.value.find(({ value }) => value === member.role)?.value;
  dialog.value = { type: 'edit', member };
}

async function submit(request: () => Promise<unknown>, message: string) {
  if (pending.value || signal.aborted || !canEdit.value) return false;
  pending.value = true;
  try {
    await request();
    if (signal.aborted || !isCurrentProject()) return false;
    toast.success(message);
    return true;
  } catch {
    // The response interceptor surfaces API errors.
    return false;
  } finally {
    pending.value = false;
  }
}

let projectRefresh = 0;
async function refreshProject() {
  const { workspaceSlug, projectId } = props;
  const version = ++projectRefresh;
  const previous = projectStore.project;
  try {
    const project = await ProjectService.getProject(workspaceSlug, projectId, signal);
    if (!signal.aborted && version === projectRefresh && isCurrentProject() && projectStore.project === previous) {
      projectStore.project = project;
    }
  } catch {
    // The membership change succeeded even if reloading project data fails.
  }
}

async function invite(userId: string, selectedRole: number) {
  if (!roles.value.some(({ value }) => value === selectedRole)) return;
  const { workspaceSlug, projectId } = props;
  const invited = await submit(
    () => projectsApi.addMemberToProject(workspaceSlug, projectId, {
      member_id: userId, role: selectedRole,
    }, { signal }),
    t('workspaceSettings.members.invited'),
  );
  if (invited) {
    inviteOpen.value = false;
    reload();
  }
}

async function submitDialog() {
  const action = dialog.value;
  if (!action) return;
  const { workspaceSlug, projectId } = props;
  if (action.type === 'leave') {
    const id = ownMembershipId.value;
    if (!canLeave.value || !id) return;
    if (await submit(
      () => projectsApi.deleteProjectMember(workspaceSlug, projectId, id, { signal }),
      t('projectSettings.members.left'),
    )) {
      dialog.value = undefined;
      try {
        await router.replace({ name: 'general-workspace', params: { workspace: workspaceSlug } });
      } finally {
        void Promise.allSettled([
          workspaceStore.getWorkspaceProjects(workspaceSlug),
          workspaceStore.getWorkspaceSummary(workspaceSlug),
        ]);
      }
    }
    return;
  }

  const id = action.member.id;
  if (!id) return;
  const nextRole = role.value;
  const changed = action.type === 'edit'
    ? canChangeMember(action.member) && nextRole !== undefined && await submit(
      () => projectsApi.updateProjectMember(workspaceSlug, projectId, id, { role: nextRole }, { signal }),
      t('workspaceSettings.members.roleChanged'),
    )
    : canRemoveMember(action.member) && await submit(
      () => projectsApi.deleteProjectMember(workspaceSlug, projectId, id, { signal }),
      t('projectSettings.members.removed'),
    );
  if (changed) {
    dialog.value = undefined;
    reload();
    void refreshProject();
  }
}
</script>
