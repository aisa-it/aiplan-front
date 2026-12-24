import { computed, onScopeDispose, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type {
  DtoWorkspace,
  DtoWorkspaceMemberLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { memberUserId, useMemberRoles } from '@/components/settings/settings-members';
import { useSettingsMembersTable } from '@/components/settings/useSettingsMembersTable';
import { toast } from '@/modules/toast';
import { workspaceApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { isEmail } from '@/utils/validation';
import { useWorkspaceDeparture } from './useWorkspaceDeparture';

export type WorkspaceMember = DtoWorkspaceMemberLight & { isMember?: boolean };
type Action = 'invite' | 'role' | 'email' | 'delete' | 'leave';

export function useWorkspaceMembers(
  slug: string,
  workspace: () => DtoWorkspace,
  active: () => boolean,
  inAdminPanel = false,
) {
  const { t } = useI18n();
  const userStore = useUserStore();
  const workspaceStore = useWorkspaceStore();
  const actionController = new AbortController();
  const { signal } = actionController;
  onScopeDispose(() => actionController.abort());
  const departWorkspace = useWorkspaceDeparture();

  const roleOptions = useMemberRoles();
  const roleTitle = (role?: number) =>
    role === 20
      ? t('workspaceSettings.members.noRole')
      : (roleOptions.value.find(({ value }) => value === role)?.title ??
        t('workspaceSettings.members.guest'));

  const currentUser = computed(() => userStore.user);
  const ownerId = computed(() => workspace().owner_id || workspace().owner?.id);
  const canEdit = computed(
    () =>
      workspaceStore.currentWorkspaceSlug === slug &&
      checkPermissionByWs(userStore.workspaceRoleName, 'ws-settings'),
  );
  const ownMembershipId = computed(() => workspaceStore.meInWorkspace.id);
  const canLeave = computed(
    () =>
      canEdit.value &&
      !!currentUser.value?.is_superuser &&
      !!ownMembershipId.value,
  );
  const canChangeMember = (member: WorkspaceMember) => {
    const userId = memberUserId(member);
    return !!(
      workspaceStore.currentWorkspaceSlug === slug &&
      (canEdit.value || currentUser.value?.is_superuser) &&
      member.id &&
      userId &&
      userId !== currentUser.value?.id &&
      userId !== ownerId.value
    );
  };
  const canRemoveMember = (member: WorkspaceMember) =>
    canChangeMember(member) && !member.member?.is_superuser;

  const savedEmails = new Map<string, string>();
  const { totalCount: workspaceCount, ...table } = useSettingsMembersTable<WorkspaceMember>(
    active,
    async (query, signal) => {
      const { data } = await workspaceApi.getWorkspaceMemberList(slug, query, { signal });
      return {
        count: data.count,
        result: data.result?.map((entry: WorkspaceMember) => {
          const email = savedEmails.get(memberUserId(entry) ?? '');
          return email && entry.member && !entry.member.email
            ? { ...entry, member: { ...entry.member, email } }
            : entry;
        }),
      };
    },
  );
  const { reload } = table;

  const pending = ref<Action>();
  const perform = async (action: Action, request: () => Promise<void>) => {
    if (pending.value || signal.aborted) return false;
    pending.value = action;
    try {
      await request();
      return !signal.aborted;
    } catch {
      return false;
    } finally {
      pending.value = undefined;
    }
  };

  const invite = (emails: string[], role: number) => {
    if (!canEdit.value || !emails.length || !emails.every(isEmail)) return;
    return perform('invite', async () => {
      try {
        await workspaceApi.addToWorkspace(
          slug,
          { emails: emails.map((email) => ({ email, role })) },
          { signal },
        );
        if (!signal.aborted)
          toast.success(t('workspaceSettings.members.invited'));
      } finally {
        if (!signal.aborted) reload();
      }
    });
  };
  const changeRole = (member: WorkspaceMember, role: number) => {
    if (!member.id || !canChangeMember(member)) return;
    const id = member.id;
    return perform('role', async () => {
      await workspaceApi.updateWorkspaceMember(slug, id, { role }, { signal });
      if (signal.aborted) return;
      reload();
      toast.success(t('workspaceSettings.members.roleChanged'));
    });
  };
  const setEmail = (member: WorkspaceMember, email: string) => {
    const id = memberUserId(member);
    if (
      !id ||
      !canChangeMember(member) ||
      member.member?.email ||
      !isEmail(email)
    )
      return;
    return perform('email', async () => {
      await workspaceApi.updateUserEmail(slug, id, { email }, { signal });
      if (signal.aborted) return;
      savedEmails.set(id, email);
      reload();
    });
  };
  const remove = (member: WorkspaceMember) => {
    if (!member.id || !canRemoveMember(member)) return;
    const id = member.id;
    return perform('delete', async () => {
      await workspaceApi.deleteWorkspaceMember(slug, id, { signal });
      if (signal.aborted) return;
      reload();
      toast.success(t('workspaceSettings.members.removed'));
    });
  };
  const leave = () => {
    const id = ownMembershipId.value;
    if (!id || !canLeave.value) return;
    return perform('leave', async () => {
      await workspaceApi.deleteWorkspaceMember(slug, id, { signal });
      if (!signal.aborted) toast.success(t('workspaceSettings.members.left'));
      await departWorkspace(slug, signal, inAdminPanel);
    });
  };

  return {
    currentUser,
    ownerId,
    canEdit,
    canLeave,
    canChangeMember,
    canRemoveMember,
    roleOptions,
    roleTitle,
    ...table,
    workspaceCount,
    pending,
    invite,
    changeRole,
    setEmail,
    remove,
    leave,
  };
}
