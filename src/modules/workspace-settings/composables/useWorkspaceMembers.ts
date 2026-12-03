import { computed, onScopeDispose, ref, watch } from 'vue';
import { watchDebounced } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import type {
  DtoWorkspace,
  DtoWorkspaceMemberLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useTranslatedOptions } from '@/i18n/useTranslatedOptions';
import { toast } from '@/modules/toast';
import { workspaceApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { isEmail } from '@/utils/validation';
import { useWorkspaceDeparture } from './useWorkspaceDeparture';

export type WorkspaceMember = DtoWorkspaceMemberLight & { isMember?: boolean };
type SortItem = { key: string; order?: boolean | 'asc' | 'desc' };
type Action = 'invite' | 'role' | 'email' | 'delete' | 'leave';

export function useWorkspaceMembers(
  slug: string,
  workspace: () => DtoWorkspace,
  active: () => boolean,
) {
  const { t } = useI18n();
  const userStore = useUserStore();
  const workspaceStore = useWorkspaceStore();
  const actionController = new AbortController();
  const { signal } = actionController;
  onScopeDispose(() => actionController.abort());
  const departWorkspace = useWorkspaceDeparture(slug, signal);

  const roleOptions = useTranslatedOptions([
    { value: 5, labelKey: 'workspaceSettings.members.guest' },
    { value: 10, labelKey: 'workspaceSettings.members.member' },
    { value: 15, labelKey: 'workspaceSettings.members.admin' },
  ]);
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
  const memberUserId = (member: WorkspaceMember) =>
    member.member_id || member.member?.id;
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

  const search = ref('');
  const query = ref('');
  const sortBy = ref<SortItem[]>([]);
  const page = ref(1);
  const pageSize = ref(10);
  const rows = ref<WorkspaceMember[]>([]);
  const filteredCount = ref(0);
  const workspaceCount = ref<number>();
  const loading = ref(false);
  const loadFailed = ref(false);
  const revision = ref(0);
  let countRevision = -1;
  const savedEmails = new Map<string, string>();
  const reload = () => revision.value++;

  watchDebounced(
    search,
    (value) => {
      query.value = value.trim();
      page.value = 1;
    },
    { debounce: 700 },
  );

  watch(
    [active, query, sortBy, page, pageSize, revision],
    async (
      [visible, searchQuery, sorting, currentPage, limit, version],
      _old,
      onCleanup,
    ) => {
      if (!visible) {
        loading.value = false;
        return;
      }
      const request = new AbortController();
      onCleanup(() => request.abort());
      const requestOptions = { signal: request.signal };
      const sort = sorting[0];
      loading.value = true;
      loadFailed.value = false;
      try {
        const [response, unfilteredResponse] = await Promise.all([
          workspaceApi.getWorkspaceMemberList(
            slug,
            {
              offset: 0,
              limit: currentPage * limit,
              search_query: searchQuery,
              order_by: sort?.key ?? 'last_name',
              desc: sort?.order !== 'asc',
            },
            requestOptions,
          ),
          searchQuery && countRevision !== version
            ? workspaceApi
                .getWorkspaceMemberList(
                  slug,
                  { offset: 0, limit: 1 },
                  requestOptions,
                )
                .catch(() => undefined)
            : undefined,
        ]);
        if (request.signal.aborted) return;
        const entries: WorkspaceMember[] = response.data.result ?? [];
        const count = response.data.count ?? entries.length;
        const unfilteredCount = searchQuery
          ? unfilteredResponse?.data.count
          : count;
        if (unfilteredCount !== undefined) {
          workspaceCount.value = unfilteredCount;
          countRevision = version;
        }
        filteredCount.value =
          entries.length < currentPage * limit
            ? Math.min(count, entries.length)
            : count;
        const lastPage = Math.max(1, Math.ceil(filteredCount.value / limit));
        if (currentPage > lastPage) {
          page.value = lastPage;
          return;
        }
        rows.value = entries
          .slice((currentPage - 1) * limit, currentPage * limit)
          .map((entry) => {
            const email = savedEmails.get(memberUserId(entry) ?? '');
            return email && entry.member && !entry.member.email
              ? { ...entry, member: { ...entry.member, email } }
              : entry;
          });
      } catch {
        if (!request.signal.aborted) loadFailed.value = true;
      } finally {
        if (!request.signal.aborted) loading.value = false;
      }
    },
    { immediate: true },
  );

  const changeSort = (sort: SortItem[]) => {
    sortBy.value = sort;
    page.value = 1;
  };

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
      await departWorkspace();
    });
  };

  return {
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
  };
}
