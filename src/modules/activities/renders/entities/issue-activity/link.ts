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

export const renderIssueLink: ActivityRenderer = (activity, context) => {
  if (isCurrentIssue(context) && (activity.verb === 'added' || activity.verb === 'removed')) {
    const added = activity.verb === 'added';
    const detail = added ? activity.new_entity_detail : activity.old_entity_detail;
    const value = getDetailString(detail, 'title') || getChangedValue(activity);
    return createActivityMessage(createTextPart(i18n.global.t(
      added ? 'issueActivity.feed.linkAdded' : 'issueActivity.feed.linkRemoved', { value },
    )));
  }
  return createActivityMessage(
    createTextPart(
      `${getIssueFieldActionText(activity.verb)} ${i18n.global.t(
        'issueActivity.linkTarget',
      )}`,
    ),
    ...createIssueContextParts(activity, context, 'in'),
  );
};

export const renderIssueLinkUrl: ActivityRenderer = (activity, context) =>
  createActivityMessage(
    createTextPart(
      i18n.global.t('issueActivity.linkUrlChanged', {
        previous: activity.old_value ?? '',
        next: activity.new_value ?? '',
      }),
    ),
    ...createIssueContextParts(activity, context, 'in'),
  );

export const renderIssueLinkTitle: ActivityRenderer = (
  activity,
  context,
) =>
  createActivityMessage(
    createTextPart(
      i18n.global.t('issueActivity.linkTitleChanged', {
        previous: activity.old_value ?? '',
        next: activity.new_value ?? '',
      }),
    ),
    ...createIssueContextParts(activity, context, 'in'),
  );
