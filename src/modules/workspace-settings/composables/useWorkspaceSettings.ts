import { computed, onScopeDispose, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import type {
  DtoUserLight,
  DtoWorkspace,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { toast } from '@/modules/toast';
import { workspaceApi } from '@/services/clients';
import { WorkspaceService } from '@/services/workspace.service';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { checkPermissionByWs, defineRole } from '@/utils/permissions';

type SettingsAction =
  | 'save'
  | 'upload'
  | 'removeLogo'
  | 'resetToken'
  | 'delete';
type LeaderOption = {
  value: string;
  title: string;
  user?: DtoUserLight | null;
};
export const workspaceLeaderName = (user?: DtoUserLight | null) =>
  [user?.last_name, user?.first_name].filter(Boolean).join(' ') ||
  user?.username ||
  user?.email ||
  '';

const EMPTY_ID = '00000000-0000-0000-0000-000000000000';
const allowedName =
  /^[A-Za-zА-Яа-яёЁ0-9 ._\/\\!#$%&'"()*+,:;№<=>?@\[\]^_{|}~\-]+$/;
const normalizeDescription = (html?: string) =>
  (html ?? '')
    .replace(/^(?:<p>\s*(?:<br\s*\/?>)?\s*<\/p>\s*)+$/i, '')
    .replace(/style="[^"]*"/g, (style) => style.replace(/[;\s]/g, ''));

export function useWorkspaceSettings(
  slug: string,
  workspace: () => DtoWorkspace,
) {
  const { t } = useI18n();
  const router = useRouter();
  const userStore = useUserStore();
  const workspaceStore = useWorkspaceStore();
  const workspacesStore = useWorkspacesStore();
  const controller = new AbortController();
  const { signal } = controller;
  const isCurrent = () =>
    !signal.aborted && workspaceStore.currentWorkspaceSlug === slug;
  onScopeDispose(() => controller.abort());

  const canEdit = computed(
    () =>
      isCurrent() &&
      checkPermissionByWs(userStore.workspaceRoleName, 'ws-settings'),
  );
  const canChangeLeader = computed(
    () =>
      canEdit.value &&
      checkPermissionByWs(userStore.workspaceRoleName, 'change-lead-ws'),
  );
  const canDelete = computed(
    () =>
      canEdit.value &&
      checkPermissionByWs(userStore.workspaceRoleName, 'delete-ws'),
  );
  const name = ref('');
  const description = ref('');
  const ownerId = computed(() => workspace().owner_id || workspace().owner?.id);
  const pending = ref<SettingsAction>();
  const logo = computed(() =>
    workspace().logo === EMPTY_ID ? undefined : workspace().logo,
  );

  watch(
    [() => workspace().name, () => workspace().description],
    ([initialName, initialDescription]) => {
      name.value = initialName ?? '';
      description.value = initialDescription ?? '';
    },
    { immediate: true },
  );

  const validateName = (value: string) => {
    if (value.trim().length < 3) return t('workspaceSettings.nameMin');
    if (value.length > 100)
      return t('workspaceSettings.nameMax', { count: 100 });
    return allowedName.test(value) || t('workspaceSettings.nameCharacters');
  };
  const nameChanged = computed(() => name.value !== (workspace().name ?? ''));
  const descriptionChanged = computed(
    () =>
      normalizeDescription(description.value) !==
      normalizeDescription(workspace().description),
  );
  const hasChanges = computed(() => nameChanged.value || descriptionChanged.value);
  const hasValidName = computed(() => validateName(name.value) === true);

  const applyWorkspace = (patch: Partial<DtoWorkspace>) => {
    if (!isCurrent()) return;
    workspaceStore.workspaceInfo = {
      ...workspaceStore.workspaceInfo,
      ...patch,
    };
    workspacesStore.workspaces = workspacesStore.workspaces.map((item) =>
      item.slug === slug ? { ...item, ...patch } : item,
    );
  };

  const refreshWorkspace = async () => {
    try {
      applyWorkspace(await WorkspaceService.getWorkspace(slug, signal));
    } catch {}
  };

  const perform = async (
    action: SettingsAction,
    allowed: boolean,
    update: () => Promise<void>,
  ) => {
    if (!allowed || pending.value) return false;
    pending.value = action;
    try {
      await update();
      return !signal.aborted;
    } catch {
      return false;
    } finally {
      pending.value = undefined;
    }
  };

  const memberLeaders = ref<LeaderOption[]>([]);
  const leaders = computed(() => {
    const id = ownerId.value;
    const options = memberLeaders.value;
    if (!id || options.some(({ value }) => value === id)) return options;
    const user = workspace().owner;
    return [
      {
        value: id,
        title: workspaceLeaderName(user) || t('workspaceSettings.noLeader'),
        user,
      },
      ...options,
    ];
  });
  const loadingLeaders = ref(false);
  const loadLeaders = async () => {
    if (!canChangeLeader.value || loadingLeaders.value) return;
    loadingLeaders.value = true;
    try {
      const { data } = await workspaceApi.getWorkspaceMemberList(
        slug,
        { offset: -1 },
        { signal },
      );
      if (!isCurrent()) return;
      const options: LeaderOption[] = [];
      for (const membership of data.result ?? []) {
        const id = membership.member?.id || membership.member_id;
        if (membership.role !== 15 || !id) continue;
        const user =
          id === ownerId.value
            ? (workspace().owner ?? membership.member)
            : membership.member;
        options.push({
          value: id,
          title: workspaceLeaderName(user) || t('workspaceSettings.noLeader'),
          user,
        });
      }
      memberLeaders.value = options;
    } catch {
    } finally {
      loadingLeaders.value = false;
    }
  };

  const save = (newLeader?: string) => {
    const changeLeader = newLeader !== undefined && newLeader !== ownerId.value;
    const leader = changeLeader
      ? leaders.value.find(({ value }) => value === newLeader)
      : undefined;
    const allowed =
      canEdit.value &&
      hasValidName.value &&
      (changeLeader
        ? canChangeLeader.value && Boolean(leader)
        : hasChanges.value);
    return perform('save', allowed, async () => {
      const payload = {
        ...(nameChanged.value ? { name: name.value } : {}),
        ...(descriptionChanged.value ? { description: description.value } : {}),
        ...(changeLeader ? { owner_id: newLeader } : {}),
      };
      const { data } = await workspaceApi.updateWorkspace(slug, payload, {
        signal,
      });
      if (!isCurrent()) return;
      applyWorkspace({
        ...payload,
        ...(leader?.user ? { owner: leader.user } : {}),
        ...data,
      });
      if (changeLeader) {
        const isOwner = userStore.user?.id === newLeader;
        workspaceStore.meInWorkspace = {
          ...workspaceStore.meInWorkspace,
          is_workspace_owner: isOwner,
        };
        userStore.workspaceRoleName = isOwner
          ? 'owner'
          : defineRole(workspaceStore.meInWorkspace.role ?? 0);
        try {
          const membership = await WorkspaceService.getMeInWorkspace(
            slug,
            signal,
          );
          if (isCurrent()) {
            workspaceStore.meInWorkspace = membership;
            userStore.workspaceRoleName = membership.is_workspace_owner
              ? 'owner'
              : defineRole(membership.role ?? 0);
          }
        } catch {}
      }
      await refreshWorkspace();
      if (isCurrent()) toast.success(t('workspaceSettings.saved'));
    });
  };

  const uploadLogo = (file: File) =>
    perform('upload', canEdit.value, async () => {
      const { data } = await workspaceApi.updateWorkspaceLogo(
        slug,
        { file },
        { signal },
      );
      applyWorkspace({ logo: data?.logo });
      await refreshWorkspace();
      if (isCurrent()) toast.success(t('workspaceSettings.avatarUploaded'));
    });
  const removeLogo = () =>
    perform('removeLogo', canEdit.value && Boolean(logo.value), async () => {
      const { data } = await workspaceApi.deleteWorkspaceLogo(slug, { signal });
      applyWorkspace({ logo: data?.logo ?? null });
      await refreshWorkspace();
      if (isCurrent()) toast.success(t('workspaceSettings.avatarDeleted'));
    });

  const token = ref('');
  const loadingToken = ref(false);
  const tokenLoadError = ref<'load' | 'reset'>();
  const loadToken = async (failureKind = tokenLoadError.value ?? 'load') => {
    if (!canEdit.value || loadingToken.value) return false;
    loadingToken.value = true;
    try {
      const { data } = await workspaceApi.getWorkspaceToken(slug, { signal });
      if (!isCurrent() || !canEdit.value) return false;
      token.value = data;
      tokenLoadError.value = undefined;
      return true;
    } catch {
      if (isCurrent() && canEdit.value) tokenLoadError.value = failureKind;
      return false;
    } finally {
      loadingToken.value = false;
    }
  };
  watch(
    canEdit,
    (allowed) => {
      if (allowed) void loadToken();
      else {
        token.value = '';
        tokenLoadError.value = undefined;
      }
    },
    { immediate: true },
  );

  const resetToken = () =>
    perform('resetToken', canEdit.value && !loadingToken.value, async () => {
      await workspaceApi.resetWorkspaceToken(slug, { signal });
      if (!isCurrent()) return;
      token.value = '';
      if (await loadToken('reset'))
        toast.success(t('workspaceSettings.tokenReset'));
    });
  const copyToken = async () => {
    if (!canEdit.value || !token.value) return;
    try {
      await navigator.clipboard.writeText(token.value);
      toast.success(t('workspaceSettings.tokenCopied'));
    } catch {
      toast.error(t('workspaceSettings.error'));
    }
  };

  const deleteWorkspace = () =>
    perform('delete', canDelete.value, async () => {
      await workspaceApi.deleteWorkspace(slug, { signal });
      workspacesStore.workspaces = workspacesStore.workspaces.filter(
        (item) => item.slug !== slug,
      );
      if (userStore.user?.last_workspace_slug === slug)
        userStore.user.last_workspace_slug = undefined;
      if (!isCurrent()) return;

      try {
        await workspacesStore.getUserWorkspaces();
      } catch {}
      if (!isCurrent()) return;
      const next = workspacesStore.workspaces.find(
        (item) => item.slug && item.slug !== slug,
      )?.slug;
      workspaceStore.workspaceInfo = undefined;
      workspaceStore.currentWorkspaceSlug = null;
      workspaceStore.workspaceProjects = [];
      workspaceStore.workspaceSummary = null;
      workspaceStore.meInWorkspace = {};
      userStore.workspaceRoleName = '';
      toast.success(t('workspaceSettings.deleted'));
      await router.replace(
        next
          ? { name: 'general-workspace', params: { workspace: next } }
          : { name: 'main' },
      );
    });

  return {
    canEdit,
    canChangeLeader,
    canDelete,
    name,
    description,
    ownerId,
    pending,
    logo,
    validateName,
    hasChanges,
    hasValidName,
    leaders,
    loadingLeaders,
    loadLeaders,
    save,
    uploadLogo,
    removeLogo,
    token,
    loadingToken,
    tokenLoadError,
    loadToken,
    resetToken,
    copyToken,
    deleteWorkspace,
  };
}
