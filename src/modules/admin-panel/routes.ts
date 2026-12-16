import type { RouteRecordRaw } from 'vue-router';
import { loadUserDataGuard } from '@/router/guards/load-user-data.guard';
import { useUserStore } from '@/stores/user-store';
import { getStringParam } from '@/utils/object';
import { adminPanelSections } from './navigation';

const loadPlaceholder = () => import('./pages/AdminSectionPlaceholder.vue');

export const adminPanelRoute: RouteRecordRaw = {
  path: '/admin-panel',
  name: 'admin-panel',
  component: () => import('./AdminPanelLayout.vue'),
  redirect: { name: 'admin-workspaces' },
  beforeEnter: [
    loadUserDataGuard,
    () => {
      if (!useUserStore().user?.is_superuser) return { name: 'main', replace: true };
    },
  ],
  children: [
    {
      path: 'workspaces',
      name: 'admin-workspaces',
      component: () => import('./pages/AdminWorkspacesPage.vue'),
    },
    {
      path: 'users',
      name: 'admin-users',
      component: () => import('./pages/AdminUsersPage.vue'),
    },
    {
      path: 'feedbacks',
      name: 'admin-feedbacks',
      component: () => import('./pages/AdminFeedbacksPage.vue'),
    },
    {
      path: 'release-notes',
      name: 'admin-release-notes',
      component: () => import('./pages/AdminReleaseNotesPage.vue'),
    },
    {
      path: 'active-imports',
      name: 'admin-active-imports',
      component: () => import('./pages/AdminActiveImportsPage.vue'),
    },
    {
      path: 'create-notification',
      name: 'admin-create-notification',
      component: () => import('./pages/AdminCreateNotificationPage.vue'),
    },
    {
      path: ':adminUserId/user-settings',
      name: 'admin-user-settings',
      component: () => import('./pages/AdminUserSettingsPage.vue'),
      meta: { adminSection: 'admin-users' },
      props: (route) => ({ userId: getStringParam(route.params.adminUserId) }),
    },
    {
      path: ':adminWorkspaceId/projects',
      name: 'admin-workspace-projects',
      component: () => import('./pages/AdminWorkspaceProjectsPage.vue'),
      meta: { adminSection: 'admin-workspaces' },
      props: (route) => ({ workspaceId: getStringParam(route.params.adminWorkspaceId) }),
    },
    {
      path: ':adminWorkspaceSlug/workspace-settings',
      name: 'admin-workspace-settings',
      component: () => import('@/modules/workspace-settings/pages/WorkspaceSettingsPage.vue'),
      meta: { adminSection: 'admin-workspaces' },
      props: (route) => ({
        slug: getStringParam(route.params.adminWorkspaceSlug),
        inAdminPanel: true,
      }),
    },
    ...adminPanelSections.filter(({ name }) => name === 'admin-activities').map(({ path, name, title }) => ({
      path,
      name,
      component: loadPlaceholder,
      props: { title },
    })),
  ],
};
