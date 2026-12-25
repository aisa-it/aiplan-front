import { Projects } from '@aisa-it/aiplan-api-ts/src/Projects';
import { Workspace } from '@aisa-it/aiplan-api-ts/src/Workspace';
import type { DtoProjectMemberLight, DtoWorkspaceMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

type Member = DtoWorkspaceMemberLight | DtoProjectMemberLight;
type MemberQuery = NonNullable<Parameters<Workspace['getWorkspaceMemberList']>[1]>;

const projectsApi = new Projects({ withCredentials: true });
const workspaceApi = new Workspace({ withCredentials: true });

export function getMemberPage(workspaceSlug: string, projectIdentifier: string | undefined, query: MemberQuery) {
  return projectIdentifier
    ? projectsApi.getProjectMemberList(workspaceSlug, projectIdentifier, query)
    : workspaceApi.getWorkspaceMemberList(workspaceSlug, query);
}

async function fetchMembers(workspaceSlug: string, projectIdentifier?: string): Promise<Member[]> {
  const limit = 100;
  const members: Member[] = [];

  for (let offset = 0; ; offset += limit) {
    const { data } = await getMemberPage(workspaceSlug, projectIdentifier, { offset, limit });
    const page = data.result ?? [];
    members.push(...page);
    if (page.length < limit || (data.count !== undefined && offset + page.length >= data.count)) {
      return members;
    }
  }
}

const memberLists = new Map<string, { until: number; request: Promise<Member[]> }>();

export function loadMemberDirectory(workspaceSlug: string, projectIdentifier?: string): Promise<Member[]> {
  const key = `${workspaceSlug}\u0000${projectIdentifier ?? ''}`;
  const cached = memberLists.get(key);
  if (cached && cached.until > Date.now()) return cached.request;

  const request = fetchMembers(workspaceSlug, projectIdentifier);
  memberLists.set(key, { until: Date.now() + 120_000, request });
  void request.catch(() => {
    if (memberLists.get(key)?.request === request) memberLists.delete(key);
  });
  return request;
}
