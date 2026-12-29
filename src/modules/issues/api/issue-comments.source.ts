import type { DtoCommentHistory, DtoIssueComment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { commentForm, type CommentDraft, type CommentSource } from '@/modules/comments/comment.types';
import { httpClient } from '@/services/clients';
import type { IssueTarget } from './issue-service';

export function issueCommentsSource(target: IssueTarget, link: CommentSource['link']): CommentSource {
  const [workspace, project, issue] = [target.workspaceSlug, target.projectId, target.issueId].map(encodeURIComponent);
  const path = `/api/auth/workspaces/${workspace}/projects/${project}/issues/${issue}/comments/`;
  const commentPath = (id: string) => path + encodeURIComponent(id) + '/';

  return {
    link,
    async list(limit, signal) {
      const { data } = await httpClient.get<{ result?: DtoIssueComment[]; comments?: DtoIssueComment[]; count?: number }>(
        path, { params: { offset: 0, limit }, signal },
      );
      return { result: data.result ?? data.comments, count: data.count };
    },
    create(draft, signal) {
      const payload = taskCommentForm(draft, { comment_type: 1, comment_json: {} });
      return httpClient.post<DtoIssueComment>(path, payload, { signal });
    },
    update(id, draft, signal) {
      return httpClient.patch<DtoIssueComment>(commentPath(id), taskCommentForm(draft), { signal });
    },
    remove(id, signal) {
      return httpClient.delete(commentPath(id), { signal });
    },
    react(id, emoji, active, signal) {
      const url = commentPath(id) + 'reactions/';
      return active
        ? httpClient.post(url, { reaction: emoji }, { signal })
        : httpClient.delete(url + encodeURIComponent(emoji), { signal });
    },
    async history(id, signal) {
      const { data } = await httpClient.get<{ result?: DtoCommentHistory[]; comments?: DtoCommentHistory[] }>(
        commentPath(id) + 'history/', { signal },
      );
      return data.result ?? data.comments ?? [];
    },
  };
}

function taskCommentForm(draft: CommentDraft, fields = {}) {
  return commentForm(draft, { ...fields, comment_stripped: draft.text });
}
