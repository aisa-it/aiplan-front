import type { LocationQueryRaw, NavigationGuard } from 'vue-router';
import { AQL_SEARCH_ROUTE, FILTER_SEARCH_ROUTE, SEARCH_FILTER_QUERY } from '@/modules/search-issues/model/search-entry';

import { useUserStore } from '@/stores/user-store';
import { useWorkspacesStore } from '@/stores/workspaces-store';

export const redirectToWorkspaceGuard: NavigationGuard = (to) => {
  const userStore = useUserStore();
  const workspacesStore = useWorkspacesStore();
  const workspaces = workspacesStore.workspaces;
  const slug = userStore.user?.last_workspace_slug || workspaces[0]?.slug;

  const searchEntry = to.name === AQL_SEARCH_ROUTE || to.name === FILTER_SEARCH_ROUTE;
  const query: LocationQueryRaw = { ...to.query };
  if (to.name === AQL_SEARCH_ROUTE && !('aql' in query)) query.aql = '';
  if (to.name === FILTER_SEARCH_ROUTE) query[SEARCH_FILTER_QUERY] = to.params.filterId;

  if (slug) {
    if (to.name === 'global-profile') {
      return {
        name: 'profile',
        params: { workspace: slug },
      };
    }
    
    return {
      name: 'general-workspace',
      params: { workspace: slug },
      query,
      hash: to.hash,
    };
  }

  if (searchEntry) return { name: 'main', query, hash: to.hash };
};
