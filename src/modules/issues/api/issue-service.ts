import { Issues } from '@aisa-it/aiplan-api-ts/src/Issues';
import { IssuesStatesFlow } from '@aisa-it/aiplan-api-ts/src/IssuesStatesFlow';
import { isAxiosError } from 'axios';
import type { AiplanIssueLinkRequest, AiplanNewIssueParam, DtoIssueLockResponse } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { JSONContent } from '@tiptap/core';
import { withInterceptors } from '@/utils/interceptorsWithInstanceClass';
import type { IssueFieldPatch } from '../model/issue-list.types';

const issuesApi = new (withInterceptors(Issues))();
const statesApi = new (withInterceptors(IssuesStatesFlow))();
const issueLookupApi = new Issues();

export interface IssueTarget {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
}

export type IssuePatch = IssueFieldPatch & {
  assignees_list?: string[];
  watchers_list?: string[];
  draft?: boolean;
  description_html?: string;
  description_json?: JSONContent;
  description_stripped?: string;
  description_type?: number;
  labels_list?: string[];
  parent?: string | null;
  blockers_list?: string[];
  blocks_list?: string[];
};

export type IssueRelation = 'parent' | 'blocker_issues' | 'blocked_issues';
export type IssueLinkValues = Required<AiplanIssueLinkRequest>;

const relationSearch = {
  parent: issueLookupApi.getAvailableParentIssueList,
  blocker_issues: issueLookupApi.getAvailableBlocksIssueList,
  blocked_issues: issueLookupApi.getAvailableBlockersIssueList,
} satisfies Record<IssueRelation, typeof issueLookupApi.getAvailableParentIssueList>;

export interface IssueTransferOptions {
  projectId: string;
  move: boolean;
  includeTree: boolean;
  createEntities: boolean;
  labelId?: string;
  parameters?: AiplanNewIssueParam;
}

export const issueService = {
  async get({ workspaceSlug, projectId, issueId }: IssueTarget, signal?: AbortSignal) {
    const { data } = await issuesApi.getIssue(workspaceSlug, projectId, issueId, { signal });
    return data;
  },

  async remove({ workspaceSlug, projectId, issueId }: IssueTarget) {
    await issuesApi.deleteIssue(workspaceSlug, projectId, issueId);
  },

  async saveLink({ workspaceSlug, projectId, issueId }: IssueTarget, values: IssueLinkValues, linkId?: string) {
    const { data } = linkId
      ? await issuesApi.updateIssueLink(workspaceSlug, projectId, issueId, linkId, values)
      : await issuesApi.createIssueLink(workspaceSlug, projectId, issueId, values);
    return data;
  },

  async removeLink({ workspaceSlug, projectId, issueId }: IssueTarget, linkId: string) {
    await issuesApi.deleteIssueLink(workspaceSlug, projectId, issueId, linkId);
  },

  async getPdf({ workspaceSlug, projectId, issueId }: IssueTarget) {
    const { data } = await issuesApi.getIssuePdf(workspaceSlug, projectId, issueId, {
      format: 'blob',
    });
    return data;
  },

  async transfer(
    { workspaceSlug, issueId }: IssueTarget,
    { projectId, move, includeTree, createEntities, labelId, parameters }: IssueTransferOptions,
  ) {
    const query = {
      target_project: projectId,
      delete_src: move,
      linked_issues: includeTree,
      create_entities: createEntities,
    };
    if (labelId) {
      await issuesApi.migrateIssuesByLabel(workspaceSlug, { ...query, src_label: labelId });
      return;
    }

    const { data } = await issuesApi.migrateIssues(
      workspaceSlug, { ...query, src_issue: issueId }, parameters ?? {},
    );
    return data?.id;
  },

  async getTransferSequence({ workspaceSlug, projectId, issueId }: IssueTarget) {
    // The destination may be temporarily unavailable after the transfer has already succeeded.
    const { data } = await issueLookupApi.getIssue(workspaceSlug, projectId, issueId, {
      signal: AbortSignal.timeout(3000),
    });
    return data?.sequence_id;
  },

  async getPropertySnapshot({ workspaceSlug, projectId, issueId }: IssueTarget, signal: AbortSignal) {
    const { data } = await issueLookupApi.getIssue(workspaceSlug, projectId, issueId, { signal });
    return data;
  },

  async searchRelationCandidates(
    { workspaceSlug, projectId, issueId }: IssueTarget,
    relation: IssueRelation,
    search: string,
    offset: number,
    limit: number,
    signal: AbortSignal,
  ) {
    const { data } = await relationSearch[relation](workspaceSlug, projectId, issueId, {
      offset, limit, order_by: 'sequence_id', desc: true, search_query: search,
    }, { signal });
    return { items: data.result ?? [], total: data.count ?? 0 };
  },

  async update(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    patch: IssuePatch,
    files: File[] = [],
  ) {
    const { data } = await issuesApi.updateIssue(
      workspaceSlug,
      projectId,
      issueId,
      {
        issue: JSON.stringify(patch),
        // The SDK declares one File, but serializes arrays as repeated multipart fields.
        ...(files.length ? { files: files as unknown as File } : {}),
      },
    );
    return data;
  },

  async lockDescription({ workspaceSlug, projectId, issueId }: IssueTarget) {
    try {
      const { data } = await issuesApi.issueDescriptionLock(workspaceSlug, projectId, issueId);
      return data;
    } catch (error) {
      if (isAxiosError<DtoIssueLockResponse>(error) && error.response?.data?.locked_by) {
        return error.response.data;
      }
      throw error;
    }
  },

  async unlockDescription({ workspaceSlug, projectId, issueId }: IssueTarget) {
    await issuesApi.issueDescriptionUnlock(workspaceSlug, projectId, issueId);
  },

  async getAvailableStates(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    signal?: AbortSignal,
  ) {
    const { data } = await statesApi.getAvailableStates(
      workspaceSlug,
      projectId,
      issueId,
      { signal },
    );
    return data ?? [];
  },
};
