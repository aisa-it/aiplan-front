import type { DtoIssueLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export type IssueSelection = DtoIssueLight & { id: string };

export function issueSelectionLabel(issue: IssueSelection, projectIdentifier?: string) {
  if (issue.sequence_id == null) return issue.name || issue.id;
  return projectIdentifier ? `${projectIdentifier}-${issue.sequence_id}` : String(issue.sequence_id);
}
