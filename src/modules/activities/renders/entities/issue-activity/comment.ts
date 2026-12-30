import { i18n } from '@/i18n';
import {
  createActivityMessage,
  createTextPart,
} from '../../activity-message.helpers';
import {
  createIssueContextParts,
  getIssueFieldActionText,
  isCurrentIssue,
} from './issue-message.helpers';
import { getActivityVerbText } from '../../activity-value.helpers';

import type { ActivityRenderer } from '../../activity-renderer.types';

export const renderIssueComment: ActivityRenderer = (activity, context) => {
  const target = i18n.global.t('issueActivity.comment');
  if (isCurrentIssue(context) && activity.verb === 'updated') {
    return createActivityMessage(createTextPart(i18n.global.t('issueActivity.changedField', { target })));
  }
  const action = isCurrentIssue(context) && activity.verb === 'deleted'
    ? getActivityVerbText(activity.verb)
    : getIssueFieldActionText(activity.verb);
  return createActivityMessage(
    createTextPart(`${action} ${target}`),
    ...createIssueContextParts(activity, context, 'in'),
  );
};
