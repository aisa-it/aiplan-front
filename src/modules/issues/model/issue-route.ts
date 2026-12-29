export function issueRoute(workspace: string, project: string, issue: string | number, commentId?: string) {
  return { name: 'issue', params: { workspace, project, issue, ...(commentId ? { commentId } : {}) } };
}
