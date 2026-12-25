import type { DtoDocComment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { CommentDraft, CommentSource } from '@/modules/comments/comment.types';
import { docsApi, httpClient } from '@/services/clients';
import type { AidocDocumentTarget } from './model/aidoc-access';

export function aidocCommentsSource({ workspaceSlug, docId }: AidocDocumentTarget, link: CommentSource['link']): CommentSource {
  const path = `/api/auth/workspaces/${encodeURIComponent(workspaceSlug)}/doc/${encodeURIComponent(docId)}/comments/`;

  return {
    link,
    async list(limit, signal) {
      const { data } = await docsApi.getDocCommentList(workspaceSlug, docId, { offset: 0, limit }, { signal });
      return data;
    },
    create(draft, signal) {
      return httpClient.post<DtoDocComment>(path, commentForm(draft), { signal });
    },
    update(id, draft, signal) {
      return httpClient.patch<DtoDocComment>(`${path}${encodeURIComponent(id)}/`, commentForm(draft), { signal });
    },
    remove(id, signal) {
      return docsApi.deleteDocComment(workspaceSlug, docId, id, { signal });
    },
    react(id, emoji, active, signal) {
      return active
        ? docsApi.addDocCommentReaction(workspaceSlug, docId, id, { reaction: emoji }, { signal })
        : docsApi.removeDocCommentReaction(workspaceSlug, docId, id, encodeURIComponent(emoji), { signal });
    },
    async history(id, signal) {
      const { data } = await docsApi.getDocCommentUpdateList(workspaceSlug, docId, id, undefined, { signal });
      return data.result ?? [];
    },
  };
}

function commentForm({ html, files, replyTo }: CommentDraft) {
  const form = new FormData();
  form.append('comment', JSON.stringify({ comment_html: html, reply_to_comment_id: replyTo }));
  for (const file of files) form.append('files', file);
  return form;
}
