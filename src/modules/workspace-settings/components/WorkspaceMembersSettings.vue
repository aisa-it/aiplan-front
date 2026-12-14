<template>
  <section class="min-w-0">
    <SettingsMembersTable
      v-model:search="search"
      v-model:page="page"
      v-model:page-size="pageSize"
      :title="t('workspaceSettings.tabs.members')"
      :count-label="workspaceCount ? t('workspaceSettings.members.count', { count: workspaceCount }) : undefined"
      :workspace-slug="slug"
      :current-user-id="currentUser?.id"
      :rows="rows"
      :filtered-count="filteredCount"
      :sort-by="sortBy"
      :loading="loading"
      :load-failed="loadFailed"
      :actions-disabled="Boolean(pending)"
      :can-change-member="canChangeMember"
      :can-remove-member="canRemoveMember"
      :member-badges="memberBadges"
      :role-title="roleTitle"
      @sort="changeSort"
      @retry="reload"
      @edit="editMember = $event"
      @remove="confirm = { type: 'delete', member: $event }"
    >
      <template #toolbar>
        <v-btn
          v-if="canLeave"
          color="error"
          height="40"
          min-width="95"
          :disabled="Boolean(pending)"
          @click="confirm = { type: 'leave' }"
        >
          {{ t('workspaceSettings.members.leave') }}
        </v-btn>
        <v-btn
          v-if="canEdit"
          color="primary"
          variant="outlined"
          height="40"
          data-id="workspace-add-members-settings"
          :disabled="Boolean(pending)"
          @click="inviteOpen = true"
        >
          {{ t('common.actions.add') }}
        </v-btn>
      </template>
    </SettingsMembersTable>

    <WorkspaceMemberInviteDialog
      v-if="inviteOpen"
      v-model="inviteOpen"
      :roles="roleOptions"
      :user-email="currentUser?.email"
      :superuser="currentUser?.is_superuser"
      :pending="pending === 'invite'"
      @invite="submitInvite"
    />
    <WorkspaceMemberEditDialog
      v-if="editMember"
      :model-value="true"
      :member="editMember"
      :roles="roleOptions"
      :pending="pending === 'role' || pending === 'email' ? pending : undefined"
      @update:model-value="
        (open) => {
          if (!open) editMember = undefined;
        }
      "
      @change-role="submitRole"
      @set-email="submitEmail"
    />

    <v-dialog
      :model-value="Boolean(confirm)"
      :aria-label="t(confirmTitle)"
      :persistent="confirm?.type === 'leave' || Boolean(pending)"
      :data-id="
        confirm?.type === 'delete' ? 'delete-member-dialog-button' : undefined
      "
      max-width="520"
      @update:model-value="
        (open) => {
          if (!open) confirm = undefined;
        }
      "
    >
      <v-card v-if="confirm" rounded="xl">
        <v-card-title>{{ t(confirmTitle) }}</v-card-title>
        <v-card-text>
          <i18n-t
            v-if="confirm.type === 'delete'"
            keypath="workspaceSettings.members.deleteQuestion"
            scope="global"
            tag="p"
          >
            <template #name
              ><b>{{
                confirm.member.member?.email || memberName(confirm.member.member)
              }}</b></template
            >
          </i18n-t>
          <template v-else>
            <i18n-t
              keypath="workspaceSettings.members.leaveQuestion"
              scope="global"
              tag="p"
            >
              <template #name
                ><b>{{ workspace.name }}</b></template
              >
            </i18n-t>
            <p v-if="workspaceCount === 1" class="mt-4">
              <b>{{ t('workspaceSettings.members.warning') }}</b>
              {{ t('workspaceSettings.members.leaveLast') }}
            </p>
          </template>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn
            color="primary"
            variant="outlined"
            height="40"
            min-width="100"
            data-id="cancel-member-delete-button"
            :disabled="Boolean(pending)"
            @click="confirm = undefined"
          >
            {{
              t(
                confirm.type === 'delete'
                  ? 'common.actions.cancel'
                  : 'workspaceSettings.members.leaveCancel',
              )
            }}
          </v-btn>
          <v-btn
            color="error"
            variant="flat"
            height="40"
            min-width="100"
            :data-id="
              confirm.type === 'delete'
                ? 'approve-delete-member-button'
                : undefined
            "
            :loading="pending === confirm.type"
            :disabled="Boolean(pending)"
            @click="submitConfirm"
          >
            {{
              t(
                confirm.type === 'delete'
                  ? 'common.actions.delete'
                  : 'workspaceSettings.members.leave',
              )
            }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoWorkspace } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import SettingsMembersTable from '@/components/settings/SettingsMembersTable.vue';
