import { Sprint } from '@aisa-it/aiplan-api-ts/src/Sprint';
import type { DtoSprintLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import { sprintService } from '@/modules/sprints/api/sprint.service';

const sprintApi = new (withInterceptors(Sprint))();

export type SprintMembershipChange = { id: string; sprint: DtoSprintLight | null };

export function sprintMembershipMap(sprints: readonly DtoSprintLight[] = []) {
  return new Map(sprints.flatMap((sprint) => sprint.id ? [[sprint.id, sprint] as const] : []));
}

export const issueSprintsService = {
  list: sprintService.list,

  async updateMemberships(
    workspaceSlug: string,
    issueId: string,
    current: ReadonlyMap<string, DtoSprintLight>,
    changes: readonly SprintMembershipChange[],
  ) {
    const results = await Promise.allSettled(changes.map(({ id, sprint }) =>
      sprintApi.sprintIssuesUpdate(workspaceSlug, id, {
        issues_add: sprint ? [issueId] : [],
        issues_remove: sprint ? [] : [issueId],
      }),
    ));
    const sprints = new Map(current);
    let updated = 0;
    for (const [index, result] of results.entries()) {
      if (result.status !== 'fulfilled') continue;
      const { id, sprint } = changes[index];
      if (sprint) sprints.set(id, sprint);
      else sprints.delete(id);
      updated++;
    }
    return { sprints, changed: updated > 0, complete: updated === changes.length };
  },
};
