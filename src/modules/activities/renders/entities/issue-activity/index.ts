import { createActivityRenderer } from '../../create-activity-renderer';
import { renderIssueAttachment } from './attachment';
import { renderIssueComment } from './comment';
import {
  renderIssueCompletedAt,
  renderIssueStartDate,
  renderIssueTargetDate,
} from './date';
import {
  renderIssueCreated,
  renderIssueField,
  renderIssueMoved,
  renderIssueTransfer,
} from './issue';
import { renderIssueLabel } from './label';
import {
  renderIssueLink,
  renderIssueLinkTitle,
  renderIssueLinkUrl,
} from './link';
import {
  renderIssueAssigneeAdded,
  renderIssueAssigneeChanged,
  renderIssueAssigneeRemoved,
  renderIssueWatcherAdded,
  renderIssueWatcherChanged,
  renderIssueWatcherRemoved,
} from './member';
import {
  renderIssueDescription,
  renderIssueName,
  renderIssuePriority,
  renderIssueStatus,
} from './property';
import {
  renderIssueBlocking,
  renderIssueBlocks,
  renderIssueLinked,
  renderIssueParent,
  renderIssueSubIssue,
} from './relation';
import {
  renderIssueSprintAdded,
  renderIssueSprintRemoved,
  renderIssueSprintUpdated,
} from './sprint';

export const renderIssueActivity = createActivityRenderer({
  '': {
    created: renderIssueCreated,
    move: renderIssueMoved,
  },
  project: {
    move: renderIssueMoved,
  },
  issue_transfer: renderIssueTransfer,
  issue: renderIssueField,
  name: renderIssueName,
  description: renderIssueDescription,
  status: renderIssueStatus,
  priority: renderIssuePriority,
  assignees: {
    added: renderIssueAssigneeAdded,
    removed: renderIssueAssigneeRemoved,
    updated: renderIssueAssigneeChanged,
  },
  watchers: {
    added: renderIssueWatcherAdded,
    removed: renderIssueWatcherRemoved,
    updated: renderIssueWatcherChanged,
  },
  parent: renderIssueParent,
  sub_issue: renderIssueSubIssue,
  linked: renderIssueLinked,
  blocking: renderIssueBlocking,
  blocks: renderIssueBlocks,
  sprint: {
    added: renderIssueSprintAdded,
    removed: renderIssueSprintRemoved,
    updated: renderIssueSprintUpdated,
  },
  target_date: {
    updated: renderIssueTargetDate,
  },
  start_date: renderIssueStartDate,
  completed_at: renderIssueCompletedAt,
  label: renderIssueLabel,
  labels: renderIssueLabel,
  link: renderIssueLink,
  link_url: renderIssueLinkUrl,
  link_title: renderIssueLinkTitle,
  comment: renderIssueComment,
  comment_comment_html: renderIssueComment,
  attachment: renderIssueAttachment,
});
