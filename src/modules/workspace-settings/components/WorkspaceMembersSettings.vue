<template>
  <section class="min-w-0">
    <p v-if="workspaceCount" class="mb-6 text-base">
      {{ t('workspaceSettings.members.count', { count: workspaceCount }) }}
    </p>
    <div class="mb-3 flex flex-wrap items-center gap-2">
      <h2 class="text-xl">{{ t('workspaceSettings.tabs.members') }}</h2>
      <v-text-field
        :model-value="search"
        :label="t('common.actions.search')"
        class="workspace-members-search max-w-64"
        color="icon"
        density="compact"
        clearable
        hide-details
        @update:model-value="search = $event ?? ''"
      >
        <template #prepend-inner
          ><SearchIcon :width="20" :height="20"
        /></template>
      </v-text-field>
      <div class="ml-auto flex gap-2">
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
      </div>
    </div>

    <v-data-table-server
      :headers="headers"
      :items="rows"
      :items-length="filteredCount"
      :items-per-page="pageSize"
      :page="page"
      :sort-by="sortBy"
      :loading="loading"
      :hide-no-data="loadFailed"
      gridlines="horizontal"
      hide-default-footer
      hover
      item-value="id"
      class="workspace-members-table"
      @update:sort-by="changeSort"
    >
      <template #loading>{{ t('workspaceSettings.members.loading') }}</template>
      <template #no-data>
        <p class="py-2 text-center text-base">
          {{ t('workspaceSettings.members.empty') }}
        </p>
      </template>
      <template #item.username="{ item }">
        <div class="flex items-center gap-4 py-4">
          <UserAvatarMenu
            v-if="item.member"
            :user="item.member"
            :to="isCurrentUser(item) ? profileRoute : undefined"
            :activator-label="
              isCurrentUser(item) ? t('common.menu.profile') : undefined
            "
            :is-show-popup-middle="false"
            size="large"
          />
          <div class="flex flex-wrap items-center gap-2">
            <span>{{ memberName(item) }}</span>
            <span
              v-for="badge in memberBadges(item)"
              :key="badge.key"
              class="workspace-member-badge"
              :class="`workspace-member-badge--${badge.color}`"
            >
              {{ t(badge.key) }}
            </span>
          </div>
        </div>
      </template>
      <template #item.email="{ item }">{{ item.member?.email }}</template>
      <template #item.role="{ item }">{{ roleTitle(item.role) }}</template>
      <template #item.actions="{ item }">
        <div v-if="canChangeMember(item)" class="flex justify-end gap-1">
          <v-btn
            icon
            color="icon"
            size="32"
            variant="text"
            :aria-label="t('common.actions.edit')"
            :disabled="Boolean(pending)"
            data-id="edit-member-button"
            @click="editMember = item"
          >
            <EditIcon :width="18" :height="18" />
            <v-tooltip activator="parent" :text="t('common.actions.edit')" />
          </v-btn>
          <v-btn
            v-if="canRemoveMember(item)"
            icon
            color="error"
            size="32"
            variant="text"
            :aria-label="t('common.actions.delete')"
            :disabled="Boolean(pending)"
            data-id="delete-member-button"
            @click="confirm = { type: 'delete', member: item }"
          >
            <BinIcon :width="18" :height="18" color="currentColor" />
            <v-tooltip activator="parent" :text="t('common.actions.delete')" />
          </v-btn>
        </div>
      </template>
    </v-data-table-server>
    <div v-if="loadFailed" class="flex justify-center py-3">
      <v-btn variant="text" color="primary" @click="reload">
        {{ t('workspaceSettings.members.retry') }}
      </v-btn>
    </div>
    <PaginationDefault
      v-else-if="filteredCount"
      v-model:selected-page="page"
      v-model:rows-per-page="pageSize"
      :rows-number="filteredCount"
      :rows-per-page-options="[10, 25, 100]"
    />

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
                confirm.member.member?.email || memberName(confirm.member)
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
import type { DataTableHeader } from 'vuetify';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import PaginationDefault from '@/components/pagination/PaginationDefault.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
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
}>();
const { t } = useI18n();
const profileRoute = { name: 'profile', params: { workspace: props.slug } };
const {
  currentUser,
  ownerId,
  canEdit,
  canLeave,
  memberUserId,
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
);
const headers = computed<DataTableHeader[]>(() => [
  {
    key: 'username',
    title: t('common.fields.username'),
    sortable: false,
    width: '52%',
  },
  { key: 'email', title: t('common.fields.email'), sortable: true },
  { key: 'role', title: t('workspaceSettings.members.role'), sortable: true },
  { key: 'actions', sortable: false, width: 96 },
]);

const isCurrentUser = (member: WorkspaceMember) =>
  Boolean(
    currentUser.value?.id && memberUserId(member) === currentUser.value.id,
  );
const memberName = ({ member }: WorkspaceMember) =>
  member?.first_name && member.last_name
    ? `${member.first_name} ${member.last_name}`
    : member?.email ||
      member?.first_name ||
      member?.last_name ||
      member?.username ||
      '';
const memberBadges = (row: WorkspaceMember) =>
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
  ].filter((badge) => typeof badge === 'object');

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

<style scoped>
.workspace-members-table :deep(table) {
  min-width: 680px;
}

.workspace-member-badge {
  border-radius: 9999px;
  padding: 4px 8px;
  font-size: 12px;
  white-space: nowrap;
  background-color: rgb(var(--member-badge-color) / 0.15);
  color: rgb(var(--member-badge-color));
}

.workspace-member-badge--primary {
  --member-badge-color: var(--v-theme-primary);
}
.workspace-member-badge--warning {
  --member-badge-color: var(--v-theme-warning);
}
.workspace-member-badge--error {
  --member-badge-color: var(--v-theme-error);
}

@media (max-width: 625px) {
  .workspace-members-search {
    order: 1;
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
