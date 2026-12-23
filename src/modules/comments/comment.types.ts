import type { DtoCommentHistory, DtoDocComment, DtoIssueComment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { EditorTipTapProps } from '@/modules/editor';

export type EntityComment = DtoDocComment | DtoIssueComment;

export type CommentEditorContext = Pick<EditorTipTapProps, 'workspaceSlug' | 'documentSlug' | 'projectIdentifier'>;

export type CommentDraft = {
  html: string;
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

export function commentAuthor(actor: EntityComment['actor_detail']) {
  return [actor?.last_name, actor?.first_name].filter(Boolean).join(' ') || actor?.username || '';
}
