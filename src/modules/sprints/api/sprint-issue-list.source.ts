import type { DtoIssueSearchResult, DtoIssueWithCount, DtoStateLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { httpClient } from '@/services/clients';
import { createIssueListSource } from '@/modules/issues/api/issue-list.source';
import {
  filtersForIssueGroup,
  getEntityId,
  getIssueGroupKey,
  type IssueGroupEntity,
} from '@/modules/issues/model/issue-groups';
import type { SprintIssueListScope } from '@/modules/issues/model/issue-list.types';

// The server groups by this tuple. The representative state ID can vary.
const stateGroupKey = (state?: DtoStateLight | null) =>
  state?.project && state.name !== undefined
    ? JSON.stringify(['state', state.project, state.name, state.color ?? '', state.group ?? ''])
    : undefined;

function sprintIssueSearchEndpoint({ workspaceSlug, sprintId }: SprintIssueListScope) {
  const [workspace, sprint] = [workspaceSlug, sprintId].map(encodeURIComponent);
  return `/api/auth/workspaces/${workspace}/sprints/${sprint}/issues/search/`;
}

export async function listAllSprintIssues(scope: SprintIssueListScope, signal: AbortSignal) {
  const endpoint = sprintIssueSearchEndpoint(scope);
  const limit = 100;
  const issues = new Map<string, DtoIssueWithCount>();
  for (let offset = 0; ; offset += limit) {
    const { data } = await httpClient.post<DtoIssueSearchResult>(endpoint, {}, {
      params: { limit, offset, order_by: 'id' }, signal,
    });
    signal.throwIfAborted();
    const rows = data.issues ?? [];
    const previousSize = issues.size;
    for (const issue of rows) {
      if (issue.id) issues.set(issue.id, issue);
    }
    if ((data.count !== undefined && issues.size >= data.count) || (data.count === undefined && rows.length < limit)) {
      return [...issues.values()];
    }
    if (rows.length < limit || issues.size === previousSize) {
      throw new Error('Incomplete sprint issue list');
    }
  }
}

export function createSprintIssueListSource(
  scope: SprintIssueListScope,
  getStates: () => ReadonlyMap<string, DtoStateLight>,
) {
  const resolveState = (entity: IssueGroupEntity) =>
    typeof entity === 'object' && entity
      ? entity as DtoStateLight
      : getStates().get(getEntityId(entity) ?? '');

  return createIssueListSource(
    sprintIssueSearchEndpoint(scope),
    (filters, groupBy, entity) => {
      const key = groupBy === 'state' ? stateGroupKey(resolveState(entity)) : undefined;
      if (!key) return filtersForIssueGroup(filters, groupBy, entity);

      const states = new Set(
        [...getStates()].flatMap(([id, state]) => stateGroupKey(state) === key ? [id] : []),
      );
      const id = getEntityId(entity);
      if (id) states.add(id);
      const selected = filters.states?.length
        ? filters.states.filter((id) => states.has(id))
        : [...states];
      return selected.length ? { ...filters, states: selected } : null;
    },
    (groupBy, entity) =>
      (groupBy === 'state' ? stateGroupKey(resolveState(entity)) : undefined) ??
      getIssueGroupKey(groupBy, entity),
  );
}
