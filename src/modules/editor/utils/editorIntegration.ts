import { i18n } from '@/i18n';
import { isAidocUuid } from '@/modules/aidoc/model/aidoc-route';
import { getMemberPage, loadMemberDirectory } from '@/services/member-directory';
import { Docs } from '@aisa-it/aiplan-api-ts/src/Docs';
import { Issues } from '@aisa-it/aiplan-api-ts/src/Issues';
import type {
  DtoDocComment,
  DtoIssueComment,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

import type {
  EditorAttachmentLinkPreview,
  EditorIssueLinkPreview,
  EditorMember,
  EditorMentionItem,
  EditorSpecialLink,
} from '../model/editor.types';

const docsApi = new Docs({ withCredentials: true });
const issuesApi = new Issues({ withCredentials: true });

export const toEditorMentionItem = (
  entry: EditorMember,
): EditorMentionItem | undefined => {
  const user = entry.member;
  if (!user?.id || !user.username || !user.is_active) return;
  return { ...user, id: user.id, username: user.username };
};

export const toEditorMentionItems = (members: EditorMember[] = []) =>
  members
    .map(toEditorMentionItem)
    .filter((item): item is EditorMentionItem => !!item);

export const searchEditorMembers = async (
  workspaceSlug: string,
  query: string,
  projectIdentifier?: string,
): Promise<EditorMentionItem[]> => {
  const displayedLimit = 4;
  const searchLimit = 20;
  const response = await getMemberPage(workspaceSlug, projectIdentifier, {
    offset: 0,
    limit: searchLimit,
    search_query: query,
    ...(!projectIdentifier ? { order_by: 'id', desc: false } : {}),
  });
  return toEditorMentionItems(response.data.result ?? []).slice(0, displayedLimit);
};

export const loadEditorMentionMembers = async (
  workspaceSlug: string,
  projectIdentifier?: string,
): Promise<EditorMentionItem[]> => {
  const members = await loadMemberDirectory(workspaceSlug, projectIdentifier);
  return members.flatMap(({ member }) =>
    member?.id && member.username ? [{ ...member, id: member.id, username: member.username }] : [],
  );
};

export const resolveEditorIssueLink = async (
  link: EditorSpecialLink,
): Promise<EditorIssueLinkPreview | undefined> => {
  if (!link.workspaceSlug || !link.projectIdentifier || !link.issueId) return;
  const { data } = await issuesApi.getIssue(
    link.workspaceSlug,
    link.projectIdentifier,
    link.issueId,
  );
  return {
    identifier: [data.project_detail?.identifier, data.sequence_id]
      .filter((part) => part != null)
      .join('-'),
    name: data.name,
    statusName: data.state_detail?.name,
    statusColor: data.state_detail?.color,
  };
};

export const resolveEditorAttachmentLink = async (
  link: EditorSpecialLink,
): Promise<EditorAttachmentLinkPreview | undefined> => {
  if (link.contextType === 'issue') {
    return {
      sourceTitle: [link.projectIdentifier, link.issueId]
        .filter(Boolean)
        .join('-'),
    };
  }
  if (link.contextType !== 'aidoc' || !link.workspaceSlug || !link.documentId)
    return;
  const { data } = await docsApi.getDoc(link.workspaceSlug, link.documentId);
  return { sourceTitle: data.title };
};

export const resolveEditorCommentLink = async (
  link: EditorSpecialLink,
  includeDocumentTitle = true,
): Promise<{ comment: DtoDocComment | DtoIssueComment; documentTitle?: Promise<string | undefined> } | undefined> => {
  if (!link.workspaceSlug || !link.commentId) return;
  if (link.contextType === 'aidoc' && link.documentId) {
    const hasDocumentId = isAidocUuid(link.documentId);
    const doc = !hasDocumentId || includeDocumentTitle
      ? docsApi.getDoc(link.workspaceSlug, encodeURIComponent(link.documentId))
      : undefined;
    const documentTitle = includeDocumentTitle
      ? doc?.then(({ data }) => data.title).catch(() => undefined)
      : undefined;
    const id = hasDocumentId ? link.documentId : (await doc)?.data.id;
    if (!id) return;
    const { data: comment } = await docsApi.getDocComment(link.workspaceSlug, id, link.commentId);
    return { comment, documentTitle };
  }
  if (link.contextType === 'issue' && link.projectIdentifier && link.issueId) {
    const { data } = await issuesApi.getIssueComment(
      link.workspaceSlug,
      link.projectIdentifier,
      link.issueId,
      link.commentId,
    );
    return { comment: data };
  }
};

export const downloadEditorAttachment = async (link: EditorSpecialLink) => {
  if (!link.originalUrl) return false;
  const url = new URL(link.originalUrl, window.location.origin);
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.username ||
    url.password ||
    !url.pathname.startsWith('/api/auth/file/')
  ) {
    return false;
  }
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok)
    throw new Error(i18n.global.t('editor.couldNotDownloadAttachment', { p0: response.status }));
  const objectUrl = URL.createObjectURL(await response.blob());
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = link.title || i18n.global.t('editor.attachment');
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
  return true;
};
