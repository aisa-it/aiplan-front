import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import {
  createIssueContextParts,
  getChangedValue,
  getIssueFieldActionText,
  isCurrentIssue,
} from './issue-message.helpers';
import { getDetailString } from '../../activity-value.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

export const renderIssueAttachment: ActivityRenderer = (
  activity,
  context,
) => {
  if (isCurrentIssue(context)) {
    const removed = activity.verb === 'deleted' || activity.verb === 'removed';
    const value = removed
      ? activity.old_value || getDetailString(activity.old_entity_detail?.asset, 'name')
      : getDetailString(activity.new_entity_detail?.asset, 'name') || activity.new_value;
    return createActivityMessage(createTextPart(i18n.global.t(
      removed ? 'issueActivity.feed.attachmentRemoved' : 'issueActivity.feed.attachmentAdded', { value: value ?? '' },
    )));
  }
  return createActivityMessage(
    createTextPart(
      `${getIssueFieldActionText(activity.verb)} ${i18n.global.t(
        'issueActivity.attachment',
        { value: getChangedValue(activity) },
      )}`,
    ),
    ...createIssueContextParts(
      activity,
      context,
      activity.verb === 'deleted' ? 'in' : 'into',
    ),
  );
};
