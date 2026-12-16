import type { NavigationGuard } from 'vue-router';
import { i18n } from '@/i18n';
import { toast } from '@/modules/toast';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { getRouteLoadSignal } from './route-load';

export const workspaceSettingsGuard: NavigationGuard = (to) => {
  const isAdminSettings = to.name === 'admin-workspace-settings';
  if ((!isAdminSettings && to.name !== 'workspace-settings') || getRouteLoadSignal(to)?.aborted) return;
  const { workspaceInfo } = useWorkspaceStore();
  const { workspaceRoleName } = useUserStore();
  const slug = isAdminSettings ? to.params.adminWorkspaceSlug : to.params.workspace;
  if (workspaceInfo?.slug === slug && checkPermissionByWs(workspaceRoleName, 'ws-settings')) return;

  toast.error(i18n.global.t('workspaceSettings.accessDenied'));
  if (isAdminSettings) return { name: 'admin-workspaces', replace: true };
  return { name: 'general-workspace', params: { workspace: to.params.workspace }, replace: true };
};
