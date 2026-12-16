import type { DtoIssueTemplate } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { projectsApi } from '@/services/clients';

export type ProjectIssueTemplate = DtoIssueTemplate & { id: string };

const PAGE_SIZE = 20;

export async function loadProjectIssueTemplatePage(
  workspaceSlug: string,
  projectId: string,
  offset: number,
  signal: AbortSignal,
) {
  const { data } = await projectsApi.getProjectIssueTemplates(
    workspaceSlug, projectId, { offset, limit: PAGE_SIZE }, { signal },
  );
  const result: DtoIssueTemplate[] = data.result ?? [];
  const end = offset + result.length;
  const hasMore = result.length > 0 &&
    (data.count === undefined ? result.length === PAGE_SIZE : end < data.count);

  return {
    items: result.filter((item): item is ProjectIssueTemplate => !!item.id),
    nextOffset: hasMore ? end : undefined,
  };
}
