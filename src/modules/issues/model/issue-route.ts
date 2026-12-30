import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export function issueRoute(workspace: string, project: string, issue: string | number, commentId?: string) {
  return { name: 'issue', params: { workspace, project, issue, ...(commentId ? { commentId } : {}) } };
}

export function issueRowRoute(issue: DtoIssueWithCount, workspace?: string, project?: string, parent = false) {
  const workspaceKey = issue.workspace_detail?.slug || workspace;
  const projectKey = issue.project_detail?.identifier || issue.project_detail?.id || issue.project || project;
  const issueKey = parent
    ? issue.parent_detail?.sequence_id || issue.parent_detail?.id ||
      (typeof issue.parent === 'string' ? issue.parent : issue.parent?.uuid)
    : issue.sequence_id || issue.id;
  return workspaceKey && projectKey && issueKey ? issueRoute(workspaceKey, projectKey, issueKey) : undefined;
}

export function compactIssueRoute(ref: string) {
  const [workspace, project, issue, ...rest] = ref.split('-');
  if (!workspace || !project || !issue || rest.length || !/^\d+$/.test(issue)) return;
  return issueRoute(workspace, project, issue);
}