import { memberName, memberUserId, type SettingsMemberBadge } from '@/components/settings/settings-members';
import {
  useWorkspaceMembers,
  type WorkspaceMember,
} from '../composables/useWorkspaceMembers';
import WorkspaceMemberEditDialog from './WorkspaceMemberEditDialog.vue';
import WorkspaceMemberInviteDialog from './WorkspaceMemberInviteDialog.vue';

const props = defineProps<{
  slug: string;
  workspace: DtoWorkspace;
  active: boolean;
  inAdminPanel?: boolean;
}>();
const { t } = useI18n();
const {
  currentUser,
  ownerId,
  canEdit,
  canLeave,
  canChangeMember,
  canRemoveMember,
  roleOptions,
  roleTitle,
  search,
  sortBy,
  changeSort,
  page,
  pageSize,
  rows,
  filteredCount,
  workspaceCount,
  loading,
  loadFailed,
  reload,
  pending,
  invite,
  changeRole,
  setEmail,
  remove,
  leave,
} = useWorkspaceMembers(
  props.slug,
  () => props.workspace,
  () => props.active,
  props.inAdminPanel,
);
const isCurrentUser = (member: WorkspaceMember) =>
  Boolean(
    currentUser.value?.id && memberUserId(member) === currentUser.value.id,
  );
const memberBadges = (row: WorkspaceMember): SettingsMemberBadge[] =>
  [
    !row.member?.email && {
      key: 'workspaceSettings.members.needsEmail',
      color: 'error',
    },
    isCurrentUser(row) && {
      key: 'workspaceSettings.members.currentUser',
      color: 'primary',
    },
    ownerId.value &&
      memberUserId(row) === ownerId.value && {
        key: 'workspaceSettings.members.owner',
        color: 'primary',
      },
    row.isMember === false && {
      key: 'workspaceSettings.members.waiting',
      color: 'warning',
    },
    row.member?.is_active === false && {
      key: 'workspaceSettings.members.blocked',
      color: 'warning',
    },
    row.member?.is_integration === true && {
      key: 'workspaceSettings.members.integration',
      color: 'primary',
    },
    row.member?.is_superuser === true && {
      key: 'workspaceSettings.members.superuser',
      color: 'primary',
    },
  ].filter((badge): badge is SettingsMemberBadge => typeof badge === 'object');

const inviteOpen = ref(false);
const editMember = ref<WorkspaceMember>();
const confirm = ref<
  { type: 'delete'; member: WorkspaceMember } | { type: 'leave' }
>();
const confirmTitle = computed(() =>
  confirm.value?.type === 'leave'
    ? 'workspaceSettings.members.leaveTitle'
    : 'workspaceSettings.members.deleteTitle',
);
const submitInvite = async (emails: string[], role: number) => {
  if (await invite(emails, role)) inviteOpen.value = false;
};
const submitRole = async (role: number) => {
  if (editMember.value && (await changeRole(editMember.value, role)))
    editMember.value = undefined;
};
const submitEmail = async (email: string) => {
  if (editMember.value && (await setEmail(editMember.value, email)))
    editMember.value = undefined;
};
const submitConfirm = async () => {
  const action = confirm.value;
  if (!action) return;
  if (await (action.type === 'delete' ? remove(action.member) : leave()))
    confirm.value = undefined;
};
</script>
