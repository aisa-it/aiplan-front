import { computed, onScopeDispose, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { PROJECT_EMOJI_OPTIONS } from '@/constants/emojis';
import { getProjectRoute } from '@/modules/projects/model/project-routes';
import { toast } from '@/modules/toast';
import { ProjectService, type ProjectDetails } from '@/services/project.service';
import { useProjectStore } from '@/stores/project-store';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByProject, checkPermissionByWs } from '@/utils/permissions';

const permissionFields = [
  'issue_deletion_allowed',
  'member_attachments_allowed',
  'member_properties_allowed',
  'admin_rules_enforced',
] as const;
const defaultEmoji = PROJECT_EMOJI_OPTIONS.find(({ label }) => label === '💼')?.value;

function toForm(project: ProjectDetails) {
  return {
    name: project.name ?? '',
    identifier: project.identifier ?? '',
    public: project.public ?? false,
    emoji: project.emoji ?? '',
    issue_deletion_allowed: project.issue_deletion_allowed ?? false,
    member_attachments_allowed: project.member_attachments_allowed ?? false,
    member_properties_allowed: project.member_properties_allowed ?? false,
    admin_rules_enforced: project.admin_rules_enforced ?? false,
  };
}

export function useProjectGeneralSettings({
  workspaceSlug,
  projectId,
  project,
  validateName,
  validateIdentifier,
}: {
  workspaceSlug: string;
  projectId: string;
  project: ProjectDetails;
  validateName: (value: string) => boolean | string;
  validateIdentifier: (value: string) => boolean | string;
}) {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const projectStore = useProjectStore();
  const userStore = useUserStore();
  const workspaceStore = useWorkspaceStore();
  const controller = new AbortController();
  const { signal } = controller;
  onScopeDispose(() => controller.abort());

  const savedForm = ref(toForm(project));
  const form = ref({ ...savedForm.value });
  const uploadOpen = ref(false);
  const deleteOpen = ref(false);
  const pending = ref<'save' | 'upload' | 'remove-logo' | 'delete' | 'address'>();
  const addressUpdateFailed = ref(false);

  const validForm = computed(() =>
    validateName(form.value.name) === true &&
    validateIdentifier(form.value.identifier) === true,
  );
  const hasChanges = computed(() =>
    Object.keys(savedForm.value).some((key) => {
      const field = key as keyof typeof savedForm.value;
      return form.value[field] !== savedForm.value[field];
    }),
  );
  const canDelete = computed(() =>
    checkPermissionByWs(userStore.workspaceRoleName, 'delete-project') ||
    checkPermissionByProject(userStore.projectRoleName, 'delete-project'),
  );
  const isCurrent = () =>
    !signal.aborted && workspaceStore.currentWorkspaceSlug === workspaceSlug &&
    projectStore.project?.id === projectId;

  async function runChange(action: NonNullable<typeof pending.value>, change: () => Promise<void>) {
    if (pending.value || !isCurrent()) return;
    if (!checkPermissionByProject(userStore.projectRoleName, 'project-settings')) return;
    pending.value = action;
    try {
      await change();
    } catch {
      // The response interceptor surfaces API errors.
    } finally {
      pending.value = undefined;
    }
  }

  async function refreshProjectLists() {
    if (workspaceStore.currentWorkspaceSlug !== workspaceSlug) return;
    await Promise.allSettled([
      workspaceStore.getWorkspaceProjects(workspaceSlug),
      workspaceStore.getWorkspaceSummary(workspaceSlug),
    ]);
  }

  function resetForm(updated: ProjectDetails) {
    savedForm.value = toForm(updated);
    form.value = { ...savedForm.value };
  }

  async function replaceProjectAddress() {
    const project = projectStore.project;
    if (!project || !isCurrent()) return;

    const target = getProjectRoute(workspaceSlug, project, 'project-settings');
    addressUpdateFailed.value = false;
    if (!target || target.params.project === route.params.project) return;

    try {
      await router.replace({ ...target, query: route.query, hash: route.hash });
      addressUpdateFailed.value = isCurrent() && route.params.project !== target.params.project;
    } catch {
      if (isCurrent()) addressUpdateFailed.value = true;
    }
  }

  async function applySavedProject(updated: ProjectDetails) {
    if (!isCurrent()) return;
    projectStore.project = updated;
    await replaceProjectAddress();
  }

  function retryProjectAddress() {
    return runChange('address', replaceProjectAddress);
  }

  function save() {
    if (!validForm.value || !hasChanges.value) return;
    return runChange('save', async () => {
      const updated = await ProjectService.updateProject(workspaceSlug, projectId, form.value, signal);
      if (isCurrent()) {
        resetForm(updated);
        toast.success(t('projectSettings.saved'));
      }
      await Promise.all([applySavedProject(updated), refreshProjectLists()]);
    });
  }

  function uploadLogo(file: File) {
    return runChange('upload', async () => {
      const uploaded = await ProjectService.uploadLogo(workspaceSlug, projectId, file, signal);
      try {
        if (!isCurrent()) return;
        projectStore.project = uploaded;
        uploadOpen.value = false;

        const saveDraft = validForm.value;
        const payload = saveDraft ? { ...form.value, emoji: defaultEmoji } : { emoji: defaultEmoji };
        const updated = await ProjectService.updateProject(workspaceSlug, projectId, payload, signal);
        if (!isCurrent()) return;
        if (saveDraft) {
          resetForm(updated);
        } else {
          savedForm.value = toForm(updated);
          form.value.emoji = savedForm.value.emoji;
        }
        toast.success(t('projectSettings.saved'));
        await applySavedProject(updated);
      } finally {
        await refreshProjectLists();
      }
    });
  }

  function removeLogo() {
    return runChange('remove-logo', async () => {
      const updated = await ProjectService.deleteLogo(workspaceSlug, projectId, signal);
      if (isCurrent()) {
        resetForm(updated);
        toast.success(t('projectSettings.imageDeleted'));
      }
      await Promise.all([applySavedProject(updated), refreshProjectLists()]);
    });
  }

  function deleteProject() {
    if (!canDelete.value) return;
    return runChange('delete', async () => {
      await ProjectService.deleteProject(workspaceSlug, projectId, signal);
      const refresh = refreshProjectLists();
      if (isCurrent()) {
        deleteOpen.value = false;
        toast.success(t('projectSettings.deleted'));
        await router.push({ name: 'general-workspace', params: { workspace: workspaceSlug } });
      }
      await refresh;
    });
  }

  return {
    form, permissionFields, validForm, hasChanges, pending, canDelete,
    uploadOpen, deleteOpen, save, uploadLogo, removeLogo, deleteProject,
    addressUpdateFailed, retryProjectAddress,
  };
}
