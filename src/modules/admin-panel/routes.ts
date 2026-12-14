import type { RouteRecordRaw } from 'vue-router';
import { loadUserDataGuard } from '@/router/guards/load-user-data.guard';
import { useUserStore } from '@/stores/user-store';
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
  children: adminPanelSections.map(({ path, name, title }) => ({
    path,
    name,
    component: loadPlaceholder,
    props: { title },
  })),
};
