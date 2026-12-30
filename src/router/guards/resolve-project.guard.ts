import type { NavigationGuard } from 'vue-router';

import { loadProjectGuard } from './load-project.guard';
import { getRouteLoadSignal } from './route-load';

export const resolveProjectGuard: NavigationGuard = (to, from) => {
  if (
    (to.name !== 'project' && to.name !== 'project-settings' && to.name !== 'issue') ||
    (from.name === to.name &&
      to.params.workspace === from.params.workspace &&
      to.params.project === from.params.project)
  ) {
    return;
  }

  if (getRouteLoadSignal(to)?.aborted) return;

  return loadProjectGuard(to);
};
