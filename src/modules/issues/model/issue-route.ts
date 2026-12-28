export function issueRoute(workspace: string, project: string, issue: string | number) {
  return { name: 'issue', params: { workspace, project, issue } };
}
