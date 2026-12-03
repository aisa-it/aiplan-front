import type { NavigationGuard } from 'vue-router';
import { i18n } from '@/i18n';
import { toast } from '@/modules/toast';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { checkPermissionByWs } from '@/utils/permissions';
import { getRouteLoadSignal } from './route-load';

export const workspaceSettingsGuard: NavigationGuard = (to) => {
  if (to.name !== 'workspace-settings' || getRouteLoadSignal(to)?.aborted) return;
  const { workspaceInfo } = useWorkspaceStore();
  const { workspaceRoleName } = useUserStore();
  if (workspaceInfo?.slug === to.params.workspace && checkPermissionByWs(workspaceRoleName, 'ws-settings')) return;

  toast.error(i18n.global.t('workspaceSettings.accessDenied'));
  return { name: 'general-workspace', params: { workspace: to.params.workspace }, replace: true };
};
