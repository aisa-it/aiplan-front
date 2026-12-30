import type { EventBusKey } from '@vueuse/core';
import type { IssueTarget } from '../api/issue-service';
import type { issueRoute } from './issue-route';

export const ISSUE_PREVIEW_BREAKPOINT = 1200;

export interface IssuePreviewRequest {
  target: IssueTarget;
  route: ReturnType<typeof issueRoute>;
  issueNumber?: string;
  expandCurrent?: boolean;
}

export const openIssuePreview: EventBusKey<IssuePreviewRequest> = Symbol('open-issue-preview');
export const openIssuePageInNewTab: EventBusKey<ReturnType<typeof issueRoute>> = Symbol('open-issue-page-in-new-tab');
export const issuePreviewChanged: EventBusKey<IssueTarget> = Symbol('issue-preview-changed');
