import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import {
  createIssueContextParts,
  getChangedValue,
  isCurrentIssue,
} from './issue-message.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

export const renderIssueLabel: ActivityRenderer = (activity, context) => {
  const isAdded = Boolean(activity.new_value);
  const messageKey = isCurrentIssue(context)
    ? (isAdded ? 'issueActivity.feed.labelAdded' : 'issueActivity.feed.labelRemoved')
    : (isAdded ? 'issueActivity.labelAdded' : 'issueActivity.labelRemoved');

  return createActivityMessage(
    createTextPart(
      i18n.global.t(messageKey, { value: getChangedValue(activity) }),
    ),
    ...createIssueContextParts(activity, context, 'in'),
  );
};
