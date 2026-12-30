import type { DtoCommentHistory, DtoDocComment, DtoIssueComment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { EditorTipTapProps } from '@/modules/editor';

export type EntityComment = DtoDocComment | DtoIssueComment;

export type CommentEditorContext = Pick<EditorTipTapProps, 'workspaceSlug' | 'documentSlug' | 'projectIdentifier' | 'getMentionItems'>;

export type CommentDraft = {
  html: string;
  text: string;
  files: File[];
  replyTo: string | null;
};

export type CommentSource = {
  list: (limit: number, signal: AbortSignal) => Promise<{ result?: EntityComment[]; count?: number }>;
  create: (draft: CommentDraft, signal: AbortSignal) => Promise<unknown>;
  update: (id: string, draft: CommentDraft, signal: AbortSignal) => Promise<unknown>;
  remove: (id: string, signal: AbortSignal) => Promise<unknown>;
  react: (id: string, emoji: string, active: boolean, signal: AbortSignal) => Promise<unknown>;
  history: (id: string, signal: AbortSignal) => Promise<DtoCommentHistory[]>;
  link: (id: string) => string;
};

export function commentAuthor(actor: EntityComment['actor_detail'], context?: CommentEditorContext) {
  const { first_name, last_name, username } = actor ?? {};
  const names = context?.projectIdentifier ? [first_name, last_name] : [last_name, first_name];
  return names.filter(Boolean).join(' ') || username || '';
}

export function isCommentAuthor(comment: EntityComment, userId?: string) {
  if (!userId) return false;
  const id = 'actor_id' in comment ? comment.actor_id : undefined;
  const actorId = typeof id === 'string' ? id : id?.uuid;
  return (comment.actor_detail?.id ?? actorId) === userId;
}

export function commentForm({ html, files, replyTo }: CommentDraft, fields = {}) {
  const form = new FormData();
  form.append('comment', JSON.stringify({ ...fields, comment_html: html, reply_to_comment_id: replyTo }));
  for (const file of files) form.append('files', file);
  return form;
}
