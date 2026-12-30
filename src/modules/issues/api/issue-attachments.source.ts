import type { DtoAttachment } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { AttachmentSource } from '@/components/attachments/entity-attachments';
import { httpClient } from '@/services/clients';
import type { IssueTarget } from './issue-service';

function attachmentPath({ workspaceSlug, projectId, issueId }: IssueTarget) {
  const [workspace, project, issue] = [workspaceSlug, projectId, issueId].map(encodeURIComponent);
  return `/api/auth/workspaces/${workspace}/projects/${project}/issues/${issue}/issue-attachments/`;
}

export function createIssueAttachmentSource(target: IssueTarget, issueNumber: () => string | undefined): AttachmentSource {
  const path = attachmentPath(target);
  return {
    async list(signal) {
      // The endpoint returns attachments directly, without a pagination wrapper.
      const { data } = await httpClient.get<DtoAttachment[]>(path, { signal });
      return data ?? [];
    },
    async remove(id, signal) {
      await httpClient.delete(path + encodeURIComponent(id) + '/', { signal });
    },
    shareLink(file) {
      const url = new URL(file.url, window.location.origin);
      const from = issueNumber();
      if (from) {
        url.search = new URLSearchParams({
          slug: target.workspaceSlug,
          type: 'issue',
          from,
          name: file.name,
        }).toString();
      }
      return url.href;
    },
    async downloadAll(signal) {
      const { data: blob, headers } = await httpClient.get<Blob>(path + 'all/', { responseType: 'blob', signal });
      const disposition = headers['content-disposition'];
      const fileName = typeof disposition === 'string'
        ? /filename="([^"]+)"/i.exec(disposition)?.[1]
        : undefined;
      return { blob, fileName: fileName || 'archive.zip' };
    },
  };
}

export async function uploadIssueEditorAttachment(target: IssueTarget, file: File) {
  const form = new FormData();
  form.append('asset', file);
  // A file already sent from the editor can finish uploading after navigation.
  const { data } = await httpClient.post<DtoAttachment>(attachmentPath(target), form);
  return data?.asset;
}
