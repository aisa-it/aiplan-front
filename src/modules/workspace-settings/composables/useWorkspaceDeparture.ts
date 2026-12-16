import { useRouter } from 'vue-router';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useWorkspacesStore } from '@/stores/workspaces-store';

export function useWorkspaceDeparture() {
  const router = useRouter();
  const userStore = useUserStore();
  const workspaceStore = useWorkspaceStore();
  const workspacesStore = useWorkspacesStore();

  return async (slug: string, signal: AbortSignal, inAdminPanel = false) => {
    const removeWorkspace = () => {
      workspacesStore.workspaces = workspacesStore.workspaces.filter(
        (workspace) => workspace.slug !== slug,
      );
      if (userStore.user?.last_workspace_slug === slug)
        userStore.user.last_workspace_slug = undefined;
    };

    removeWorkspace();
    if (signal.aborted || workspaceStore.currentWorkspaceSlug !== slug) return;

    try {
      await workspacesStore.getUserWorkspaces();
    } catch {}
    removeWorkspace();
    if (signal.aborted || workspaceStore.currentWorkspaceSlug !== slug) return;

    const next = workspacesStore.workspaces.find((workspace) => workspace.slug)?.slug;
    workspaceStore.workspaceInfo = undefined;
    workspaceStore.currentWorkspaceSlug = null;
    workspaceStore.workspaceProjects = [];
    workspaceStore.workspaceSummary = null;
    workspaceStore.meInWorkspace = {};
    userStore.workspaceRoleName = '';
    await router.replace(
      inAdminPanel
        ? { name: 'admin-workspaces' }
        : next
          ? { name: 'general-workspace', params: { workspace: next } }
          : { name: 'main' },
    );
  };
}
